import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { request } from "../api/client";
import AdminList from "../components/admin/AdminList";
import { amountLabel, dateLabel, displayId } from "../components/admin/adminListData";

const statuses = ["pending", "paid", "fulfilled", "shipped", "delivered", "cancelled", "refunded"];
const orderFilters = [
  { name: "status", label: "Status", options: [["", "All statuses"], ...statuses.map((status) => [status, status])] },
  { name: "store_id", label: "Store ID", inputMode: "numeric", pattern: "[0-9]+", maxLength: 10 },
  { name: "from", label: "Created from (UTC)", type: "date", min: "1000-01-01", max: "9999-12-31" },
  { name: "to", label: "Created through (UTC)", type: "date", min: "1000-01-01", max: "9999-12-31" },
];
const orderColumns = [
  {
    label: "Order",
    value: (order) => (
      <Link className="va-admin-text-link" to={`/admin/orders/${encodeURIComponent(order.id)}`}>
        {order.order_number || displayId(order.id)}
      </Link>
    ),
  },
  { label: "Order ID", value: (order) => displayId(order.id) },
  { label: "Store", value: (order) => order.store_name || "Unavailable" },
  { label: "Store ID", value: (order) => displayId(order.store_id) },
  { label: "Tenant ID", value: (order) => displayId(order.tenant_id) },
  { label: "Status", value: (order) => order.status || "Unavailable" },
  { label: "Total", value: (order) => amountLabel(order.total, order.currency) },
  { label: "Created (local time)", value: (order) => dateLabel(order.created_at) },
];

export default function AdminOrders() {
  return (
    <AdminList
      title="Orders"
      description="Marketplace orders across all tenants."
      endpoint="/admin/orders"
      columns={orderColumns}
      filters={orderFilters}
    />
  );
}

export function AdminOrderDetail() {
  const { id } = useParams();
  const endpoint = `/admin/orders/${encodeURIComponent(id)}`;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request(endpoint, { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        if (response?.data?.id !== id) throw new Error("The server did not return the requested order.");
        setResult({ endpoint, attempt, order: response.data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ endpoint, attempt, error });
      });
    return () => controller.abort();
  }, [endpoint, id, attempt]);

  const current = result?.endpoint === endpoint && result.attempt === attempt ? result : null;
  const order = current?.order;
  const error = current?.error;
  const details = order && [
    ["Order ID", displayId(order.id)],
    ["Store", order.store_name || "Unavailable"],
    ["Store ID", displayId(order.store_id)],
    ["Tenant ID", displayId(order.tenant_id)],
    ["Status", order.status || "Unavailable"],
    ["Channel", order.channel || "Unavailable"],
    ["Subtotal", amountLabel(order.subtotal, order.currency)],
    ["Shipping fee", amountLabel(order.shipping_fee, order.currency)],
    ["Discount", amountLabel(order.discount, order.currency)],
    ["Total", amountLabel(order.total, order.currency)],
    ["Item count", order.item_count ?? "Unavailable"],
    ["Created (local time)", dateLabel(order.created_at)],
    ["Updated (local time)", dateLabel(order.updated_at)],
  ];
  const itemColumns = [
    { label: "Item ID", value: (item) => displayId(item.id) },
    { label: "Product ID", value: (item) => displayId(item.product_id) },
    { label: "Quantity", value: (item) => item.quantity ?? "Unavailable" },
    { label: "Unit price", value: (item) => amountLabel(item.unit_price, order.currency) },
    { label: "Line total", value: (item) => amountLabel(item.line_total, order.currency) },
  ];

  return (
    <section aria-labelledby="admin-order-title">
      <Link className="va-admin-text-link va-admin-back" to="/admin/orders">Back to orders</Link>
      <div className="va-admin-dashboard-heading">
        <h1 id="admin-order-title">{order?.order_number || "Order details"}</h1>
        <p>Order ID {id}</p>
      </div>
      {!current ? (
        <div className="va-admin-panel" role="status">Loading order…</div>
      ) : error ? (
        <div className="va-admin-panel va-admin-feedback">
          <p role="alert">{error.status === 403 ? "Access denied" : error.message}</p>
          {error.status !== 403 && error.status !== 404 && (
            <button className="va-admin-button" type="button" onClick={() => setAttempt(attempt + 1)}>Retry</button>
          )}
        </div>
      ) : (
        <>
          <dl className="va-admin-panel va-admin-order-details">
            {details.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <AdminList key={id} title="Order items" endpoint={`${endpoint}/items`} columns={itemColumns} embedded />
        </>
      )}
    </section>
  );
}
