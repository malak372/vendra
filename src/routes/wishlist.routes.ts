import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { authDb } from '../lib/auth-db';
import { col, schemaInfo } from '../lib/schema-info';
import { requireIdentity,requireRole,type Identity } from '../lib/sessions';
import { requireAuthWrites } from '../middleware/auth-writes';
import { bigId,HttpError,json,pageArgs } from '../lib/http';
export const wishlistRouter=Router();
wishlistRouter.use('/wishlist',requireIdentity,requireRole('customer'));

const notInstalled=()=>new HttpError(503,'Wishlist is not installed on this database yet (run sql/04_catalog_wishlist_reviews.sql)');

// GET /api/wishlist
wishlistRouter.get('/wishlist',async(req,res)=>{
 const s=await schemaInfo();const {page,limit,skip}=pageArgs(req);
 if(!s.wishlist)return json(res,{data:[],page,limit,note:'wishlist table not installed (sql/04)'});
 const identity=res.locals.identity as Identity;
 const [rows]=await authDb().query<RowDataPacket[]>(`
  SELECT w.product_id,w.created_at,p.id,p.sku,p.title,p.category,p.price,p.stock_qty,
   ${col(s.productImage,'p.image_url','image_url')},${col(s.productOldPrice,'p.old_price','old_price')},
   s.id AS store_id,s.name AS store_name,s.slug AS store_slug,s.currency
  FROM wishlist w
  LEFT JOIN products p ON p.id=w.product_id AND p.is_active=1
  LEFT JOIN stores s ON s.id=p.store_id
  WHERE w.user_id=? ORDER BY w.created_at DESC LIMIT ? OFFSET ?`,[identity.id,limit,skip]);
 json(res,{data:rows.map(r=>({product_id:String(r.product_id),created_at:r.created_at,
  product:r.id?{id:String(r.id),sku:r.sku,title:r.title,category:r.category,price:String(r.price),stock_qty:Number(r.stock_qty),
   image_url:r.image_url??null,old_price:r.old_price==null?null:String(r.old_price),
   store:{id:r.store_id,name:r.store_name,slug:r.store_slug,currency:r.currency}}:null})),page,limit});
});

// POST /api/wishlist {product_id}
wishlistRouter.post('/wishlist',requireAuthWrites,async(req,res)=>{
 const s=await schemaInfo();if(!s.wishlist)throw notInstalled();
 const identity=res.locals.identity as Identity;const id=bigId(String(req.body?.product_id),'product_id');
 const [p]=await authDb().query<RowDataPacket[]>('SELECT id FROM products WHERE id=? AND is_active=1 LIMIT 1',[id.toString()]);
 if(!p.length)throw new HttpError(404,'Product not found');
 await authDb().execute('INSERT IGNORE INTO wishlist(user_id,product_id) VALUES(?,?)',[identity.id,id.toString()]);
 json(res,{ok:true});
});

// DELETE /api/wishlist/:productId
wishlistRouter.delete('/wishlist/:productId',requireAuthWrites,async(req,res)=>{
 const s=await schemaInfo();if(!s.wishlist)throw notInstalled();
 const identity=res.locals.identity as Identity;const id=bigId(String(req.params.productId),'productId');
 await authDb().execute('DELETE FROM wishlist WHERE user_id=? AND product_id=?',[identity.id,id.toString()]);
 json(res,{ok:true});
});
