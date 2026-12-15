import type { RequestHandler } from 'express';
import type { RowDataPacket } from 'mysql2';
import { authDb } from '../lib/auth-db';
import { integer, HttpError } from '../lib/http';
import { prisma } from '../lib/prisma';
import type { Identity } from '../lib/sessions';
export type Scope={storeId:number;tenantId:number};
export const merchantScope:RequestHandler=async(req,res,next)=>{
 try {
  const principal=res.locals.identity as Identity;
  if(principal.role!=='merchant')throw new HttpError(403,'Merchant login required');
  const [rows]=await authDb().execute<RowDataPacket[]>('SELECT store_id,tenant_id FROM merchant_assignments WHERE user_id=CAST(? AS UNSIGNED)',[principal.id]);
  if(!rows.length)throw new HttpError(403,'No store assigned to merchant');
  let selected:RowDataPacket;
  if(req.headers['x-store-id']!==undefined){const id=integer(req.headers['x-store-id'],'x-store-id',1,4_294_967_295);const found=rows.find(x=>Number(x.store_id)===id);if(!found)throw new HttpError(403,'Store is not assigned to merchant');selected=found;}
  else {if(rows.length!==1)throw new HttpError(400,'Send x-store-id header to select one of your stores');selected=rows[0];}
  const storeId=Number(selected.store_id),tenantId=Number(selected.tenant_id);
  // Re-check actual ownership against the course DB, not just the dev auth mapping.
  const store=await prisma.stores.findFirst({where:{id:storeId,tenant_id:tenantId},select:{id:true}});
  if(!store)throw new HttpError(403,'Assigned store does not exist');
  res.locals.scope={storeId,tenantId} satisfies Scope;
  next();
 } catch(err){next(err);}
};
