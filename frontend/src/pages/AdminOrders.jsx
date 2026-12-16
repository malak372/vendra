import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { request } from "../api/client";
import AdminList from "../components/admin/AdminList";
import { Badge, Feedback, Icon, PageHeading, RecordCell, TableSkeleton } from "../components/admin/AdminUI";
import { amountLabel, dateLabel, displayId } from "../components/admin/adminListData";
import { orderFilters, orderStatuses } from "../components/admin/adminFilterFields";

function OrderStatus({ status }) {
  const [label, tone, icon] = Object.hasOwn(orderStatuses, status) ? orderStatuses[status] : [status || "Unavailable"];
  return <Badge tone={tone} icon={icon}>{label}</Badge>;
}

const orderColumns = [
  {
    label: "Order",
    value: (order) => (
      <RecordCell title={<Link className="va-admin-text-link" to={`/admin/orders/${encodeURIComponent(order.id)}`}>
        {order.order_number || displayId(order.id)} <Icon name="arrow-up-right" />
      </Link>} detail={`Order ID ${displayId(order.id)}`} />
    ),
  },
  { label: "Store", value: (order) => <RecordCell title={order.store_name || "Unavailable"}
    detail={`Store ${displayId(order.store_id)} · Tenant ${displayId(order.tenant_id)}`} /> },
  { label: "Status", value: (order) => <OrderStatus status={order.status} /> },
  { label: "Total", align: "end", value: (order) => amountLabel(order.total, order.currency) },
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
      filterNote="Enter a store or order ID to filter by total. Use a currency code to compare totals in the same currency."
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
    ["Status", <OrderStatus key="status" status={order.status} />],
    ["Channel", order.channel || "Unavailable"],
    ["Item count", order.item_count ?? "Unavailable"],
    ["Created (local time)", dateLabel(order.created_at)],
    ["Updated (local time)", dateLabel(order.updated_at)],
  ];
  const itemColumns = [
    { label: "Item ID", value: (item) => displayId(item.id) },
    { label: "Product ID", value: (item) => displayId(item.product_id) },
    { label: "Quantity", align: "end", value: (item) => item.quantity ?? "Unavailable" },
    { label: "Unit price", align: "end", value: (item) => amountLabel(item.unit_price, order.currency) },
    { label: "Line total", align: "end", value: (item) => amountLabel(item.line_total, order.currency) },
  ];

  return (
    <section aria-labelledby="admin-order-title">
      <Link className="va-admin-text-link va-admin-back" to="/admin/orders"><Icon name="arrow-left" /> Back to orders</Link>
      <PageHeading id="admin-order-title" title={order?.order_number || "Order details"} description={`Order ID ${id}`} />
      {!current ? (
        <div className="va-admin-panel va-admin-list"><TableSkeleton label="Loading order" /></div>
      ) : error ? (
        <div className="va-admin-panel"><Feedback error title={error.status === 403 ? "Access denied" : error.status === 404 ? "Order not found" : "Order unavailable"} message={error.status === 403 ? undefined : error.message}>
          {error.status !== 403 && error.status !== 404 && (
            <button className="va-admin-button" type="button" onClick={() => setAttempt(attempt + 1)}>Retry</button>
          )}
        </Feedback></div>
      ) : (
        <>
          <div className="va-admin-order-grid">
            <section className="va-admin-panel" aria-labelledby="admin-order-overview">
              <h2 className="va-admin-detail-heading" id="admin-order-overview">Order information</h2>
              <dl className="va-admin-order-details">
                {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            </section>
            <section className="va-admin-panel" aria-labelledby="admin-order-payment">
              <h2 className="va-admin-detail-heading" id="admin-order-payment">Payment summary</h2>
              <dl className="va-admin-payment">
                {[["Subtotal", "subtotal"], ["Shipping fee", "shipping_fee"], ["Discount", "discount"], ["Total", "total"]].map(([label, field]) => (
                  <div key={field}><dt>{label}</dt><dd>{amountLabel(order[field], order.currency)}</dd></div>
                ))}
              </dl>
            </section>
          </div>
          <AdminList key={id} title="Order items" endpoint={`${endpoint}/items`} columns={itemColumns} embedded />
        </>
      )}
    </section>
  );
}
