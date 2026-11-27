import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireIdentity, requireRole } from '../lib/sessions';
import { merchantScope, type Scope } from '../middleware/merchant';
import { requireDevWrites } from '../middleware/writes';
import { bigId, HttpError, integer, json, optionalString, pageArgs, requiredString } from '../lib/http';
export const merchantRouter=Router();
merchantRouter.use('/merchant', requireIdentity, requireRole('merchant'), merchantScope);
const getScope=(res:{locals:Record<string,any>})=>res.locals.scope as Scope;
merchantRouter.get('/merchant/me',async(_req,res)=>{
 const s=getScope(res);const store=await prisma.stores.findFirst({where:{id:s.storeId,tenant_id:s.tenantId},select:{id:true,tenant_id:true,name:true,slug:true,currency:true}});
 json(res,{store});
});
merchantRouter.get('/merchant/products',async(req,res)=>{
 const s=getScope(res),{page,limit,skip}=pageArgs(req);
 const data=await prisma.products.findMany({where:{store_id:s.storeId,tenant_id:s.tenantId},orderBy:{id:'asc'},skip,take:limit});json(res,{data,page,limit});
});
merchantRouter.post('/merchant/products',requireDevWrites,async(req,res)=>{
 const s=getScope(res),sku=requiredString(req.body?.sku,'sku',40),title=requiredString(req.body?.title,'title',200),category=requiredString(req.body?.category,'category',60);
 const amount=requiredString(req.body?.price,'price',12);
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(amount))throw new HttpError(400,'Invalid price');
 const stock=integer(req.body?.stockQty,'stockQty',0,100000000);
 const active=req.body?.isActive===undefined?true:req.body.isActive;
 if(typeof active!=='boolean')throw new HttpError(400,'Invalid isActive');
 const created=await prisma.products.create({data:{tenant_id:s.tenantId,store_id:s.storeId,sku,title,category,price:amount,stock_qty:stock,is_active:active,created_at:new Date()}});
 json(res,{data:created},201);
});
merchantRouter.patch('/merchant/products/:id',requireDevWrites,async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const product=await prisma.products.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},select:{id:true}});
 if(!product)throw new HttpError(404,'Product not found');
 const data:{title?:string;category?:string;sku?:string;price?:string;stock_qty?:number;is_active?:boolean}={};
 for(const [name,col,max] of [['title','title',200],['category','category',60],['sku','sku',40]] as const){if(req.body?.[name]!==undefined)data[col]=requiredString(req.body[name],name,max);}
 if(req.body?.price!==undefined){const p=requiredString(req.body.price,'price',12);if(!/^\d{1,8}(\.\d{1,2})?$/.test(p))throw new HttpError(400,'Invalid price');data.price=p;}
 if(req.body?.stockQty!==undefined)data.stock_qty=integer(req.body.stockQty,'stockQty',0,100000000);
 if(req.body?.isActive!==undefined){if(typeof req.body.isActive!=='boolean')throw new HttpError(400,'Invalid isActive');data.is_active=req.body.isActive;}
 if(!Object.keys(data).length)throw new HttpError(400,'No fields supplied');
 await prisma.products.updateMany({where:{id,store_id:s.storeId,tenant_id:s.tenantId},data});
 json(res,{data:await prisma.products.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId}})});
});
merchantRouter.patch('/merchant/store',requireDevWrites,async(req,res)=>{
 const s=getScope(res),name=requiredString(req.body?.name,'name',120);
 await prisma.stores.updateMany({where:{id:s.storeId,tenant_id:s.tenantId},data:{name}});json(res,{ok:true});
});
merchantRouter.get('/merchant/orders',async(req,res)=>{
 const s=getScope(res),{page,limit,skip}=pageArgs(req);
 const data=await prisma.orders.findMany({where:{store_id:s.storeId,tenant_id:s.tenantId},select:{id:true,order_number:true,status:true,total:true,item_count:true,created_at:true},skip,take:limit,orderBy:{id:'desc'}});json(res,{data,page,limit});
});
merchantRouter.get('/merchant/orders/:id',async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id));
 const data=await prisma.orders.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},include:{order_items:{select:{product_id:true,quantity:true,unit_price:true,line_total:true}},customers:{select:{first_name:true,last_name:true,city:true,country_code:true}}}});
 if(!data)throw new HttpError(404,'Order not found');json(res,{data});
});
const transitions:Record<string,string[]>={pending:['paid','cancelled'],paid:['fulfilled','refunded'],fulfilled:['shipped'],shipped:['delivered'],delivered:[],cancelled:[],refunded:[]};
merchantRouter.patch('/merchant/orders/:id/status',requireDevWrites,async(req,res)=>{
 const s=getScope(res),id=bigId(String(req.params.id)),status=requiredString(req.body?.status,'status',20);
 const current=await prisma.orders.findFirst({where:{id,store_id:s.storeId,tenant_id:s.tenantId},select:{status:true}});
 if(!current)throw new HttpError(404,'Order not found');
 if(!transitions[current.status]?.includes(status))throw new HttpError(409,'Illegal order status transition');
 const changed=await prisma.orders.updateMany({where:{id,store_id:s.storeId,tenant_id:s.tenantId,status:current.status},data:{status:status as typeof current.status,updated_at:new Date()}});
 if(changed.count!==1)throw new HttpError(409,'Order changed concurrently');json(res,{ok:true,status});
});
merchantRouter.get('/merchant/sales/summary',async(_req,res)=>{
 const s=getScope(res);
 const groups=await prisma.orders.groupBy({by:['status'],where:{store_id:s.storeId,tenant_id:s.tenantId},_count:{_all:true},_sum:{total:true}});
 json(res,{storeId:s.storeId,groups});
});
