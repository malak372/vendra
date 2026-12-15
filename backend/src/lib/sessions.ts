import { randomBytes, createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { redis } from './redis';
import { HttpError } from './http';
import type { RowDataPacket } from 'mysql2';
import { authDb } from './auth-db';
export type Role = 'customer'|'merchant'|'admin';
export interface Identity { id:string; email:string; role:Role; }
type StoredSession = { identity: Identity; generation: string };
const lifetime=60*60*12;
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
function generationKey(id:string) {
 const url = new URL(process.env.DATABASE_URL!);
 const database = digest(`${url.hostname}:${url.port || '3306'}/${decodeURIComponent(url.pathname.slice(1))}`);
 return `vendra:session-generation:${database}:${id}`;
}
const newGeneration = () => randomBytes(32).toString('hex');

export async function rotateSessionGeneration(id:string) {
 try {
  await (await redis()).set(generationKey(id), newGeneration());
 } catch {
  throw new HttpError(503, 'Account status could not be changed because the session service is unavailable');
 }
}

export function sessionIdentity(session: Partial<StoredSession> | null, generation: string | null): Identity | null {
 if (!generation || !session?.identity || session.generation !== generation) return null;
 return session.identity;
}

export async function startSession(identity:Identity, passwordHash:string):Promise<string> {
 const client=await redis();
 const key=generationKey(identity.id);
 let generation=await client.get(key);
 if (!generation) {
  await client.set(key,newGeneration(),{NX:true});
  generation=await client.get(key);
 }
 if (!generation) throw new HttpError(503,'Session service unavailable');
 // Snapshot the generation before the final database check. A concurrent
 // account change can invalidate this token even before it is returned.
 const [rows]=await authDb().execute<RowDataPacket[]>(
  'SELECT id FROM app_users WHERE id=CAST(? AS UNSIGNED) AND role=? AND is_active=1 AND BINARY password_hash=?',
  [identity.id,identity.role,passwordHash],
 );
 if (!rows.length) throw new HttpError(401,'Invalid credentials');
 const token=randomBytes(32).toString('hex');
 await client.set(`vendra:session:${digest(token)}`,JSON.stringify({identity,generation} satisfies StoredSession),{EX:lifetime});
 return token;
}
export async function lookupSession(token:string):Promise<Identity|null> {
 if (!/^[a-f0-9]{64}$/.test(token)) return null;
 const client=await redis();
 const r=await client.get(`vendra:session:${digest(token)}`);
 if (!r) return null;
 const session=JSON.parse(r) as Partial<StoredSession> | null;
 const principal=session?.identity;
 if (!principal || typeof principal.id!=='string') return null;
 const [rows]=await authDb().execute<RowDataPacket[]>('SELECT role,is_active FROM app_users WHERE id=CAST(? AS UNSIGNED)',[principal.id]);
 if (!rows.length || rows[0].is_active!==1 || rows[0].role!==principal.role) return null;
 return sessionIdentity(session,await client.get(generationKey(principal.id)));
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
