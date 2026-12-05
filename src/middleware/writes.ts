import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http';
/** Never permit writes to the course's shared `shopdb`; opt in on a development CLONE only. */
export const requireDevWrites: RequestHandler = (_req,_res,next) => {
 try {
  const url=process.env.DATABASE_URL;
  const db=url ? decodeURIComponent(new URL(url).pathname.slice(1)) : '';
  if (process.env.ENABLE_WRITES !== 'true' || !db || db.toLowerCase()==='shopdb' || !/_dev($|_)/i.test(db) || process.env.WRITE_CONFIRM_DB!==db) {
   throw new HttpError(503, 'Course database writes are disabled. Use an isolated *_dev clone and explicitly enable writes');
  }
  next();
 } catch(err){ next(err); }
};
