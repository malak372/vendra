import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { authDb } from '../lib/auth-db';
import { col, schemaInfo } from '../lib/schema-info';
import { integer, json } from '../lib/http';
export const featuredRouter=Router();

// GET /api/stores/featured?limit=4
// Stores that have active products (most products first), each with its top category and one featured product.
featuredRouter.get('/stores/featured',async(req,res)=>{
 const s=await schemaInfo();
 const limit=integer(req.query.limit??'4','limit',1,20);
 const db=authDb();
 const [stores]=await db.query<RowDataPacket[]>(`
  SELECT s.id,s.name,s.slug,s.currency,${col(s.storeLogo,'s.logo_url','logo_url')}, c.product_count
  FROM (SELECT store_id, COUNT(*) AS product_count FROM products WHERE is_active=1 GROUP BY store_id
        ORDER BY product_count DESC, store_id ASC LIMIT ?) c
  JOIN stores s ON s.id=c.store_id
  ORDER BY c.product_count DESC, s.id ASC`,[limit]);
 const data=await Promise.all(stores.map(async st=>{
  const [[top]]=await db.query<RowDataPacket[]>('SELECT category FROM products WHERE store_id=? AND is_active=1 GROUP BY category ORDER BY COUNT(*) DESC, category LIMIT 1',[st.id]);
  const [[p]]=await db.query<RowDataPacket[]>(`SELECT id,title,price,${col(s.productImage,'image_url','image_url')} FROM products WHERE store_id=? AND is_active=1 ORDER BY id ASC LIMIT 1`,[st.id]);
  return {id:Number(st.id),name:st.name,slug:st.slug,currency:st.currency,logo_url:st.logo_url??null,
   top_category:top?.category??null,product_count:Number(st.product_count),
   featured_product:p?{id:String(p.id),title:p.title,price:String(p.price),image_url:p.image_url??null}:null};
 }));
 json(res,{data});
});
