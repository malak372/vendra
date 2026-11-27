import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { integer,json } from '../lib/http';
export const featuredRouter=Router();
featuredRouter.get('/stores/featured',async(req,res)=>{
 const limit=integer(req.query.limit??'4','limit',1,20);
 // Consistent deterministic featured selection; adjust ranking for production merchandising.
 const stores=await prisma.stores.findMany({orderBy:{id:'asc'},take:limit,select:{id:true,name:true,slug:true,currency:true,logo_url:true}});
 const data=await Promise.all(stores.map(async s=>{
  const [count,groups,p]=await Promise.all([
   prisma.products.count({where:{store_id:s.id,is_active:true}}),
   prisma.products.groupBy({by:['category'],where:{store_id:s.id,is_active:true},_count:{_all:true},orderBy:{_count:{category:'desc'}},take:1}),
   prisma.products.findFirst({where:{store_id:s.id,is_active:true},orderBy:{id:'asc'},select:{id:true,title:true,price:true,image_url:true}})
  ]);
  return {...s,top_category:groups[0]?.category??null,product_count:count,featured_product:p&&{id:p.id.toString(),title:p.title,price:p.price.toString(),image_url:p.image_url}};
 }));
 json(res,{data});
});
