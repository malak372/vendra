import { Router } from 'express';
import { requireAuthWrites } from '../middleware/auth-writes';
import { prisma } from '../lib/prisma';
import { indexStoreProducts } from '../lib/search';
import { requireIdentity, requireRole } from '../lib/sessions';
import { HttpError, integer, json, requiredString } from '../lib/http';
import { adminReads } from '../lib/admin-reads';
import { registerAdminReads } from './admin-read.routes';
import { registerAdminAccountActions } from './admin-account.routes';
import { createAdminAccountActions } from '../lib/admin-accounts';
import { log } from '../lib/logger';
export const adminRouter=Router();
adminRouter.use('/admin', requireIdentity, requireRole('admin'));
registerAdminReads(adminRouter, adminReads);
registerAdminAccountActions(adminRouter, createAdminAccountActions(), requireAuthWrites, log);
adminRouter.get('/admin/overview',async(_req,res)=>{
 const [stores,products,orders,tenants]=await Promise.all([prisma.stores.count(),prisma.products.count(),prisma.orders.count(),prisma.tenants.count()]);
 json(res,{stores,products,orders,tenants});
});
adminRouter.post('/admin/search/reindex',async(req,res)=>{
 if(!process.env.ELASTICSEARCH_URL)throw new HttpError(503,'Set ELASTICSEARCH_URL first');
 const storeId=req.body?.storeId===undefined?undefined:integer(req.body.storeId,'storeId');
 const result=await indexStoreProducts(storeId,20000);
 json(res,{...result,note:'Batch limit is 20000; run npm run search:reindex for a full scan'});
});
// Store provisioning is permitted only on a separate dev CLONE; assign merchants after creation.
import { requireDevWrites } from '../middleware/writes';
adminRouter.post('/admin/stores',requireDevWrites,async(req,res)=>{
 const tenantId=integer(req.body?.tenantId,'tenantId');
 const name=requiredString(req.body?.name,'name',120);
 const slug=requiredString(req.body?.slug,'slug',120).toLowerCase();
 if(!/^[a-z0-9-]{3,120}$/.test(slug))throw new HttpError(400,'Invalid store slug');
 const tenant=await prisma.tenants.findUnique({where:{id:tenantId},select:{id:true}});
 if(!tenant)throw new HttpError(404,'Tenant not found');
 const currency=requiredString(req.body?.currency||'USD','currency',3).toUpperCase();
 if(!/^[A-Z]{3}$/.test(currency))throw new HttpError(400,'Invalid currency');
 const store=await prisma.stores.create({data:{tenant_id:tenantId,name,slug,currency,created_at:new Date()}});
 json(res,{data:store,note:'Assign this store to a merchant via /api/admin/merchant-assignments'},201);
});
