import { randomBytes, createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { redis } from './redis';
import { HttpError } from './http';
import type { RowDataPacket } from 'mysql2';
import { authDb } from './auth-db';
export type Role = 'customer'|'merchant'|'admin';
export interface Identity { id:number; email:string; role:Role; }
const lifetime=60*60*12;
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
export async function startSession(identity:Identity):Promise<string> {
 const token=randomBytes(32).toString('hex');
 await (await redis()).set(`vendra:session:${digest(token)}`,JSON.stringify(identity),{EX:lifetime});
 return token;
}
export async function lookupSession(token:string):Promise<Identity|null> {
 if (!/^[a-f0-9]{64}$/.test(token)) return null;
 const r=await (await redis()).get(`vendra:session:${digest(token)}`);
 if (!r) return null;
 const principal=JSON.parse(r) as Identity;
 const [rows]=await authDb().query<RowDataPacket[]>('SELECT role,is_active FROM app_users WHERE id=?',[principal.id]);
 if (!rows.length || rows[0].is_active!==1 || rows[0].role!==principal.role) return null;
 return principal;
}
export async function revokeSession(token:string) { await (await redis()).del(`vendra:session:${digest(token)}`); }
export function bearer(req: {headers:Record<string,unknown>}):string|null {
 const v=req.headers.authorization;
 if(typeof v!=='string'||!v.startsWith('Bearer ')) return null;
 return v.slice(7).trim();
}
export async function optionalIdentity(req:{headers:Record<string,unknown>}):Promise<Identity|null>{const t=bearer(req);return t?lookupSession(t):null;}
export const requireIdentity:RequestHandler=async(req,res,next)=>{
 try {const p=await optionalIdentity(req);if(!p) throw new HttpError(401,'Valid Bearer session required');res.locals.identity=p;next();}catch(err){next(err);}
};
export function requireRole(...roles:Role[]):RequestHandler {return(_req,res,next)=>{
  try{const p=res.locals.identity as Identity|undefined;if(!p || !roles.includes(p.role)) throw new HttpError(403,'Forbidden');next();}catch(err){next(err);}
 };}
