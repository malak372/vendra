import { Router } from 'express';
import { requireAuthWrites } from '../middleware/auth-writes';
import bcrypt from 'bcryptjs';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { authDb } from '../lib/auth-db';
import { prisma } from '../lib/prisma';
import { elastic, indexStoreProducts } from '../lib/search';
import { requireIdentity, requireRole } from '../lib/sessions';
import { HttpError, integer, json, pageArgs, requiredString } from '../lib/http';
export const adminRouter=Router();
adminRouter.use('/admin', requireIdentity, requireRole('admin'));
adminRouter.get('/admin/overview',async(_req,res)=>{
 const [stores,products,orders,tenants]=await Promise.all([prisma.stores.count(),prisma.products.count(),prisma.orders.count(),prisma.tenants.count()]);
 json(res,{stores,products,orders,tenants});
});
adminRouter.get('/admin/stores',async(req,res)=>{
 const {page,limit,skip}=pageArgs(req);
 const data=await prisma.stores.findMany({orderBy:{id:'asc'},take:limit,skip,select:{id:true,tenant_id:true,name:true,slug:true,currency:true}});
 json(res,{data,page,limit});
});
adminRouter.get('/admin/users',async(req,res)=>{
 const {page,limit,skip}=pageArgs(req);
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT id,email,role,is_active,created_at FROM app_users ORDER BY id LIMIT ? OFFSET ?',[limit,skip]);
 json(res,{data:rows,page,limit});
});
adminRouter.post('/admin/users',requireAuthWrites,async(req,res)=>{
 const email=requiredString(req.body?.email,'email',190).toLowerCase();
 const password=requiredString(req.body?.password,'password',128);
 const role=requiredString(req.body?.role,'role',20);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10||!['customer','merchant'].includes(role))throw new HttpError(400,'Invalid user fields');
 const hash=await bcrypt.hash(password,12);
 try{const [result]=await authDb().execute<ResultSetHeader>('INSERT INTO app_users(email,password_hash,role,is_active) VALUES(?,?,?,1)',[email,hash,role]);json(res,{id:result.insertId,email,role},201);}
 catch(e){if((e as {code?:string}).code==='ER_DUP_ENTRY')throw new HttpError(409,'Email already registered');throw e;}
});
adminRouter.patch('/admin/users/:id',requireAuthWrites,async(req,res)=>{
 const id=integer(req.params.id,'id');
 const active=req.body?.isActive;
 if(typeof active!=='boolean')throw new HttpError(400,'isActive must be boolean');
 const [result]=await authDb().execute<ResultSetHeader>('UPDATE app_users SET is_active=? WHERE id=?',[active?1:0,id]);
 if(!result.affectedRows)throw new HttpError(404,'User not found');json(res,{ok:true});
});
adminRouter.post('/admin/merchant-assignments',requireAuthWrites,async(req,res)=>{
 const userId=integer(req.body?.userId,'userId'),storeId=integer(req.body?.storeId,'storeId');
 const store=await prisma.stores.findUnique({where:{id:storeId},select:{tenant_id:true}});
 if(!store)throw new HttpError(404,'Store not found');
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT id FROM app_users WHERE id=? AND role=\'merchant\' AND is_active=1',[userId]);
 if(!rows.length)throw new HttpError(400,'Merchant account not found');
 await authDb().execute('INSERT INTO merchant_assignments(user_id,store_id,tenant_id) VALUES(?,?,?) ON DUPLICATE KEY UPDATE tenant_id=?',[userId,storeId,store.tenant_id,store.tenant_id]);
 json(res,{ok:true,userId,storeId,tenantId:store.tenant_id},201);
});
adminRouter.delete('/admin/merchant-assignments/:userId/:storeId',requireAuthWrites,async(req,res)=>{
 const userId=integer(req.params.userId,'userId'),storeId=integer(req.params.storeId,'storeId');
 await authDb().execute('DELETE FROM merchant_assignments WHERE user_id=? AND store_id=?',[userId,storeId]);json(res,{ok:true});
});
adminRouter.get('/admin/events',async(req,res)=>{
 const {page,limit,skip}=pageArgs(req);
 const data=await prisma.events.findMany({orderBy:{id:'desc'},take:limit,skip,select:{id:true,store_id:true,tenant_id:true,event_type:true,product_id:true,order_id:true,occurred_at:true}});
 json(res,{data,page,limit});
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
