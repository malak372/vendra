import { events_event_type } from '../../generated/prisma/enums';
import { AdminSearchTimeout, type adminReads } from './admin-reads';
import { bigId } from './http';

export const searchCategories = ['products', 'orders', 'stores', 'merchants', 'users', 'activity'] as const;
type Category = typeof searchCategories[number];
type Hit = { id: string; label: string; detail?: string };
const resultLimit = 5;

export async function searchAdmin(reads: typeof adminReads, query: string, category?: Category) {
  const page = { limit: resultLimit, skip: 0 };
  const numeric = /^\d+$/.test(query);
  const id = numeric ? bigId(query.replace(/^0+(?=\d)/, ''), 'search ID').toString() : undefined;
  if (id && !category) {
    const row = await reads.numericSearch(id);
    const hits: Record<Category, Hit[]> = {
      products: row.title === null ? [] : [{ id, label: row.title, detail: `SKU ${row.sku}` }],
      orders: row.order_number === null ? [] : [{ id, label: row.order_number, detail: `${row.status} · ${row.total} ${row.currency}` }],
      stores: row.name === null ? [] : [{ id, label: row.name, detail: row.slug ?? undefined }],
      merchants: row.email !== null && row.role === 'merchant' ? [{ id, label: row.email }] : [],
      users: row.email === null ? [] : [{ id, label: row.email, detail: row.role ?? undefined }],
      activity: row.event_type === null ? [] : [{ id, label: row.event_type.replaceAll('_', ' '), detail: `Store ${row.store_id}` }],
    };
    return searchCategories.map((key) => ({ category: key, results: hits[key], unavailable: false }));
  }
  const eventQuery = query.toLowerCase().replace(/[ -]+/g, '_');
  const eventType = Object.values(events_event_type).find((value) => value === eventQuery);
  const looksLikeOrderNumber = /^VN[A-Z0-9]{7,14}[A-F0-9]{8}$/i.test(query);
  const searches: Record<Category, () => Promise<Hit[]>> = {
    products: async () => (await reads.products(page, id ? { id } : query.length <= 100 ? { q: query } : { title: query }))
      .map((product) => ({ id: product.id, label: product.title, detail: `SKU ${product.sku}` })),
    orders: async () => {
      if (!id && (query.length > 24 || (category !== 'orders' && !looksLikeOrderNumber))) return [];
      return (await reads.orders(page, id ? { id } : { order_number: query }))
        .map((order) => ({ id: order.id, label: order.order_number, detail: `${order.status} · ${order.total} ${order.currency}` }));
    },
    stores: async () => {
      if (id ? BigInt(id) > 4_294_967_295n : query.length > 120) return [];
      return (await reads.stores(page, id ? { id: Number(id) } : {}, id ? undefined : query))
        .map((store) => ({ id: String(store.id), label: store.name, detail: store.slug }));
    },
    merchants: async () => (await reads.merchants(page, id ? { id } : { q: query }))
      .map((account) => ({ id: account.id, label: account.email })),
    users: async () => (await reads.users(page, id ? { id } : { q: query }))
      .map((account) => ({ id: account.id, label: account.email, detail: account.role })),
    activity: async () => {
      if (!id && (category !== 'activity' || !eventType)) return [];
      return (await reads.events(page, id ? { id } : { event_type: eventType }))
        .map((event) => ({ id: event.id, label: event.event_type.replaceAll('_', ' '), detail: `Store ${event.store_id}` }));
    },
  };

  return Promise.all((category ? [category] : searchCategories).map(async (key) => {
    try {
      return { category: key, results: (await searches[key]()).slice(0, resultLimit), unavailable: false };
    } catch (error) {
      if (error instanceof AdminSearchTimeout) return { category: key, results: [], unavailable: true };
      throw error;
    }
  }));
}
