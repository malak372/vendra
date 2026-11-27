import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireIdentity,requireRole,type Identity } from '../lib/sessions';
import { requireAuthWrites } from '../middleware/auth-writes';
import { bigId,HttpError,integer,json,optionalString,pageArgs } from '../lib/http';
export const reviewsRouter=Router();
reviewsRouter.get('/products/:id/reviews',async(req,res)=>{
 const productId=bigId(String(req.params.id));const {page,limit,skip}=pageArgs(req);
 const exists=await prisma.products.findFirst({where:{id:productId,is_active:true},select:{id:true}});
 if(!exists)throw new HttpError(404,'Product not found');
 const [summary,records]=await Promise.all([
  prisma.reviews.aggregate({where:{product_id:productId},_avg:{rating:true},_count:{_all:true}}),
  prisma.reviews.findMany({where:{product_id:productId},orderBy:[{created_at:'desc'},{id:'desc'}],skip,take:limit,select:{id:true,user_id:true,rating:true,comment:true,created_at:true}})
 ]);
 // No public app_users names are exposed without explicit consent; author is anonymized.
 json(res,{average:summary._avg.rating===null?null:Number(summary._avg.rating.toFixed(1)),count:summary._count._all,
 data:records.map(r=>({id:r.id.toString(),rating:r.rating,comment:r.comment,author:`User ${r.user_id.toString()}`,created_at:r.created_at})),page,limit});
});
reviewsRouter.post('/products/:id/reviews',requireIdentity,requireRole('customer'),requireAuthWrites,async(req,res)=>{
 const identity=res.locals.identity as Identity;const id=bigId(String(req.params.id));
 const rating=integer(req.body?.rating,'rating',1,5);const comment=optionalString(req.body?.comment,'comment',2000)||null;
 const exists=await prisma.products.findFirst({where:{id,is_active:true},select:{id:true}});
 if(!exists)throw new HttpError(404,'Product not found');
 const review=await prisma.reviews.upsert({where:{product_id_user_id:{product_id:id,user_id:BigInt(identity.id)}},
  create:{product_id:id,user_id:BigInt(identity.id),rating,comment},update:{rating,comment,created_at:new Date()}});
 json(res,{ok:true,id:review.id.toString()});
});
