import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { prisma } from '../lib/prisma';
import { authDb } from '../lib/auth-db';
import { schemaInfo } from '../lib/schema-info';
import { requireIdentity,requireRole,type Identity } from '../lib/sessions';
import { requireAuthWrites } from '../middleware/auth-writes';
import { bigId,HttpError,integer,json,optionalString,pageArgs } from '../lib/http';
export const reviewsRouter=Router();

const productExists=async(id:bigint)=>{
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT id FROM products WHERE id=? AND is_active=1 LIMIT 1',[id.toString()]);
 return rows.length>0;
};

// GET /api/products/:id/reviews
reviewsRouter.get('/products/:id/reviews',async(req,res)=>{
 const productId=bigId(String(req.params.id));const {page,limit,skip}=pageArgs(req);
 if(!await productExists(productId))throw new HttpError(404,'Product not found');
 const s=await schemaInfo();
 if(!s.reviews)return json(res,{average:null,count:0,data:[],page,limit,note:'reviews table not installed (sql/04)'});
 const [summary,records]=await Promise.all([
  prisma.reviews.aggregate({where:{product_id:productId},_avg:{rating:true},_count:{_all:true}}),
  prisma.reviews.findMany({where:{product_id:productId},orderBy:[{created_at:'desc'},{id:'desc'}],skip,take:limit,select:{id:true,user_id:true,rating:true,comment:true,created_at:true}})
 ]);
 // No public app_users names are exposed without explicit consent; author is anonymized.
 json(res,{average:summary._avg.rating===null?null:Number(summary._avg.rating.toFixed(1)),count:summary._count._all,
 data:records.map(r=>({id:r.id.toString(),rating:r.rating,comment:r.comment,author:`User ${r.user_id.toString()}`,created_at:r.created_at})),page,limit});
});

// POST /api/products/:id/reviews  {rating, comment}
reviewsRouter.post('/products/:id/reviews',requireIdentity,requireRole('customer'),requireAuthWrites,async(req,res)=>{
 const s=await schemaInfo();
 if(!s.reviews)throw new HttpError(503,'Reviews are not installed on this database yet (run sql/04_catalog_wishlist_reviews.sql)');
 const identity=res.locals.identity as Identity;const id=bigId(String(req.params.id));
 const rating=integer(req.body?.rating,'rating',1,5);const comment=optionalString(req.body?.comment,'comment',2000)||null;
 if(!await productExists(id))throw new HttpError(404,'Product not found');
 const review=await prisma.reviews.upsert({where:{product_id_user_id:{product_id:id,user_id:BigInt(identity.id)}},
  create:{product_id:id,user_id:BigInt(identity.id),rating,comment},update:{rating,comment,created_at:new Date()}});
 json(res,{ok:true,id:review.id.toString()});
});
