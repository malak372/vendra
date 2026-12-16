const sort = {
  name: "sort", label: "Sort by ID",
  options: [["", "Page default"], ["id_desc", "Highest ID first"], ["id_asc", "Lowest ID first"]],
};
const active = {
  name: "is_active", label: "Account status",
  options: [["", "Any status"], ["true", "Active"], ["false", "Inactive"]],
};
const prefix = (name, label, maxLength) => ({ name, label, type: "search", maxLength });
const id = (name, label, maxLength = 20) => ({ name, label, inputMode: "numeric", pattern: "[1-9][0-9]*", maxLength });
const scope = [id("store_id", "Store ID", 10), id("tenant_id", "Tenant ID", 10)];
const currency = { name: "currency", label: "Currency code", pattern: "[A-Za-z]{3}", maxLength: 3, placeholder: "USD" };
const dates = [
  { name: "from", label: "From date (UTC)", type: "date", min: "1000-01-01", max: "9999-12-31" },
  { name: "to", label: "Through date (UTC)", type: "date", min: "1000-01-01", max: "9999-12-31" },
];
const money = (name, label, digits) => ({
  name, label, inputMode: "decimal", pattern: `[0-9]{1,${digits}}(\\.[0-9]{1,2})?`, maxLength: digits + 3, placeholder: "0.00",
});
const stockQuantity = (name, label) => ({ name, label, inputMode: "numeric", pattern: "-?[0-9]{1,10}", maxLength: 11 });
export const orderStatuses = {
  pending: ["Pending", "orange", "clock"],
  paid: ["Paid", "emerald", "credit-card"],
  fulfilled: ["Fulfilled", "violet", "box-seam"],
  shipped: ["Shipped", "blue", "truck"],
  delivered: ["Delivered", "emerald", "check-circle"],
  cancelled: ["Cancelled", "red", "x-circle"],
  refunded: ["Refunded", "violet", "arrow-counterclockwise"],
};
export const eventTypes = {
  page_view: { label: "Page view", icon: "window", tone: "blue" },
  product_view: { label: "Product view", icon: "eye", tone: "violet" },
  search: { label: "Search", icon: "search", tone: "blue" },
  add_to_cart: { label: "Added to cart", icon: "cart-plus", tone: "emerald" },
  remove_from_cart: { label: "Removed from cart", icon: "cart-dash", tone: "orange" },
  checkout_started: { label: "Checkout started", icon: "credit-card", tone: "violet" },
  order_placed: { label: "Order placed", icon: "bag-check", tone: "emerald" },
};

export const merchantFilters = [id("id", "Merchant ID"), prefix("q", "Email starts with", 190), active,
  id("store_id", "Assigned store ID", 10), id("tenant_id", "Assigned tenant ID", 10), sort];

export const storeFilters = [id("id", "Store ID", 10), prefix("name", "Store name starts with", 120),
  prefix("slug", "Slug starts with", 120), id("tenant_id", "Tenant ID", 10), currency, sort];

export const userFilters = [id("id", "User ID"), prefix("q", "Email starts with", 190), {
  name: "role", label: "Role", options: [["", "Any role"], ["admin", "Administrator"], ["merchant", "Merchant"], ["customer", "Customer"]],
}, active, ...dates, sort];

export const orderFilters = [id("id", "Order ID"), { name: "order_number", label: "Exact order number", maxLength: 24 }, ...scope, {
  name: "status", label: "Order status",
  options: [["", "Any status"], ...Object.entries(orderStatuses).map(([value, [label]]) => [value, label])],
}, currency, ...dates, money("min_total", "Minimum total", 10), money("max_total", "Maximum total", 10), sort];

export const productFilters = [id("id", "Product ID"), prefix("q", "Title or SKU starts with", 100),
  prefix("sku", "SKU starts with", 40), prefix("title", "Title starts with", 200),
  { name: "category", label: "Exact category", maxLength: 60 }, ...scope,
  money("min_price", "Minimum price", 8), money("max_price", "Maximum price", 8),
  stockQuantity("min_stock", "Minimum stock"), stockQuantity("max_stock", "Maximum stock"), {
    name: "stock", label: "Inventory availability", options: [["", "Any stock"], ["in_stock", "In stock"], ["out_of_stock", "Out of stock"]],
  }, { ...active, label: "Product status" }, sort];

export const activityFilters = [id("id", "Event ID"), {
  name: "event_type", label: "Event type",
  options: [["", "Any event"], ...Object.entries(eventTypes).map(([value, { label }]) => [value, label])],
}, ...scope, id("product_id", "Product ID"), id("order_id", "Order ID"), ...dates, sort];
