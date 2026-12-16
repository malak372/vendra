import type { Request } from 'express';
import { events_event_type, orders_status } from '../../generated/prisma/enums';
import { bigId, cents, HttpError, integer, optionalString, pageArgs } from './http';

type Validator = (input: unknown, name: string) => unknown;
const text = (max: number) => (input: unknown, name: string) => optionalString(input, name, max) || undefined;
const enumValue = <T extends string>(values: readonly T[]) => (input: unknown, name: string): T => {
  const value = values.find((entry) => entry === input);
  if (value === undefined) throw new HttpError(400, `Invalid ${name}`);
  return value;
};
const unsignedInt = (input: unknown, name: string) => integer(input, name, 1, 4_294_967_295);
const unsignedBigInt = (input: unknown, name: string) => bigId(input, name).toString();
const active = (input: unknown, name: string) => enumValue(['true', 'false'])(input, name) === 'true';
const currency = (input: unknown, name: string) => {
  if (typeof input !== 'string' || !/^[a-z]{3}$/i.test(input)) throw new HttpError(400, `Invalid ${name}`);
  return input.toUpperCase();
};
const date = (input: unknown, name: string) => {
  if (typeof input !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(input)) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  const day = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== input) throw new HttpError(400, `Invalid ${name}`);
  return input;
};
const money = (digits: number) => (input: unknown, name: string) => {
  if (typeof input !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(input) || input.split('.')[0].length > digits) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  return input;
};
const stockQuantity = (input: unknown, name: string) => {
  if (typeof input !== 'string' || !/^-?\d{1,10}$/.test(input)) throw new HttpError(400, `Invalid ${name}`);
  const value = Number(input);
  if (value < -2_147_483_648 || value > 2_147_483_647) throw new HttpError(400, `Invalid ${name}`);
  return value;
};

const sort = enumValue(['id_asc', 'id_desc'] as const);
const scope = { store_id: unsignedInt, tenant_id: unsignedInt };
const dates = { from: date, to: date };
const schemas = {
  merchants: { id: unsignedBigInt, q: text(190), is_active: active, ...scope, sort },
  stores: { id: unsignedInt, name: text(120), slug: text(120), tenant_id: unsignedInt, currency, sort },
  users: { id: unsignedBigInt, q: text(190), role: enumValue(['admin', 'merchant', 'customer'] as const), is_active: active, ...dates, sort },
  orders: { id: unsignedBigInt, order_number: text(24), ...scope, status: enumValue(Object.values(orders_status)), currency,
    ...dates, min_total: money(10), max_total: money(10), sort },
  products: { id: unsignedBigInt, q: text(100), sku: text(40), title: text(200), category: text(60), ...scope,
    min_price: money(8), max_price: money(8), min_stock: stockQuantity, max_stock: stockQuantity,
    stock: enumValue(['in_stock', 'out_of_stock'] as const), is_active: active, sort },
  events: { id: unsignedBigInt, event_type: enumValue(Object.values(events_event_type)), ...scope,
    product_id: unsignedBigInt, order_id: unsignedBigInt, ...dates, sort },
} satisfies Record<string, Record<string, Validator>>;

type ListName = keyof typeof schemas;
export type AdminFilters<K extends ListName> = {
  [P in keyof typeof schemas[K]]?: typeof schemas[K][P] extends Validator ? ReturnType<typeof schemas[K][P]> : never;
};

export function checkQuery(req: Request, allowed: string[]) {
  if (Object.keys(req.query).some((key) => !allowed.includes(key))) {
    throw new HttpError(400, 'Unsupported query parameter');
  }
}

function checkRange<T extends number | string | bigint>(min: T | undefined, max: T | undefined, message: string) {
  if (min !== undefined && max !== undefined && min > max) throw new HttpError(400, message);
}

export function readAdminFilters<K extends ListName>(req: Request, name: K) {
  const schema: Record<string, Validator> = schemas[name];
  checkQuery(req, ['page', 'limit', ...Object.keys(schema)]);
  const page = pageArgs(req);
  const query = req.query;
  const parsed = Object.entries(schema)
    .filter(([key]) => query[key] !== undefined)
    .map(([key, validate]) => [key, validate(query[key], key)])
    .filter(([, value]) => value !== undefined);
  const filters = Object.fromEntries(parsed) as AdminFilters<K>;
  const range = filters as AdminFilters<'orders'> & AdminFilters<'products'>;
  checkRange(range.from, range.to, 'From date must be on or before To date');
  checkRange(range.min_stock, range.max_stock, 'Minimum stock must be at most maximum stock');
  if (range.min_total !== undefined || range.max_total !== undefined) {
    if (!range.id && !range.store_id) throw new HttpError(400, 'Enter a store ID or order ID to filter by total');
    checkRange(range.min_total && cents(range.min_total), range.max_total && cents(range.max_total), 'Minimum total must be at most maximum total');
  }
  checkRange(range.min_price && cents(range.min_price), range.max_price && cents(range.max_price), 'Minimum price must be at most maximum price');
  return { page, filters };
}
