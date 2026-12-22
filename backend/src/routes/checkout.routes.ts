import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma';
import { authDb } from '../lib/auth-db';
import { databaseName } from '../lib/auth-config';
import { cartKey, loadCart } from './cart.routes';
import { requireIdentity, requireRole, type Identity } from '../lib/sessions';
import { requireDevWrites } from '../middleware/writes';
import { bigId, cents, countryCode, HttpError, json, optionalString, price, requiredString, pageArgs } from '../lib/http';
export const checkoutRouter=Router();
const customerOnly=[requireIdentity,requireRole('customer')] as const;
const currentDb=()=>databaseName(process.env.DATABASE_URL);
async function withCheckoutRetry<T>(
  run: () => Promise<T>
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      const e = error as {
        code?: string;
        errno?: number;
        meta?: { code?: string | number };
      };

      const retryable =
        e?.code === 'P2034' ||
        e?.errno === 1213 ||
        e?.code === 'ER_LOCK_DEADLOCK' ||
        (e?.code === 'P2010' && String(e?.meta?.code) === '1213');

      if (!retryable || attempt >= 3) throw error;

      console.warn(`Checkout transaction retry ${attempt}`);

      await new Promise(resolve =>
        setTimeout(resolve, attempt * 100)
      );
    }
  }
}
checkoutRouter.post('/customer/checkout',...customerOnly,requireDevWrites,async(req,res)=>{
 const user=res.locals.identity as Identity,key=await cartKey(req),cart=await loadCart(key);
 if(!cart.storeId||!cart.items.length)throw new HttpError(400,'Cart is empty');
 const firstName=requiredString(req.body?.firstName,'firstName',60);
 const lastName=requiredString(req.body?.lastName,'lastName',60);
 const country=countryCode(req.body?.countryCode);
 const city=optionalString(req.body?.city,'city',80)||null;
 const sortedItems = [...cart.items].sort((a, b) => {
  const x = bigId(a.productId);
  const y = bigId(b.productId);
  return x < y ? -1 : x > y ? 1 : 0;
 });
 const order=await withCheckoutRetry(()=>prisma.$transaction(async tx=>{
  const store=await tx.stores.findUnique({where:{id:cart.storeId!},select:{id:true,tenant_id:true,currency:true}});
  if(!store)throw new HttpError(404,'Store not found');
  const ids=cart.items.map(i=>bigId(i.productId));
  const products=await tx.products.findMany({where:{id:{in:ids},store_id:store.id,tenant_id:store.tenant_id,is_active:true}});
  if(products.length!==cart.items.length)throw new HttpError(409,'Cart contains unavailable products');
  const productById=new Map(products.map(p=>[p.id.toString(),p]));
  let subtotal=0n,itemCount=0;
  for(const item of sortedItems){const p=productById.get(item.productId)!;if(p.stock_qty<item.quantity)throw new HttpError(409,'Insufficient stock');subtotal+=cents(p.price.toString())*BigInt(item.quantity);itemCount+=item.quantity;}
  if(itemCount>65535 || subtotal>999999999999n)throw new HttpError(400,'Order amount or item count exceeds database limits');
  const customer=await tx.customers.findFirst({where:{store_id:store.id,email:user.email},select:{id:true}}) || await tx.customers.create({data:{tenant_id:store.tenant_id,store_id:store.id,email:user.email,first_name:firstName,last_name:lastName,city,country_code:country,created_at:new Date()},select:{id:true}});
  const orderNumber=`VN${Date.now().toString(36).toUpperCase()}${randomBytes(4).toString('hex').toUpperCase()}`;
  const created=await tx.orders.create({data:{tenant_id:store.tenant_id,store_id:store.id,customer_id:customer.id,order_number:orderNumber,status:'pending',channel:'web',currency:store.currency,subtotal:price(subtotal),shipping_fee:'0.00',discount:'0.00',total:price(subtotal),item_count:itemCount,shipping_city:city,shipping_country:country,created_at:new Date(),updated_at:new Date()},select:{id:true,order_number:true,total:true,status:true,store_id:true}});
  for(const item of sortedItems){const p=productById.get(item.productId)!;
   const stock=await tx.products.updateMany({where:{id:p.id,store_id:store.id,tenant_id:store.tenant_id,is_active:true,stock_qty:{gte:item.quantity}},data:{stock_qty:{decrement:item.quantity}}});
   if(stock.count!==1)throw new HttpError(409,'Stock changed during checkout');
   await tx.order_items.create({data:{tenant_id:store.tenant_id,order_id:created.id,product_id:p.id,quantity:item.quantity,unit_price:p.price,line_total:price(cents(p.price.toString())*BigInt(item.quantity))}});
  }
  // SAME database: order and ownership must either commit together or both roll back.
  await tx.$executeRaw`
    INSERT INTO app_order_ownership (user_id, source_db, order_id, store_id)
    VALUES (${BigInt(user.id)}, ${currentDb()}, ${created.id}, ${created.store_id})
  `;
  return created;
 },{timeout:15000}));
 await (await import('../lib/redis')).redis().then(r=>r.del(key));
 json(res,{order},201);
});
checkoutRouter.get('/customer/orders',...customerOnly,async(req,res)=>{
 const user=res.locals.identity as Identity,{page,limit,skip}=pageArgs(req);
 const [rows]=await authDb().query<import('mysql2').RowDataPacket[]>('SELECT order_id,store_id FROM app_order_ownership WHERE user_id=CAST(? AS UNSIGNED) AND source_db=? ORDER BY created_at DESC LIMIT ? OFFSET ?',[user.id,currentDb(),limit,skip]);
 const ids=rows.map(r=>BigInt(String(r.order_id)));
 const orders=ids.length?await prisma.orders.findMany({where:{id:{in:ids}},select:{id:true,store_id:true,order_number:true,status:true,total:true,currency:true,created_at:true},orderBy:{id:'desc'}}):[];
 json(res,{data:orders,page,limit});
});
checkoutRouter.get('/customer/orders/:id',...customerOnly,async(req,res)=>{
 const user=res.locals.identity as Identity,id=bigId(String(req.params.id));
 const [rows]=await authDb().query<import('mysql2').RowDataPacket[]>('SELECT store_id FROM app_order_ownership WHERE user_id=CAST(? AS UNSIGNED) AND source_db=? AND order_id=CAST(? AS UNSIGNED) LIMIT 1',[user.id,currentDb(),id.toString()]);
 if(!rows.length)throw new HttpError(404,'Order not found');
 const order=await prisma.orders.findFirst({where:{id,store_id:Number(rows[0].store_id)},include:{order_items:{select:{quantity:true,unit_price:true,line_total:true,products:{select:{title:true,sku:true}}}}}});
 if(!order)throw new HttpError(404,'Order not found');json(res,{data:order});
});
