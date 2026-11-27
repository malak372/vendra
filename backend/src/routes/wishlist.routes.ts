import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireIdentity,requireRole,type Identity } from '../lib/sessions';
import { requireAuthWrites } from '../middleware/auth-writes';
import { bigId,HttpError,json,pageArgs } from '../lib/http';
export const wishlistRouter=Router();
wishlistRouter.use('/wishlist',requireIdentity,requireRole('customer'));
wishlistRouter.get('/wishlist',async(req,res)=>{
 const identity=res.locals.identity as Identity;const {page,limit,skip}=pageArgs(req);
 const entries=await prisma.wishlist.findMany({where:{user_id:BigInt(identity.id)},orderBy:{created_at:'desc'},skip,take:limit});
 const ids=entries.map(e=>e.product_id);
 const products = ids.length ? await prisma.products.findMany({
   where: { id: { in: ids }, is_active: true },
   select: { id: true, title: true, category: true, price: true, image_url: true, stores: { select: { name: true, slug: true } } }
 }) : [];
 const mapping=new Map(products.map(p=>[p.id.toString(),p]));
 json(res,{data:entries.map(e=>({product_id:e.product_id.toString(),created_at:e.created_at,product:mapping.get(e.product_id.toString())??null})),page,limit});
});
wishlistRouter.post('/wishlist',requireAuthWrites,async(req,res)=>{
 const identity=res.locals.identity as Identity;const id=bigId(String(req.body?.product_id),'product_id');
 const p=await prisma.products.findFirst({where:{id,is_active:true},select:{id:true}});
 if(!p)throw new HttpError(404,'Product not found');
 await prisma.wishlist.upsert({where:{user_id_product_id:{user_id:BigInt(identity.id),product_id:id}},
  create:{user_id:BigInt(identity.id),product_id:id},update:{}});json(res,{ok:true});
});
wishlistRouter.delete('/wishlist/:productId',requireAuthWrites,async(req,res)=>{
 const identity=res.locals.identity as Identity;const id=bigId(String(req.params.productId),'productId');
 await prisma.wishlist.deleteMany({where:{user_id:BigInt(identity.id),product_id:id}});json(res,{ok:true});
});
