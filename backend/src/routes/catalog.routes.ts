import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authDb } from '../lib/auth-db';
import { searchProductIds } from '../lib/search';
import type { RowDataPacket } from 'mysql2';
import { bigId, HttpError, integer, json, optionalString, pageArgs } from '../lib/http';
export const catalogRouter = Router();

type ProductRow = RowDataPacket & {
 id:string; title:string; description:string|null; category:string; price:string; old_price:string|null;
 stock_qty:number; image_url:string|null; store_id:number; store_name:string; store_slug:string; currency:string;
 rating:string|null; review_count:number;
};
const productOutput=(p:ProductRow)=>({
 id:String(p.id), title:p.title,description:p.description, category:p.category, price:String(p.price),
 old_price:p.old_price===null?null:String(p.old_price),stock_qty:Number(p.stock_qty),image_url:p.image_url,
 rating:p.rating===null?null:Number(p.rating),review_count:Number(p.review_count),
 store:{id:p.store_id,name:p.store_name,slug:p.store_slug,currency:p.currency}
});

// Parameterized SQL ensures search, category, store, price and ratings work together.
// Avoid loading large tables into Node; the database applies LIMIT and OFFSET.
catalogRouter.get('/catalog/products',async(req,res)=>{
 const {page,limit,skip}=pageArgs(req);
 const q=optionalString(req.query.q,'q',100)||'';
 const category=optionalString(req.query.category,'category',60)||'';
 const slug=optionalString(req.query.store,'store',120)||'';
 const maxPrice=optionalString(req.query.max_price,'max_price',20);
 const minRating=optionalString(req.query.min_rating,'min_rating',8);
 const sort=optionalString(req.query.sort,'sort',30)||'newest';
 const allowed=['newest','price_asc','price_desc','rating'];
 if(!allowed.includes(sort))throw new HttpError(400,'Invalid sort');
 if(maxPrice!==undefined && (!/^(?:\d{1,8})(?:\.\d{1,2})?$/.test(maxPrice)))throw new HttpError(400,'Invalid max_price');
 if(minRating!==undefined && (!/^(?:[0-4](?:\.\d)?|5(?:\.0)?)$/.test(minRating)))throw new HttpError(400,'Invalid min_rating');
 const conditions=['p.is_active=1'];const params:(string|number)[]=[];
 let searchEngine = 'mysql';

 if(q) {
  let ids: string[] | null = null;

  if(process.env.ELASTICSEARCH_URL) {
   try {
    ids = await searchProductIds(q);
   } catch {
    console.warn('Elasticsearch unavailable; using MySQL fallback');
   }
  }

  if(ids && ids.length > 0) {
   conditions.push(
    `(p.id IN (${ids.map(() => '?').join(',')}) OR s.name LIKE ?)`
   );
   params.push(...ids, `%${q}%`);
   searchEngine = 'elasticsearch';
  } else {
   conditions.push('(p.title LIKE ? OR p.category LIKE ? OR s.name LIKE ? OR p.sku LIKE ?)');
   for(let i=0;i<4;i++) params.push(`%${q}%`);
  }
 }

 res.setHeader('X-Search-Engine', searchEngine);
 if(category){conditions.push('p.category=?');params.push(category);}
 if(slug){conditions.push('s.slug=?');params.push(slug);}
 if(maxPrice!==undefined){conditions.push('p.price<=?');params.push(maxPrice);}
 if(minRating!==undefined){conditions.push('COALESCE(rv.rating,0)>=?');params.push(Number(minRating));}
 const from=' FROM products p JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id LEFT JOIN (SELECT product_id, ROUND(AVG(rating),1) AS rating, COUNT(*) AS review_count FROM reviews GROUP BY product_id) rv ON rv.product_id=p.id';
 const where=` WHERE ${conditions.join(' AND ')}`;
 const order=sort==='price_asc'?'p.price ASC,p.id ASC':sort==='price_desc'?'p.price DESC,p.id ASC':sort==='rating'?'COALESCE(rv.rating,0) DESC,p.id ASC':'p.created_at DESC,p.id DESC';
 const db=authDb();
 const [countRows]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total${from}${where}`,params);
 const [rows]=await db.query<ProductRow[]>(`SELECT p.id,p.title,p.description,p.category,p.price,p.old_price,p.stock_qty,p.image_url,p.store_id,s.name AS store_name,s.slug AS store_slug,s.currency,rv.rating,COALESCE(rv.review_count,0) AS review_count${from}${where} ORDER BY ${order} LIMIT ? OFFSET ?`,[...params,limit,skip]);
 json(res,{data:rows.map(productOutput),total:Number(countRows[0].total),page,limit});
});

catalogRouter.get('/catalog/categories',async(_req,res)=>{
 const data=await prisma.products.groupBy({by:['category'],where:{is_active:true},_count:{_all:true},orderBy:{category:'asc'}});
 json(res,{data:data.map(x=>({category:x.category,product_count:x._count._all}))});
});

// GET /api/catalog/price-range -> lowest / highest active price (used by the price slider on /products)
catalogRouter.get('/catalog/price-range',async(_req,res)=>{
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT MIN(price) AS min_price, MAX(price) AS max_price FROM products WHERE is_active=1');
 json(res,{min_price:rows[0]?.min_price==null?null:String(rows[0].min_price),max_price:rows[0]?.max_price==null?null:String(rows[0].max_price)});
});

// Best sellers need a GROUP BY over every order item, which is slow on the full dataset.
// The result is computed in the background and kept in memory; until it is ready the
// endpoint answers at once with active products that have a real image.
const TRENDING_TTL_MS=10*60_000;
const TRENDING_WAIT_MS=1500;
let trendingCache:{at:number;rows:RowDataPacket[]}|null=null;
let trendingJob:Promise<RowDataPacket[]>|null=null;
const trendingRow=(r:RowDataPacket)=>({id:String(r.id),title:r.title,category:r.category,price:String(r.price),stock_qty:Number(r.stock_qty),
 image_url:r.image_url,store_id:r.store_id,store_name:r.store_name,store_slug:r.store_slug,currency:r.currency,sold_count:Number(r.sold_count??0)});
function refreshTrending(){
 if(!trendingJob){
  trendingJob=authDb().query<RowDataPacket[]>(`
  SELECT p.id,p.title,p.category,p.price,p.stock_qty,p.image_url,p.store_id,
  s.name AS store_name,s.slug AS store_slug,s.currency, t.sold_count
  FROM (SELECT product_id,SUM(quantity) AS sold_count FROM order_items GROUP BY product_id
  ORDER BY sold_count DESC,product_id ASC LIMIT 30) t
  JOIN products p ON p.id=t.product_id AND p.is_active=1
  JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id
  ORDER BY t.sold_count DESC,p.id ASC`).then(([rows])=>{trendingCache={at:Date.now(),rows};return rows;})
  .finally(()=>{trendingJob=null;});
 }
 return trendingJob;
}
setTimeout(()=>{refreshTrending().catch(()=>{});},3000).unref?.();

catalogRouter.get('/catalog/trending',async(req,res)=>{
 const limit=integer(req.query.limit??'8','limit',1,30);
 let rows:RowDataPacket[]|null=null;
 if(trendingCache&&Date.now()-trendingCache.at<TRENDING_TTL_MS) rows=trendingCache.rows;
 else{
  const job=refreshTrending();
  job.catch(()=>{});
  if(trendingCache) rows=trendingCache.rows; // serve the stale list while refreshing
  else rows=await Promise.race([job,new Promise<null>(r=>setTimeout(()=>r(null),TRENDING_WAIT_MS))]).catch(()=>null);
 }
 if(!rows){
  const [fast]=await authDb().query<RowDataPacket[]>(`
  SELECT p.id,p.title,p.category,p.price,p.stock_qty,p.image_url,p.store_id,
  s.name AS store_name,s.slug AS store_slug,s.currency, 0 AS sold_count
  FROM products p JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id
  WHERE p.is_active=1 AND p.image_url IS NOT NULL AND p.image_url<>''
  ORDER BY (p.id*7919)%10007 LIMIT 300`);
  // a new category and a new store first, so the list is not twelve planters from one shop
  const cats=new Set<string>(); const stores=new Set<number>(); const first:RowDataPacket[]=[]; const rest:RowDataPacket[]=[];
  for(const r of fast){
   if(!cats.has(r.category)&&!stores.has(r.store_id)){ first.push(r); cats.add(r.category); stores.add(r.store_id); }
   else rest.push(r);
  }
  rows=[...first,...rest];
 }
 json(res,{data:rows.slice(0,limit).map(trendingRow)});
});

catalogRouter.get('/catalog/products/:id',async(req,res)=>{
 const id=bigId(String(req.params.id));
 const [rows]=await authDb().query<ProductRow[]>(`SELECT p.id,p.title,p.description,p.category,p.price,p.old_price,p.stock_qty,p.image_url,p.store_id,
 s.name AS store_name,s.slug AS store_slug,s.currency,rv.rating,COALESCE(rv.review_count,0) AS review_count
 FROM products p JOIN stores s ON s.id=p.store_id AND s.tenant_id=p.tenant_id
 LEFT JOIN (SELECT product_id,ROUND(AVG(rating),1) AS rating,COUNT(*) AS review_count FROM reviews WHERE product_id=? GROUP BY product_id) rv ON rv.product_id=p.id
 WHERE p.id=? AND p.is_active=1 LIMIT 1`,[id.toString(),id.toString()]);
 if(!rows.length)throw new HttpError(404,'Product not found');
 json(res,{data:productOutput(rows[0])});
});
