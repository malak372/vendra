import type { Request, Response } from 'express';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function requiredString(value: unknown, label: string, max=200): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new HttpError(400, `Invalid ${label}`);
  return value.trim();
}
export function optionalString(value: unknown, label: string, max=200): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, `Invalid ${label}`);
  return value.trim();
}
export function integer(value: unknown, name: string, min=1, max=1000000): number {
  if ((typeof value !== 'string' && typeof value !== 'number') || !/^\d+$/.test(String(value))) throw new HttpError(400, `Invalid ${name}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new HttpError(400, `Invalid ${name}`);
  return n;
}
export function bigId(value: unknown, label='id'): bigint {
  if (typeof value !== 'string' || !/^[1-9]\d{0,19}$/.test(value)) throw new HttpError(400, `Invalid ${label}`);
  const id = BigInt(value);
  if (id > 18446744073709551615n) throw new HttpError(400, `Invalid ${label}`);
  return id;
}
export function pageArgs(req: Request) {
  const page = integer(req.query.page ?? '1','page',1,100000);
  const limit = integer(req.query.limit ?? '20','limit',1,100);
  if ((page - 1)*limit > 10000) throw new HttpError(400,'Pagination offset limit is 10000; use pagination cursors for larger scans');
  return {page,limit,skip:(page-1)*limit};
}
export function json(res: Response, data: unknown, status=200) {
  res.status(status).json(JSON.parse(JSON.stringify(data, (_key, value) => typeof value === 'bigint' ? value.toString() : value)));
}
export function cents(decimal: string): bigint {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(decimal)) throw new HttpError(400,'Invalid money amount');
  const [whole,frac=''] = decimal.split('.');
  return BigInt(whole)*100n + BigInt(frac.padEnd(2,'0'));
}
export function price(c: bigint): string {
  return `${c / 100n}.${(c % 100n).toString().padStart(2,'0')}`;
}
export function countryCode(input: unknown): string {
  const c = requiredString(input,'country_code',2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) throw new HttpError(400,'Invalid country code');
  return c;
}
