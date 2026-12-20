import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http';

export const requireDevWrites: RequestHandler = (
  _req,
  _res,
  next
) => {
  try {
    const url = process.env.DATABASE_URL;

    const db = url
      ? decodeURIComponent(new URL(url).pathname.slice(1))
      : '';

    const isDevDatabase = /_dev($|_)/i.test(db);

    const isApprovedFullDatabase =
      db === 'shopdb_full' &&
      process.env.ENABLE_FULL_DATASET_WRITES === 'true';

    if (
      process.env.ENABLE_WRITES !== 'true' ||
      !db ||
      db.toLowerCase() === 'shopdb' ||
      (!isDevDatabase && !isApprovedFullDatabase) ||
      process.env.WRITE_CONFIRM_DB !== db
    ) {
      throw new HttpError(
        503,
        'Database writes are disabled'
      );
    }

    next();
  } catch (err) {
    next(err);
  }
};