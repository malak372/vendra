// =========================================================
// Vendra endpoints — one function per backend route.
// Pages import from here; they never call fetch() directly.
// =========================================================

import { productArt, storeArt } from "./productArt";
import {
  ApiError,
  clearSession,
  getGuestCartId,
  getToken,
  getUser,
  request,
  saveSession,
  setGuestCartId
} from "./client";

// ---------------------------------------------------------
// Mapping backend rows -> the shape the UI components use
// ---------------------------------------------------------

// ---------------------------------------------------------
// Drawn product picture (used when a product has no image_url in the database).
// Chosen from the product title, then its description, then its category — never a wrong photo.
// See ./productArt.js
// ---------------------------------------------------------

export { productArt, storeArt };

// Kept for older callers
export function placeholderImage(category, label) {
  return productArt({ title: label, category });
}

export function fallbackImage(seed, category, label) {
  return productArt({ id: seed, title: label, category });
}

export function toUiProduct(p) {
  if (!p) return null;
  const price = Number(p.price ?? 0);
  const oldPrice = p.old_price != null ? Number(p.old_price) : null;
  const onSale = oldPrice != null && oldPrice > price;
  const stockQty = p.stock_qty != null ? Number(p.stock_qty) : null;
  return {
    id: String(p.id),
    name: p.title,
    title: p.title,
    description: p.description || "",
    category: p.category || "",
    store: p.store?.name ?? p.store_name ?? p.stores?.name ?? "",
    storeSlug: p.store?.slug ?? p.store_slug ?? p.stores?.slug ?? "",
    storeId: p.store?.id ?? p.store_id ?? null,
    currency: p.store?.currency ?? p.currency ?? "USD",
    price,
    oldPrice: onSale ? oldPrice : null,
    sale: onSale,
    tag: onSale ? `-${Math.round((1 - price / oldPrice) * 100)}%` : null,
    discount: onSale ? `-${Math.round((1 - price / oldPrice) * 100)}%` : null,
    rating: p.rating != null ? Number(p.rating) : 0,
    reviews: Number(p.review_count ?? 0),
    stockQty,
    stock: stockQty == null ? "In stock" : stockQty > 0 ? `In stock (${stockQty})` : "Out of stock",
    soldCount: p.sold_count != null ? Number(p.sold_count) : null,
    image: p.image_url || productArt({ id: p.id, title: p.title, description: p.description, category: p.category }),
    desc: p.description || `${p.category || "Product"} from ${p.store?.name ?? p.store_name ?? "a Vendra store"}`,
    badge: onSale ? `-${Math.round((1 - price / oldPrice) * 100)}%` : null
  };
}

// Backend order status -> label the UI already understands
const STATUS_LABELS = {
  pending: "Processing",
  paid: "Processing",
  fulfilled: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Cancelled"
};

export function toUiOrder(o, details) {
  const items = (details?.order_items || []).map(it => ({
    productId: it.products?.id != null ? String(it.products.id) : null,
    name: it.products?.title || "Product",
    sku: it.products?.sku,
    price: Number(it.unit_price),
    quantity: Number(it.quantity),
    image: productArt({ id: it.products?.id, title: it.products?.title }),
    qty: Number(it.quantity),
    store: ""
  }));
  const source = details || o;
  return {
    id: source.order_number,
    dbId: String(source.id),
    date: source.created_at,
    status: STATUS_LABELS[source.status] || "Processing",
    rawStatus: source.status,
    total: Number(source.total),
    subtotal: Number(source.subtotal ?? source.total),
    currency: source.currency,
    payment: "cash",
    items,
    customer: {
      city: source.shipping_city || "",
      country: source.shipping_country || ""
    }
  };
}

// ---------------------------------------------------------
// Health / stats
// ---------------------------------------------------------

export const getHealth = () => request("/health", { auth: false });
export const getStats = () => request("/stats", { auth: false });

// ---------------------------------------------------------
// Catalog
// ---------------------------------------------------------

// GET /api/catalog/products?q&category&store&max_price&min_rating&sort&page&limit
export async function listProducts(params = {}, signal) {
  const res = await request("/catalog/products", { query: params, auth: false, signal });
  return { ...res, data: res.data.map(toUiProduct) };
}

export async function getProduct(id) {
  const res = await request(`/catalog/products/${encodeURIComponent(id)}`, { auth: false });
  return toUiProduct(res.data);
}

export async function listCategories() {
  const res = await request("/catalog/categories", { auth: false });
  return res.data; // [{category, product_count}]
}

export async function listTrending(limit = 8) {
  const res = await request("/catalog/trending", { query: { limit }, auth: false });
  return res.data.map(toUiProduct);
}

// ---------------------------------------------------------
// Stores
// ---------------------------------------------------------

export async function listFeaturedStores(limit = 4) {
  const res = await request("/stores/featured", { query: { limit }, auth: false });
  return res.data;
}

export const listStores = (params = {}) => request("/stores", { query: params, auth: false });
export const getPriceRange = () => request("/catalog/price-range", { auth: false });
export const getStore = slug => request(`/stores/${encodeURIComponent(slug)}`, { auth: false });

// ---------------------------------------------------------
// Reviews
// ---------------------------------------------------------

export const getReviews = (productId, params = {}) =>
  request(`/products/${encodeURIComponent(productId)}/reviews`, { query: params, auth: false });

export const postReview = (productId, rating, comment) =>
  request(`/products/${encodeURIComponent(productId)}/reviews`, {
    method: "POST",
    body: { rating, comment }
  });

// ---------------------------------------------------------
// Auth
// ---------------------------------------------------------

export async function login(email, password) {
  const res = await request("/auth/login", { method: "POST", body: { email, password }, auth: false });
  saveSession(res.token, res.user);
  await mergeGuestCartIntoUser();
  return res.user;
}

export async function register(email, password, extra = {}) {
  const res = await request("/auth/register", { method: "POST", body: { email, password }, auth: false });
  saveSession(res.token, { ...res.user, ...extra });
  await mergeGuestCartIntoUser();
  return res.user;
}

export async function logout() {
  try {
    if (getToken()) await request("/auth/logout", { method: "POST" });
  } catch {
    /* session may already be gone */
  }
  clearSession();
  clearCartCache();
}

export const me = (signal) => request("/auth/me", { signal });

export function isCustomer() {
  const u = getUser();
  return Boolean(getToken() && u && u.role === "customer");
}

// ---------------------------------------------------------
// Wishlist (customer only)
// ---------------------------------------------------------

export async function getWishlist() {
  const res = await request("/wishlist", { query: { limit: 100 } });
  return res.data.map(e => ({ productId: e.product_id, product: e.product ? toUiProduct(e.product) : null }));
}

export const addToWishlist = productId =>
  request("/wishlist", { method: "POST", body: { product_id: String(productId) } });

export const removeFromWishlist = productId =>
  request(`/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE" });

// ---------------------------------------------------------
// Cart (Redis on the server).
// Guests use x-cart-id from POST /api/cart/guest, customers use their token.
// A small local cache ("vendraCart") keeps image/store info + the navbar badge.
// ---------------------------------------------------------

const CART_CACHE_KEY = "vendraCart";

function readCartCache() {
  try {
    const v = JSON.parse(localStorage.getItem(CART_CACHE_KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeCartCache(items) {
  localStorage.setItem(CART_CACHE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("vendra-cart-updated"));
}

export function clearCartCache() {
  writeCartCache([]);
}

let pendingCartId = null;

async function ensureCartId() {
  const existing = getGuestCartId();
  if (existing) return existing;
  // Share one request when several components ask at the same time
  if (!pendingCartId) {
    pendingCartId = request("/cart/guest", { method: "POST", auth: false })
      .then(res => {
        setGuestCartId(res.cartId);
        return res.cartId;
      })
      .finally(() => {
        pendingCartId = null;
      });
  }
  return pendingCartId;
}

// Run a cart request with the right identity; recreate the guest cart if it expired.
async function cartRequest(path, options = {}) {
  if (getToken()) {
    const user = getUser();
    if (user && user.role !== "customer") {
      throw new ApiError(403, "Only shopper accounts can use the cart. Sign in with a customer account.");
    }
    return request(path, options);
  }
  const cartId = await ensureCartId();
  try {
    return await request(path, { ...options, auth: false, cartId });
  } catch (err) {
    if (err.status === 401) {
      setGuestCartId(null);
      const fresh = await ensureCartId();
      return request(path, { ...options, auth: false, cartId: fresh });
    }
    throw err;
  }
}

// Merge server cart with cached display info (image, store name).
function mergeWithCache(serverItems, extra = {}) {
  const cache = readCartCache();
  const items = serverItems.map(it => {
    const cached = cache.find(c => String(c.productId) === String(it.productId)) || {};
    const fromExtra = String(extra.productId) === String(it.productId) ? extra : {};
    const p = it.product || {};
    return {
      productId: String(it.productId),
      name: p.title || fromExtra.name || cached.name || "Product",
      price: p.price != null ? Number(p.price) : Number(fromExtra.price ?? cached.price ?? 0),
      quantity: Number(it.quantity),
      stockQty: p.stock_qty != null ? Number(p.stock_qty) : cached.stockQty,
      available: it.product ? p.is_active !== false : true,
      image: fromExtra.image || cached.image || productArt({ id: it.productId, title: p.title || cached.name }),
      store: fromExtra.store || cached.store || "",
      color: fromExtra.color || cached.color,
      option: fromExtra.color || cached.color || "",
      qty: Number(it.quantity)
    };
  });
  writeCartCache(items);
  return items;
}

export async function getCart() {
  const res = await cartRequest("/cart");
  return mergeWithCache(res.items);
}

export async function addToCart(product, quantity = 1, color) {
  const res = await cartRequest("/cart/items", {
    method: "POST",
    body: { product_id: String(product.id), quantity }
  });
  return mergeWithCache(res.cart.items, {
    productId: String(product.id),
    name: product.name,
    price: product.price,
    image: product.image,
    store: product.store,
    color
  });
}

export async function updateCartItem(productId, quantity) {
  const res = await cartRequest(`/cart/items/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    body: { quantity }
  });
  return mergeWithCache(res.cart.items);
}

export async function removeCartItem(productId) {
  const res = await cartRequest(`/cart/items/${encodeURIComponent(productId)}`, { method: "DELETE" });
  return mergeWithCache(res.cart.items);
}

export async function clearCart() {
  await cartRequest("/cart", { method: "DELETE" });
  writeCartCache([]);
  return [];
}

// After login, move what the guest put in the cart into the customer's cart.
async function mergeGuestCartIntoUser() {
  const guestId = getGuestCartId();
  const user = getUser();
  if (!guestId || !user || user.role !== "customer") return;
  try {
    const guest = await request("/cart", { auth: false, cartId: guestId });
    for (const item of guest.items || []) {
      try {
        await request("/cart/items", {
          method: "POST",
          body: { product_id: String(item.productId), quantity: item.quantity }
        });
      } catch {
        /* skip items that conflict (other store / stock) */
      }
    }
    await request("/cart", { method: "DELETE", auth: false, cartId: guestId });
  } catch {
    /* guest cart expired — nothing to merge */
  }
  setGuestCartId(null);
  try {
    await getCart();
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------
// Checkout & orders (customer only)
// ---------------------------------------------------------

export const checkout = ({ firstName, lastName, countryCode, city }) =>
  request("/customer/checkout", {
    method: "POST",
    body: { firstName, lastName, countryCode, city }
  });

export async function listOrders({ withItems = true } = {}) {
  const res = await request("/customer/orders", { query: { limit: 50 } });
  if (!withItems) return res.data.map(o => toUiOrder(o));
  const detailed = await Promise.all(
    res.data.map(async o => {
      try {
        const d = await request(`/customer/orders/${o.id}`);
        return toUiOrder(o, d.data);
      } catch {
        return toUiOrder(o);
      }
    })
  );
  return detailed;
}

export async function getOrder(id) {
  const res = await request(`/customer/orders/${encodeURIComponent(id)}`);
  return toUiOrder(res.data, res.data);
}
