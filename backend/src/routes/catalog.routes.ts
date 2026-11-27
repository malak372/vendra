import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { elastic } from '../lib/search';
import { bigId, HttpError, integer, json, optionalString, pageArgs } from '../lib/http';
export const catalogRouter=Router();
catalogRouter.get('/catalog/products',async(req,res)=>{
 const {page,limit,skip}=pageArgs(req);
 const q=optionalString(req.query.q,'q',100) || '';
 const category=optionalString(req.query.category,'category',60) || '';
 const storeId=req.query.storeId ? integer(req.query.storeId,'storeId') : undefined;
 const where={is_active:true,...(category?{category}:{}),...(storeId?{store_id:storeId}:{}),...(q?{OR:[{title:{contains:q}},{sku:{contains:q}},{category:{contains:q}}]}:{})};
 // With elastic configured and q present, search the ES index and confirm results again in MySQL.
 if(q && process.env.ELASTICSEARCH_URL){
  const es=elastic();
  const result=await es.search({index:process.env.ELASTICSEARCH_INDEX||'vendra-products',from:skip,size:limit,query:{bool:{must:[{multi_match:{query:q,fields:['title^3','sku^2','category']}}],filter:[{term:{is_active:true}},...(storeId?[{term:{store_id:storeId}}]:[]),...(category?[{term:{category}}]:[])]}}});
  const ids=result.hits.hits.map(h=>String(h._id)).filter(id=>/^\d+$/.test(id));
  if(!ids.length)return json(res,{data:[],page,limit,source:'elasticsearch'});
  const products=await prisma.products.findMany({where:{id:{in:ids.map(BigInt)},is_active:true,...(storeId?{store_id:storeId}:{})},select:{id:true,store_id:true,sku:true,title:true,category:true,price:true,stock_qty:true}});
  const byId=new Map(products.map(p=>[p.id.toString(),p]));
  return json(res,{data:ids.map(id=>byId.get(id)).filter(Boolean),page,limit,source:'elasticsearch'});
 }
 const data=await prisma.products.findMany({where,select:{id:true,store_id:true,sku:true,title:true,category:true,price:true,stock_qty:true},orderBy:{id:'asc'},skip,take:limit});
 return json(res,{data,page,limit,source:'mysql'});
});
catalogRouter.get('/catalog/products/:id',async(req,res)=>{
 const id=bigId(String(req.params.id));
 const item=await prisma.products.findFirst({where:{id,is_active:true},select:{id:true,store_id:true,sku:true,title:true,category:true,price:true,stock_qty:true,stores:{select:{name:true,slug:true,currency:true}}}});
 if(!item)throw new HttpError(404,'Product not found');json(res,{data:item});
});
