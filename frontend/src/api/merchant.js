// =========================================================
// Merchant (store owner) API — /api/merchant/*
// Every call is scoped by the backend to the merchant's own store + tenant.
// A merchant who owns several stores picks one; it is sent as x-store-id.
// =========================================================

import { request } from "./client";

const STORE_KEY = "vendraMerchantStore";

export function getSelectedStore() {
  try {
    return localStorage.getItem(STORE_KEY) || "";
  } catch {
    return "";
  }
}

export function setSelectedStore(id) {
  try {
    if (id) localStorage.setItem(STORE_KEY, String(id));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* storage blocked — falls back to the only store */
  }
  window.dispatchEvent(new Event("vendra-merchant-store"));
}

function m(path, options = {}) {
  const store = getSelectedStore();
  return request(`/merchant${path}`, {
    ...options,
    headers: store ? { "x-store-id": store } : undefined
  });
}

export const listMyStores = (signal) => request("/merchant/stores", { signal });
export const getMyStore = (signal) => m("/me", { signal });
export const getDashboard = ({ fresh = false, signal } = {}) => m("/dashboard", { query: fresh ? { fresh: 1 } : undefined, signal });

export const listMyProducts = (query, signal) => m("/products", { query, signal });
export const getMyProduct = (id) => m(`/products/${encodeURIComponent(id)}`);
export const createProduct = (body) => m("/products", { method: "POST", body });
export const updateProduct = (id, body) => m(`/products/${encodeURIComponent(id)}`, { method: "PATCH", body });
export const adjustStock = (id, delta) => m(`/products/${encodeURIComponent(id)}/stock`, { method: "POST", body: { delta } });
export const setStock = (id, value) => m(`/products/${encodeURIComponent(id)}/stock`, { method: "POST", body: { set: value } });

export const listMyOrders = (query, signal) => m("/orders", { query, signal });
export const getMyOrder = (id) => m(`/orders/${encodeURIComponent(id)}`);
export const setOrderStatus = (id, status) => m(`/orders/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } });

export const updateMyStore = (body) => m("/store", { method: "PATCH", body });

// ---------- formatting helpers ----------
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const moneyShort = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const count = new Intl.NumberFormat("en-US");

export const fmtMoney = (v) => money.format(Number(v || 0));
export const fmtMoneyShort = (v) => moneyShort.format(Number(v || 0));
export const fmtCount = (v) => count.format(Number(v || 0));
export const fmtDate = (v) =>
  v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export const STATUS_TONE = {
  pending: "orange",
  paid: "blue",
  fulfilled: "violet",
  shipped: "blue",
  delivered: "emerald",
  cancelled: "red",
  refunded: "red"
};

export const STATUS_LABEL = {
  pending: "Pending",
  paid: "Paid",
  fulfilled: "Fulfilled",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded"
};

export function stockTone(qty) {
  if (qty === 0) return "red";
  if (qty <= 5) return "orange";
  return "emerald";
}
