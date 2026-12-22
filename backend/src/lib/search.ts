import { Client } from '@elastic/elasticsearch';
let client:Client|undefined;
export function elastic():Client {
 if(!process.env.ELASTICSEARCH_URL)throw new Error('ELASTICSEARCH_URL is not configured');
 return client??=new Client({node:process.env.ELASTICSEARCH_URL});
}
export async function indexStoreProducts(storeId?:number,maximum=20000){
 const client=elastic(),name=process.env.ELASTICSEARCH_INDEX||'vendra-products';
 if(!await client.indices.exists({index:name}))await client.indices.create({index:name,mappings:{properties:{id:{type:'keyword'},store_id:{type:'integer'},tenant_id:{type:'integer'},sku:{type:'text'},title:{type:'text'},category:{type:'keyword'},is_active:{type:'boolean'},stock_qty:{type:'integer'}}}});
 let cursor:bigint|undefined=undefined,total=0;
 for(;;){
  const batch=await prismaProductsBatch(cursor,storeId);
  if(!batch.length)break;
  const operations:unknown[]=[];
  for(const p of batch){operations.push({index:{_index:name,_id:p.id.toString()}});operations.push({...p,id:p.id.toString(),price:p.price.toString()});}
  const result=await client.bulk({operations:operations as any,refresh:false});
  if(result.errors)throw new Error('Elastic bulk index returned errors');
  total+=batch.length;
  cursor=batch[batch.length-1].id;
  if(total>=maximum)break;
 }
 return {indexed:total,limit:maximum};
}
// Lazy import avoids runtime circular dependency.
async function prismaProductsBatch(cursor:bigint|undefined,storeId:number|undefined){
 const {prisma}=await import('./prisma');
 return prisma.products.findMany({where:{...(storeId?{store_id:storeId}:{}),...(cursor?{id:{gt:cursor}}:{})},take:500,orderBy:{id:'asc'},select:{id:true,store_id:true,tenant_id:true,title:true,sku:true,category:true,price:true,is_active:true,stock_qty:true}});
}

export async function searchProductIds(q: string): Promise<string[] | null> {
  const name = process.env.ELASTICSEARCH_INDEX || 'vendra-products';
  const limit = 2000;

  const result = await elastic().search({
    index: name,
    size: limit,
    track_total_hits: true,
    _source: false,
    query: {
      multi_match: {
        query: q,
        fields: ['title^3', 'sku^2', 'category']
      }
    }
  });

  const total = result.hits.total;
  const count = typeof total === 'number' ? total : total?.value ?? 0;

  // Use SQL fallback for broad searches or no matches.
  if (count === 0 || count > limit) return null;

  return result.hits.hits
    .map(hit => hit._id)
    .filter((id): id is string => typeof id === 'string' && /^\d+$/.test(id));
}
