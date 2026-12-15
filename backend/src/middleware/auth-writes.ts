import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http';
import { authWritesAllowed } from '../lib/auth-config';

/** Allows edits ONLY to our app-owned tables (auth, reviews and wishlist) once explicitly approved. */
export function authWriteGate(allowed = authWritesAllowed): RequestHandler {
  return (_req, _res, next) => {
    if (!allowed()) {
      return next(new HttpError(503,
        'Auth table writes are disabled. Obtain approval, then set ENABLE_AUTH_WRITES=true and AUTH_CONFIRM_DB to the database name.'));
    }
    next();
  };
}

export const requireAuthWrites = authWriteGate();
