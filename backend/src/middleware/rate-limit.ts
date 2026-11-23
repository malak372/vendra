import {createHash} from 'node:crypto';
import type {RequestHandler} from 'express';
import {redis} from '../lib/redis';
import {HttpError} from '../lib/http';
/** Simple shared Redis rate cap on authentication. No reliance on untrusted X-Forwarded-For. */
export const authRateLimit:RequestHandler=async(req,_res,next)=>{
 try {
  const id=createHash('sha256').update(req.ip||req.socket.remoteAddress||'unknown').digest('hex');
  const key=`vendra:auth:rate:${id}`;
  const client=await redis();
  const n=await client.incr(key);if(n===1)await client.expire(key,900);
  if(n>25)throw new HttpError(429,'Too many authentication attempts; retry later');
  next();
 }catch(err){next(err);}
};
