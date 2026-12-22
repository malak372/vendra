import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { prisma } from '../lib/prisma';
import { authDb } from '../lib/auth-db';
import { redis } from '../lib/redis';
import { requireIdentity, requireRole, type Identity } from '../lib/sessions';
import { merchantScope, type Scope } from '../middleware/merchant';
import { requireDevWrites } from '../middleware/writes';
import { bigId, HttpError, integer, json, optionalString, pageArgs, requiredString } from '../lib/http';

export const merchantRouter=Router();

// ---------------------------------------------------------------------------
// GET /api/merchant/stores — stores assigned to the signed-in merchant.
// Defined BEFORE the scope middleware, so a merchant with several stores can
// list them and then pick one with the x-store-id header.
// ---------------------------------------------------------------------------
merchantRouter.get('/merchant/stores',requireIdentity,requireRole('merchant'),async(_req,res)=>{
 const identity=res.locals.identity as Identity;
 const [rows]=await authDb().query<RowDataPacket[]>(
  `SELECT s.id,s.tenant_id,s.name,s.slug,s.currency,s.logo_url
   FROM merchant_assignments ma JOIN stores s ON s.id=ma.store_id AND s.tenant_id=ma.tenant_id
   WHERE ma.user_id=CAST(? AS UNSIGNED) ORDER BY s.name`,[identity.id]);
 json(res,{data:rows.map(r=>({id:Number(r.id),tenant_id:Number(r.tenant_id),name:r.name,slug:r.slug,currency:r.currency,logo_url:r.logo_url??null}))});
});

// Everything below is scoped to ONE store of ONE tenant (tenant isolation):
// every query filters by BOTH store_id and tenant_id from merchant_assignments.
merchantRouter.use('/merchant', requireIdentity, requireRole('merchant'), merchantScope);
const getScope=(res:{locals:Record<string,any>})=>res.locals.scope as Scope;

const EXCLUDED_STATUSES=`('cancelled','refunded')`;
const MONEY=/^\d{1,8}(\.\d{1,2})?$/;
const ymd=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dashKey=(s:Scope)=>`vendra:merchant:dashboard:${s.tenantId}:${s.storeId}`;
async function bustDashboard(s:Scope){try{await (await redis()).del(dashKey(s));}catch{/* cache is optional */}}

merchantRouter.get('/merchant/me',async(_req,res)=>{
 const s=getScope(res);
 const store=await prisma.stores.findFirst({where:{id:s.storeId,tenant_id:s.tenantId},select:{id:true,tenant_id:true,name:true,slug:true,currency:true,logo_url:true,created_at:true}});
 json(res,{store});
});

// ---------------------------------------------------------------------------
// GET /api/merchant/dashboard — KPIs, 30-day sales, top products, stock alerts.
// The 30-day window ends at the store's latest order (the dataset is historical).
// Cached in Redis for 60 s so the dashboard opens well under 2 s on shopdb_full.
// ---------------------------------------------------------------------------
merchantRouter.get('/merchant/dashboard',async(req,res)=>{
 const s=getScope(res);
 const started=Date.now();
 if(req.query.fresh!=='1'){
  try{const hit=await (await redis()).get(dashKey(s));if(hit){const data=JSON.parse(hit);return json(res,{...data,cached:true,took_ms:Date.now()-started});}}catch{/* no cache */}
 }
 const db=authDb();const p=[s.storeId,s.tenantId];
 const [[anchorRow]]=await db.query<RowDataPacket[]>('SELECT MAX(created_at) AS last_order FROM orders WHERE store_id=? AND tenant_id=?',p);
 const lastOrder:Date|null=anchorRow?.last_order?new Date(anchorRow.last_order):null;
 const windowEnd=lastOrder??new Date();
 const windowStart=new Date(windowEnd.getTime()-29*86400000);windowStart.setHours(0,0,0,0);

 const [statusRows,dailyRows,topRows,[inventory],lowRows,recentRows]=await Promise.all([
  db.query<RowDataPacket[]>('SELECT status,COUNT(*) AS orders,COALESCE(SUM(total),0) AS revenue FROM orders WHERE store_id=? AND tenant_id=? GROUP BY status',p).then(r=>r[0]),
  db.query<RowDataPacket[]>(`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') AS day,COUNT(*) AS orders,COALESCE(SUM(total),0) AS revenue FROM orders
   WHERE store_id=? AND tenant_id=? AND created_at>=? AND status NOT IN ${EXCLUDED_STATUSES} GROUP BY DATE_FORMAT(created_at,'%Y-%m-%d') ORDER BY day`,[...p,windowStart]).then(r=>r[0]),
  db.query<RowDataPacket[]>(`SELECT oi.product_id,p.title,p.sku,SUM(oi.quantity) AS units,SUM(oi.line_total) AS revenue
   FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id AND p.store_id=o.store_id
   WHERE o.store_id=? AND o.tenant_id=? AND o.created_at>=? AND o.status NOT IN ${EXCLUDED_STATUSES}
   GROUP BY oi.product_id,p.title,p.sku ORDER BY units DESC,revenue DESC LIMIT 5`,[...p,windowStart]).then(r=>r[0]),
  db.query<RowDataPacket[]>(`SELECT COUNT(*) AS products,COALESCE(SUM(is_active),0) AS active,COALESCE(SUM(stock_qty=0),0) AS out_of_stock,
   COALESCE(SUM(stock_qty>0 AND stock_qty<=5),0) AS low_stock,COALESCE(SUM(stock_qty),0) AS units_in_stock,
   COALESCE(SUM(stock_qty*price),0) AS stock_value FROM products WHERE store_id=? AND tenant_id=?`,p).then(r=>r[0]),
  db.query<RowDataPacket[]>(`SELECT id,title,sku,stock_qty,is_active FROM products WHERE store_id=? AND tenant_id=? AND is_active=1 AND stock_qty<=5
   ORDER BY stock_qty ASC,id ASC LIMIT 8`,p).then(r=>r[0]),
  db.query<RowDataPacket[]>('SELECT id,order_number,status,total,item_count,created_at FROM orders WHERE store_id=? AND tenant_id=? ORDER BY created_at DESC,id DESC LIMIT 6',p).then(r=>r[0])
 ]);

 let orders=0,revenue=0,valid=0;
 const byStatus=statusRows.map(r=>{const n=Number(r.orders),v=Number(r.revenue);orders+=n;if(!['cancelled','refunded'].includes(r.status)){revenue+=v;valid+=n;}return {status:r.status,orders:n,revenue:v.toFixed(2)};});
 // fill every day in the window so the chart has no gaps
 const dayMap=new Map(dailyRows.map(r=>[String(r.day),r]));
 const daily=[];
 for(let d=new Date(windowStart);d<=windowEnd;d=new Date(d.getTime()+86400000)){
  const key=ymd(d);const r=dayMap.get(key);
  daily.push({day:key,orders:r?Number(r.orders):0,revenue:r?Number(r.revenue).toFixed(2):'0.00'});
 }
 const windowRevenue=daily.reduce((a,d)=>a+Number(d.revenue),0);
 const data={
  store_id:s.storeId,
  kpis:{total_orders:orders,completed_orders:valid,revenue:revenue.toFixed(2),avg_order_value:valid?(revenue/valid).toFixed(2):'0.00',
   window_revenue:windowRevenue.toFixed(2),window_orders:daily.reduce((a,d)=>a+d.orders,0)},
  window:{from:ymd(windowStart),to:ymd(windowEnd),last_order:lastOrder},
  by_status:byStatus,daily,
  top_products:topRows.map(r=>({product_id:String(r.product_id),title:r.title,sku:r.sku,units:Number(r.units),revenue:Number(r.revenue).toFixed(2)})),
  inventory:{products:Number(inventory.products),active:Number(inventory.active),out_of_stock:Number(inventory.out_of_stock),low_stock:Number(inventory.low_stock),
   units_in_stock:Number(inventory.units_in_stock),stock_value:Number(inventory.stock_value).toFixed(2)},
  low_stock:lowRows.map(r=>({id:String(r.id),title:r.title,sku:r.sku,stock_qty:Number(r.stock_qty)})),
  recent_orders:recentRows.map(r=>({id:String(r.id),order_number:r.order_number,status:r.status,total:String(r.total),item_count:Number(r.item_count),created_at:r.created_at})),
  generated_at:new Date().toISOString()
 };
 try{await (await redis()).set(dashKey(s),JSON.stringify(data),{EX:60});}catch{/* cache is optional */}
 json(res,{...data,cached:false,took_ms:Date.now()-started});
});

// ---------------------------------------------------------------------------
// GET /api/merchant/products?q&category&stock=all|in|low|out&status=all|active|inactive&sort&page&limit
// ---------------------------------------------------------------------------
const PRODUCT_COLS='id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url';
const productOut=(r:RowDataPacket)=>({id:String(r.id),sku:r.sku,title:r.title,category:r.category,price:String(r.price),
 old_price:r.old_price==null?null:String(r.old_price),stock_qty:Number(r.stock_qty),is_active:Boolean(r.is_active),
 created_at:r.created_at,description:r.description??null,image_url:r.image_url??null});

merchantRouter.get('/merchant/products',async(req,res)=>{
 const s=getScope(res),{page,limit,skip}=pageArgs(req);
 const q=optionalString(req.query.q,'q',100)||'';
 const category=optionalString(req.query.category,'category',60)||'';
 const stock=optionalString(req.query.stock,'stock',10)||'all';
 const status=optionalString(req.query.status,'status',10)||'all';
 const sort=optionalString(req.query.sort,'sort',20)||'newest';
 if(!['all','in','low','out'].includes(stock))throw new HttpError(400,'Invalid stock');
 if(!['all','active','inactive'].includes(status))throw new HttpError(400,'Invalid status');
 const orders:Record<string,string>={newest:'id DESC',oldest:'id ASC',stock_asc:'stock_qty ASC,id ASC',stock_desc:'stock_qty DESC,id ASC',price_asc:'price ASC,id ASC',price_desc:'price DESC,id ASC',title:'title ASC,id ASC'};
 if(!orders[sort])throw new HttpError(400,'Invalid sort');
 const where=['store_id=?','tenant_id=?'];const params:(string|number)[]=[s.storeId,s.tenantId];
 if(q){where.push('(title LIKE ? OR sku LIKE ?)');params.push(`%${q}%`,`%${q}%`);}
 if(category){where.push('category=?');params.push(category);}
 if(stock==='in')where.push('stock_qty>5');
 if(stock==='low')where.push('stock_qty>0 AND stock_qty<=5');
 if(stock==='out')where.push('stock_qty=0');
 if(status==='active')where.push('is_active=1');
 if(status==='inactive')where.push('is_active=0');
 const db=authDb();const w=where.join(' AND ');
 const [[count]]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM products WHERE ${w}`,params);
 const [rows]=await db.query<RowDataPacket[]>(`SELECT ${PRODUCT_COLS} FROM products WHERE ${w} ORDER BY ${orders[sort]} LIMIT ? OFFSET ?`,[...params,limit,skip]);
 const [cats]=await db.query<RowDataPacket[]>('SELECT category,COUNT(*) AS n FROM products WHERE store_id=? AND tenant_id=? GROUP BY category ORDER BY category',[s.storeId,s.tenantId]);
 json(res,{data:rows.map(productOut),total:Number(count.total),page,limit,categories:cats.map(c=>({category:c.category,count:Number(c.n)}))});
});

merchantRouter.get('/merchant/products/:id',async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const [rows]=await authDb().query<RowDataPacket[]>(`SELECT ${PRODUCT_COLS} FROM products WHERE id=? AND store_id=? AND tenant_id=? LIMIT 1`,[id.toString(),s.storeId,s.tenantId]);
 if(!rows.length)throw new HttpError(404,'Product not found');
 json(res,{data:productOut(rows[0])});
});

merchantRouter.post('/merchant/products',requireDevWrites,async(req,res)=>{
 const s=getScope(res),sku=requiredString(req.body?.sku,'sku',40),title=requiredString(req.body?.title,'title',200),category=requiredString(req.body?.category,'category',60);
 const amount=requiredString(req.body?.price,'price',12);
 if(!MONEY.test(amount))throw new HttpError(400,'Invalid price');
 const stock=integer(req.body?.stockQty,'stockQty',0,100000000);
 const active=req.body?.isActive===undefined?true:req.body.isActive;
 if(typeof active!=='boolean')throw new HttpError(400,'Invalid isActive');
 const description=optionalString(req.body?.description,'description',10000)||null;
 const image_url=optionalString(req.body?.image_url,'image_url',2048)||null;
 const old_price=optionalString(req.body?.old_price,'old_price',12)||null;
 if(old_price&&!MONEY.test(old_price))throw new HttpError(400,'Invalid old_price');
 const dup=await prisma.products.findFirst({where:{store_id:s.storeId,sku},select:{id:true}});
 if(dup)throw new HttpError(409,'A product with this SKU already exists in your store');
 const created=await prisma.products.create({data:{tenant_id:s.tenantId,store_id:s.storeId,sku,title,category,price:amount,stock_qty:stock,is_active:active,created_at:new Date(),description,image_url,old_price},
  select:{id:true,sku:true,title:true,category:true,price:true,old_price:true,stock_qty:true,is_active:true,created_at:true,description:true,image_url:true}});
 await bustDashboard(s);
 json(res,{data:created},201);
});

merchantRouter.patch('/merchant/products/:id',requireDevWrites,async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const product=await prisma.products.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},select:{id:true}});
 if(!product)throw new HttpError(404,'Product not found');
 const data:{title?:string;category?:string;sku?:string;price?:string;stock_qty?:number;is_active?:boolean;description?:string|null;old_price?:string|null;image_url?:string|null}={};
 for(const [name,col,max] of [['title','title',200],['category','category',60],['sku','sku',40]] as const){if(req.body?.[name]!==undefined)data[col]=requiredString(req.body[name],name,max);}
 if(req.body?.price!==undefined){const p=requiredString(req.body.price,'price',12);if(!MONEY.test(p))throw new HttpError(400,'Invalid price');data.price=p;}
 if(req.body?.stockQty!==undefined)data.stock_qty=integer(req.body.stockQty,'stockQty',0,100000000);
 if(req.body?.isActive!==undefined){if(typeof req.body.isActive!=='boolean')throw new HttpError(400,'Invalid isActive');data.is_active=req.body.isActive;}
 for(const key of ['description','image_url'] as const){
  if(req.body?.[key]!==undefined){
   if(req.body[key]!==null && (typeof req.body[key]!=='string'||req.body[key].length>(key==='description'?10000:2048)))throw new HttpError(400,`Invalid ${key}`);
   data[key]=req.body[key]||null;
  }
 }
 if(req.body?.old_price!==undefined){const v=req.body.old_price;
  if(v!==null && v!=='' && (typeof v!=='string'||!MONEY.test(v)))throw new HttpError(400,'Invalid old_price');
  data.old_price=v||null;
 }
 if(!Object.keys(data).length)throw new HttpError(400,'No fields supplied');
 if(data.sku){const dup=await prisma.products.findFirst({where:{store_id:s.storeId,sku:data.sku,NOT:{id}},select:{id:true}});if(dup)throw new HttpError(409,'A product with this SKU already exists in your store');}
 await prisma.products.updateMany({where:{id,store_id:s.storeId,tenant_id:s.tenantId},data});
 await bustDashboard(s);
 const [rows]=await authDb().query<RowDataPacket[]>(`SELECT ${PRODUCT_COLS} FROM products WHERE id=? AND store_id=? AND tenant_id=?`,[id.toString(),s.storeId,s.tenantId]);
 json(res,{data:productOut(rows[0])});
});

// POST /api/merchant/products/:id/stock {delta} (e.g. +10 / -3) or {set} — atomic inventory change
merchantRouter.post('/merchant/products/:id/stock',requireDevWrites,async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const db=authDb();let result;
 if(req.body?.set!==undefined){
  const value=integer(req.body.set,'set',0,100000000);
  [result]=await db.execute('UPDATE products SET stock_qty=? WHERE id=? AND store_id=? AND tenant_id=?',[value,id.toString(),s.storeId,s.tenantId]);
 } else {
  const raw=req.body?.delta;
  if(typeof raw!=='number'||!Number.isInteger(raw)||raw===0||Math.abs(raw)>1000000)throw new HttpError(400,'Invalid delta');
  // never below zero; done in ONE statement so two staff members cannot overwrite each other
  [result]=await db.execute('UPDATE products SET stock_qty=GREATEST(CAST(stock_qty AS SIGNED)+?,0) WHERE id=? AND store_id=? AND tenant_id=?',[raw,id.toString(),s.storeId,s.tenantId]);
 }
 if(!(result as {affectedRows?:number}).affectedRows){
  const [rows]=await db.query<RowDataPacket[]>('SELECT id FROM products WHERE id=? AND store_id=? AND tenant_id=?',[id.toString(),s.storeId,s.tenantId]);
  if(!rows.length)throw new HttpError(404,'Product not found');
 }
 await bustDashboard(s);
 const [rows]=await db.query<RowDataPacket[]>(`SELECT ${PRODUCT_COLS} FROM products WHERE id=? AND store_id=? AND tenant_id=?`,[id.toString(),s.storeId,s.tenantId]);
 json(res,{data:productOut(rows[0])});
});

merchantRouter.patch('/merchant/store',requireDevWrites,async(req,res)=>{
 const s=getScope(res);
 const data:{name?:string;logo_url?:string|null}={};
 if(req.body?.name!==undefined)data.name=requiredString(req.body.name,'name',120);
 if(req.body?.logo_url!==undefined){
  const v=req.body.logo_url;if(v!==null&&(typeof v!=='string'||v.length>2048))throw new HttpError(400,'Invalid logo_url');
  data.logo_url=v||null;
 }
 if(!Object.keys(data).length)throw new HttpError(400,'No fields supplied');
 await prisma.stores.updateMany({where:{id:s.storeId,tenant_id:s.tenantId},data});json(res,{ok:true});
});

// ---------------------------------------------------------------------------
// GET /api/merchant/orders?status&q&page&limit — store orders with total count
// ---------------------------------------------------------------------------
const ORDER_STATUSES=['pending','paid','fulfilled','shipped','delivered','cancelled','refunded'];
merchantRouter.get('/merchant/orders',async(req,res)=>{
 const s=getScope(res),{page,limit,skip}=pageArgs(req);
 const status=optionalString(req.query.status,'status',20)||'';
 const q=optionalString(req.query.q,'q',40)||'';
 if(status&&!ORDER_STATUSES.includes(status))throw new HttpError(400,'Invalid status');
 const where=['o.store_id=?','o.tenant_id=?'];const params:(string|number)[]=[s.storeId,s.tenantId];
 if(status){where.push('o.status=?');params.push(status);}
 if(q){where.push('o.order_number LIKE ?');params.push(`${q.toUpperCase()}%`);}
 const db=authDb();const w=where.join(' AND ');
 const [[count]]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM orders o WHERE ${w}`,params);
 const [rows]=await db.query<RowDataPacket[]>(`SELECT o.id,o.order_number,o.status,o.total,o.currency,o.item_count,o.shipping_city,o.created_at,
  c.first_name,c.last_name FROM orders o LEFT JOIN customers c ON c.id=o.customer_id
  WHERE ${w} ORDER BY o.created_at DESC,o.id DESC LIMIT ? OFFSET ?`,[...params,limit,skip]);
 json(res,{data:rows.map(r=>({id:String(r.id),order_number:r.order_number,status:r.status,total:String(r.total),currency:r.currency,item_count:Number(r.item_count),
  shipping_city:r.shipping_city,created_at:r.created_at,customer:[r.first_name,r.last_name].filter(Boolean).join(' ')||null})),total:Number(count.total),page,limit});
});

merchantRouter.get('/merchant/orders/:id',async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const data=await prisma.orders.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},include:{
  order_items:{select:{product_id:true,quantity:true,unit_price:true,line_total:true,products:{select:{title:true,sku:true}}}},
  customers:{select:{first_name:true,last_name:true,city:true,country_code:true}}}});
 if(!data)throw new HttpError(404,'Order not found');
 json(res,{data:{...data,next_statuses:transitions[data.status]??[]}});
});
const transitions:Record<string,string[]>={pending:['paid','cancelled'],paid:['fulfilled','refunded'],fulfilled:['shipped'],shipped:['delivered'],delivered:[],cancelled:[],refunded:[]};
merchantRouter.patch('/merchant/orders/:id/status',requireDevWrites,async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id)),status=requiredString(req.body?.status,'status',20);
 const current=await prisma.orders.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},select:{status:true}});
 if(!current)throw new HttpError(404,'Order not found');
 if(!transitions[current.status]?.includes(status))throw new HttpError(409,'Illegal order status transition');
 const changed=await prisma.orders.updateMany({where:{id,store_id:s.storeId,tenant_id:s.tenantId,status:current.status},data:{status:status as typeof current.status,updated_at:new Date()}});
 if(changed.count!==1)throw new HttpError(409,'Order changed concurrently');
 await bustDashboard(s);
 json(res,{ok:true,status,next_statuses:transitions[status]??[]});
});
merchantRouter.get('/merchant/sales/summary',async(_req,res)=>{
 const s=getScope(res);
 const groups=await prisma.orders.groupBy({by:['status'],where:{store_id:s.storeId,tenant_id:s.tenantId},_count:{_all:true},_sum:{total:true}});
 json(res,{storeId:s.storeId,groups});
});
