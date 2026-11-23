import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireDevWrites } from '../middleware/writes';
import { bigId, countryCode, HttpError, integer, json, requiredString } from '../lib/http';
import { randomBytes } from 'node:crypto';
export const eventsRouter=Router();
const types=['page_view','product_view','search','add_to_cart','remove_from_cart','checkout_started','order_placed'] as const;
const devices=['desktop','mobile','tablet','app'] as const;
eventsRouter.post('/events',requireDevWrites,async(req,res)=>{
 const storeId=integer(req.body?.storeId,'storeId');
 const store=await prisma.stores.findUnique({where:{id:storeId},select:{tenant_id:true}});
 if(!store)throw new HttpError(404,'Store not found');
 const eventType=requiredString(req.body?.eventType,'eventType',40);
 const device=requiredString(req.body?.device,'device',20);
 if(!types.includes(eventType as any)||!devices.includes(device as any))throw new HttpError(400,'Invalid eventType or device');
 const sessionId=typeof req.body?.sessionId==='string' && /^[a-f0-9]{32}$/.test(req.body.sessionId)?req.body.sessionId:randomBytes(16).toString('hex');
 const data=await prisma.events.create({data:{tenant_id:store.tenant_id,store_id:storeId,session_id:sessionId,event_type:eventType as typeof types[number],device:device as typeof devices[number],country_code:countryCode(req.body?.countryCode),occurred_at:new Date(),product_id:req.body?.productId?bigId(String(req.body.productId)):null,properties:undefined},select:{id:true,session_id:true,event_type:true}});
 json(res,{data},201);
});
