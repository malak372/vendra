// =========================================================
// Vendra API client
// All requests to the Express backend (vendraBack) go through here.
// In development Vite proxies /api -> http://localhost:4000 (see vite.config.js).
// For a deployed backend set VITE_API_URL, e.g. VITE_API_URL=https://api.example.com/api
// =========================================================

export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

const TOKEN_KEY = "vendraToken";
const USER_KEY = "vendraUser";
const GUEST_CART_KEY = "vendraCartId";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------- session storage helpers ----------

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || null;
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({
      ...user,
      name: user.name || String(user.email || "").split("@")[0],
      loggedIn: true
    })
  );
  window.dispatchEvent(new Event("vendra-user-updated"));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event("vendra-user-updated"));
}

export function getGuestCartId() {
  return localStorage.getItem(GUEST_CART_KEY) || null;
}

export function setGuestCartId(id) {
  if (id) localStorage.setItem(GUEST_CART_KEY, id);
  else localStorage.removeItem(GUEST_CART_KEY);
}

// ---------- core request ----------

export async function request(path, { method = "GET", body, query, auth = true, cartId, signal, headers: extraHeaders } = {}) {
  let url = `${API_BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") params.append(key, String(value));
    });
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cartId) headers["x-cart-id"] = cartId;
  if (extraHeaders) Object.assign(headers, extraHeaders);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "Cannot reach the server. Make sure the backend is running.");
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    // Expired / revoked session: forget it so the UI shows "Sign in" again.
    if (response.status === 401 && token && !signal?.aborted && getToken() === token) clearSession();
    throw new ApiError(response.status, friendlyError(response.status, data?.error));
  }
  return data;
}

function friendlyError(status, message) {
  const msg = message || "Something went wrong";
  if (/writes are disabled|ENABLE_.*WRITES|confirm/i.test(msg)) {
    return "This action is disabled on the server right now (database writes are turned off).";
  }
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status >= 500 && status !== 503) return "Server error. Please try again later.";
  return msg;
}
