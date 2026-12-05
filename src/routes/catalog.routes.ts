import { Router } from 'express';
import { authDb } from '../lib/auth-db';
import { col, schemaInfo, type SchemaInfo } from '../lib/schema-info';
import type { RowDataPacket } from 'mysql2';
import { bigId, HttpError, integer, json, optionalString, pageArgs } from '../lib/http';
export const catalogRouter = Router();

type ProductRow = RowDataPacket & {
 id:string; title:string; description:string|null; category:string; price:string; old_price:string|null;
 stock_qty:number; image_url:string|null; store_id:number; store_name:string; store_slug:string; currency:string;
 rating:string|null; review_count:number; sku:string;
};
const productOutput=(p:ProductRow)=>({
 id:String(p.id), sku:p.sku, title:p.title,description:p.description, category:p.category, price:String(p.price),
 old_price:p.old_price===null||p.old_price===undefined?null:String(p.old_price),stock_qty:Number(p.stock_qty),image_url:p.image_url,
 rating:p.rating===null||p.rating===undefined?null:Number(p.rating),review_count:Number(p.review_count||0),
 store:{id:p.store_id,name:p.store_name,slug:p.store_slug,currency:p.currency}
});

// Shared SELECT list; optional columns become NULL when sql/04 has not been applied.
function productColumns(s:SchemaInfo){
 return [
  'p.id','p.sku','p.title','p.category','p.price','p.stock_qty','p.store_id',
  col(s.productDescription,'p.description','description'),
  col(s.productOldPrice,'p.old_price','old_price'),
  col(s.productImage,'p.image_url','image_url'),
  's.name AS store_name','s.slug AS store_slug','s.currency',
  s.reviews?'rv.rating':'NULL AS rating',
  s.reviews?'COALESCE(rv.review_count,0) AS review_count':'0 AS review_count'
 ].join(',');
}
const reviewsJoin=(s:SchemaInfo,where='')=>s.reviews
 ?` LEFT JOIN (SELECT product_id, ROUND(AVG(rating),1) AS rating, COUNT(*) AS review_count FROM reviews ${where} GROUP BY product_id) rv ON rv.product_id=p.id`
 :'';

// GET /api/catalog/products?q&category&store&min_price&max_price&min_rating&sort&page&limit
// Parameterized SQL so search, category, store, price and rating filters work together.
catalogRouter.get('/catalog/products',async(req,res)=>{
 const s=await schemaInfo();
 const {page,limit,skip}=pageArgs(req);
 const q=optionalString(req.query.q,'q',100)||'';
 const category=optionalString(req.query.category,'category',60)||'';
 const slug=optionalString(req.query.store,'store',120)||'';
 const minPrice=optionalString(req.query.min_price,'min_price',20);
 const maxPrice=optionalString(req.query.max_price,'max_price',20);
 const minRating=optionalString(req.query.min_rating,'min_rating',8);
 const sort=optionalString(req.query.sort,'sort',30)||'newest';
 const allowed=['newest','price_asc','price_desc','rating'];
 if(!allowed.includes(sort))throw new HttpError(400,'Invalid sort');
 const money=/^(?:\d{1,8})(?:\.\d{1,2})?$/;
 if(minPrice && !money.test(minPrice))throw new HttpError(400,'Invalid min_price');
 if(maxPrice && !money.test(maxPrice))throw new HttpError(400,'Invalid max_price');
 if(minRating && (!/^(?:[0-4](?:\.\d)?|5(?:\.0)?)$/.test(minRating)))throw new HttpError(400,'Invalid min_rating');
 const conditions=['p.is_active=1'];const params:(string|number)[]=[];
 if(q){conditions.push('(p.title LIKE ? OR p.category LIKE ? OR s.name LIKE ? OR p.sku LIKE ?)');for(let i=0;i<4;i++)params.push(`%${q}%`);}
 if(category){conditions.push('p.category=?');params.push(category);}
 if(slug){conditions.push('s.slug=?');params.push(slug);}
 if(minPrice){conditions.push('p.price>=?');params.push(minPrice);}
 if(maxPrice){conditions.push('p.price<=?');params.push(maxPrice);}
 if(minRating && Number(minRating)>0){
  if(!s.reviews)conditions.push('1=0'); // no reviews table -> no product has a rating
  else{conditions.push('COALESCE(rv.rating,0)>=?');params.push(Number(minRating));}
 }
 const from=` FROM products p JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id${reviewsJoin(s)}`;
 const where=` WHERE ${conditions.join(' AND ')}`;
 const order=sort==='price_asc'?'p.price ASC,p.id ASC':sort==='price_desc'?'p.price DESC,p.id ASC'
  :sort==='rating'&&s.reviews?'COALESCE(rv.rating,0) DESC,p.id ASC':'p.created_at DESC,p.id DESC';
 const db=authDb();
 const [countRows]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total${from}${where}`,params);
 const [rows]=await db.query<ProductRow[]>(`SELECT ${productColumns(s)}${from}${where} ORDER BY ${order} LIMIT ? OFFSET ?`,[...params,limit,skip]);
 json(res,{data:rows.map(productOutput),total:Number(countRows[0].total),page,limit});
});

// GET /api/catalog/categories
catalogRouter.get('/catalog/categories',async(_req,res)=>{
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT category, COUNT(*) AS product_count FROM products WHERE is_active=1 GROUP BY category ORDER BY category');
 json(res,{data:rows.map(r=>({category:r.category,product_count:Number(r.product_count)}))});
});

// GET /api/catalog/price-range -> min / max active price (for the price slider)
catalogRouter.get('/catalog/price-range',async(_req,res)=>{
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT MIN(price) AS min_price, MAX(price) AS max_price FROM products WHERE is_active=1');
 json(res,{min_price:rows[0].min_price===null?null:String(rows[0].min_price),max_price:rows[0].max_price===null?null:String(rows[0].max_price)});
});

// GET /api/catalog/trending?limit=8 -> best-selling active products
catalogRouter.get('/catalog/trending',async(req,res)=>{
 const s=await schemaInfo();
 const limit=integer(req.query.limit??'8','limit',1,30);
 const [rows]=await authDb().query<RowDataPacket[]>(`
 SELECT p.id,p.sku,p.title,p.category,p.price,p.stock_qty,${col(s.productImage,'p.image_url','image_url')},
 ${col(s.productOldPrice,'p.old_price','old_price')},p.store_id,
 s.name AS store_name,s.slug AS store_slug,s.currency, t.sold_count
 FROM (SELECT product_id,SUM(quantity) AS sold_count FROM order_items GROUP BY product_id
 ORDER BY sold_count DESC,product_id ASC LIMIT ?) t
 JOIN products p ON p.id=t.product_id AND p.is_active=1
 JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id
 ORDER BY t.sold_count DESC,p.id ASC`,[limit]);
 json(res,{data:rows.map(r=>({id:String(r.id),sku:r.sku,title:r.title,category:r.category,price:String(r.price),
 old_price:r.old_price==null?null:String(r.old_price),stock_qty:Number(r.stock_qty),
 image_url:r.image_url,store_id:r.store_id,store_name:r.store_name,store_slug:r.store_slug,currency:r.currency,sold_count:Number(r.sold_count)}))});
});

// GET /api/catalog/products/:id
catalogRouter.get('/catalog/products/:id',async(req,res)=>{
 const s=await schemaInfo();
 const id=bigId(String(req.params.id));
 const [rows]=await authDb().query<ProductRow[]>(`SELECT ${productColumns(s)}
 FROM products p JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id${reviewsJoin(s,'WHERE product_id=?')}
 WHERE p.id=? AND p.is_active=1 LIMIT 1`,s.reviews?[id.toString(),id.toString()]:[id.toString()]);
 if(!rows.length)throw new HttpError(404,'Product not found');
 json(res,{data:productOutput(rows[0])});
});
