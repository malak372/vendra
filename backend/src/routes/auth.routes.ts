import { Router } from 'express';
import { requireAuthWrites } from '../middleware/auth-writes';
import bcrypt from 'bcryptjs';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { authDb } from '../lib/auth-db';
import { authRateLimit } from '../middleware/rate-limit';
import { HttpError, json, requiredString } from '../lib/http';
import { bearer, optionalIdentity, requireIdentity, revokeSession, startSession, type Role } from '../lib/sessions';
export const authRouter=Router();
const emailOf=(v:unknown)=>{const s=requiredString(v,'email',190).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400,'Invalid email');return s;};
const passwordOf=(v:unknown)=>{const s=requiredString(v,'password',128);if(s.length<10)throw new HttpError(400,'Password needs at least 10 characters');return s;};

// Customer accounts are stored in app_users on the same database as the marketplace.
authRouter.post('/auth/register',authRateLimit,requireAuthWrites,async(req,res)=>{
 const email=emailOf(req.body?.email), password=passwordOf(req.body?.password);
 const hash=await bcrypt.hash(password,12);
 try {
  const [result]=await authDb().execute<ResultSetHeader>('INSERT INTO app_users(email,password_hash,role,is_active) VALUES(?,?,?,1)',[email,hash,'customer']);
  const identity={id:result.insertId,email,role:'customer' as Role};
  const token=await startSession(identity);
  json(res,{token,user:identity,expiresInSeconds:43200},201);
 }catch(e){if((e as {code?:string}).code==='ER_DUP_ENTRY')throw new HttpError(409,'Email already registered');throw e;}
});
authRouter.post('/auth/login',authRateLimit,async(req,res)=>{
 const email=emailOf(req.body?.email);
 const password=requiredString(req.body?.password,'password',128);
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT id,email,password_hash,role,is_active FROM app_users WHERE email=? LIMIT 1',[email]);
 if(!rows.length || rows[0].is_active!==1 || !await bcrypt.compare(password,rows[0].password_hash)) throw new HttpError(401,'Invalid credentials');
 const user={id:Number(rows[0].id),email:String(rows[0].email),role:rows[0].role as Role};
 const token=await startSession(user);
 json(res,{token,user,expiresInSeconds:43200});
});
authRouter.get('/auth/me',requireIdentity,(req,res)=>json(res,{user:res.locals.identity}));
authRouter.post('/auth/logout',requireIdentity,async(req,res)=>{const t=bearer(req);if(t)await revokeSession(t);res.json({ok:true});});
// No email verification is implemented yet: these are DEVELOPMENT accounts, not production identity assurance.
