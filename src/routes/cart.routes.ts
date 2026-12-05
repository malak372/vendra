import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';
import { optionalIdentity } from '../lib/sessions';
import { bigId, HttpError, integer, json } from '../lib/http';
export const cartRouter=Router();
export type Cart={storeId:number|null;items:{productId:string;quantity:number}[]};
const ttl=60*60*24*7;
export async function cartKey(req:{headers:Record<string,unknown>}):Promise<string>{
 const identity=await optionalIdentity(req);
 if(identity){if(identity.role!=='customer')throw new HttpError(403,'Customer session required');return `vendra:cart:user:${identity.id}`;}
 const id=req.headers['x-cart-id'];
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id))throw new HttpError(401,'Login or send x-cart-id obtained from POST /api/cart/guest');
 return `vendra:cart:guest:${id}`;
}
export async function loadCart(key:string):Promise<Cart>{const v=await (await redis()).get(key);return v?JSON.parse(v) as Cart:{storeId:null,items:[]};}
export async function saveCart(key:string,cart:Cart){await (await redis()).set(key,JSON.stringify(cart),{EX:ttl});}
cartRouter.post('/cart/guest',async(_req,res)=>{
 const id=randomUUID();await saveCart(`vendra:cart:guest:${id}`,{storeId:null,items:[]});json(res,{cartId:id},201);
});
cartRouter.get('/cart',async(req,res)=>{
 const key=await cartKey(req),cart=await loadCart(key);
 const ids=cart.items.map(i=>BigInt(i.productId));
 const products=ids.length?await prisma.products.findMany({where:{id:{in:ids},...(cart.storeId?{store_id:cart.storeId}:{})},select:{id:true,title:true,price:true,stock_qty:true,is_active:true}}):[];
 const mapped=new Map(products.map(p=>[p.id.toString(),p]));
 json(res,{storeId:cart.storeId,items:cart.items.map(i=>({productId:i.productId,quantity:i.quantity,product:mapped.get(i.productId)||null}))});
});
cartRouter.post('/cart/items',async(req,res)=>{
 const key=await cartKey(req),id=bigId(String(req.body?.product_id ?? req.body?.productId),'product_id'),quantity=integer(req.body?.quantity,'quantity',1,99);
 const product=await prisma.products.findFirst({where:{id,is_active:true},select:{store_id:true,stock_qty:true}});
 if(!product)throw new HttpError(404,'Product unavailable');
 const cart=await loadCart(key);
 if(cart.storeId && cart.storeId!==product.store_id)throw new HttpError(409,'Cart supports one store at a time; clear it before adding another store');
 const previous=cart.items.find(x=>x.productId===id.toString());
 const total=quantity+(previous?.quantity||0);
 if(total>product.stock_qty)throw new HttpError(409,'Not enough stock');
 if(previous)previous.quantity=total;
 else{if(cart.items.length>=30)throw new HttpError(400,'Cart item limit reached');cart.items.push({productId:id.toString(),quantity});}
 cart.storeId=product.store_id;await saveCart(key,cart);json(res,{cart});
});
cartRouter.patch('/cart/items/:id',async(req,res)=>{
 const key=await cartKey(req),id=bigId(String(req.params.id)),quantity=integer(req.body?.quantity,'quantity',0,99);
 const cart=await loadCart(key),entry=cart.items.find(x=>x.productId===id.toString());if(!entry)throw new HttpError(404,'Item not in cart');
 if(quantity===0)cart.items=cart.items.filter(x=>x!==entry);
 else{const p=await prisma.products.findFirst({where:{id,store_id:cart.storeId!,is_active:true},select:{stock_qty:true}});if(!p||p.stock_qty<quantity)throw new HttpError(409,'Not enough stock');entry.quantity=quantity;}
 if(!cart.items.length)cart.storeId=null;
 await saveCart(key,cart);json(res,{cart});
});
cartRouter.delete('/cart/items/:id',async(req,res)=>{
 const key=await cartKey(req),id=bigId(String(req.params.id)),cart=await loadCart(key);
 cart.items=cart.items.filter(x=>x.productId!==id.toString());if(!cart.items.length)cart.storeId=null;
 await saveCart(key,cart);json(res,{cart});
});
cartRouter.delete('/cart',async(req,res)=>{const key=await cartKey(req);await (await redis()).del(key);json(res,{ok:true});});
