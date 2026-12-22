import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fmtCount, fmtDate, fmtMoney, getMyOrder, listMyOrders, setOrderStatus, STATUS_LABEL, STATUS_TONE } from "../../api/merchant";
import { Badge, Feedback, Icon, PageHeading, TableSkeleton } from "../../components/admin/AdminUI";

const PAGE_SIZE = 20;
const TABS = ["", "pending", "paid", "fulfilled", "shipped", "delivered", "cancelled", "refunded"];
const NEXT_LABEL = { paid: "Mark as paid", fulfilled: "Mark as packed", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order", refunded: "Refund" };

// GET /api/merchant/orders, GET /api/merchant/orders/:id, PATCH /api/merchant/orders/:id/status
export default function MerchantOrders() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const q = params.get("q") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const openId = params.get("open");
  const [search, setSearch] = useState(q);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => { if (search !== q) update({ q: search, page: "" }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const key = JSON.stringify([status, q, page, attempt]);
  useEffect(() => {
    const controller = new AbortController();
    listMyOrders({ status, q, page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => setResult({ key, data }))
      .catch((error) => !controller.signal.aborted && setResult({ key, error }));
    return () => controller.abort();
  }, [status, q, page, key]);

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { preventScrollReset: true });
  }

  const loading = result?.key !== key;
  const rows = result?.data?.data ?? [];
  const total = result?.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section aria-labelledby="merchant-orders-title">
      <PageHeading id="merchant-orders-title" title="Orders" description="Orders placed in your store. Open one to see its items and move it to the next step." />

      <div className="va-admin-panel va-admin-list">
        <div className="vm-toolbar">
          <label className="va-admin-list-search vm-search">
            <span className="va-admin-sr-only">Search by order number</span>
            <span className="va-admin-input-wrap">
              <Icon name="search" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order number, e.g. VN000…" />
            </span>
          </label>
          <div className="vm-tabs" role="tablist" aria-label="Order status">
            {TABS.map((t) => (
              <button key={t || "all"} role="tab" type="button" aria-selected={status === t} onClick={() => update({ status: t, page: "" })}>
                {t ? STATUS_LABEL[t] : "All"}
              </button>
            ))}
          </div>
        </div>

        {result?.error && !loading ? (
          <Feedback error title="Orders unavailable" message={result.error.message}>
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => setAttempt((a) => a + 1)}><Icon name="arrow-clockwise" /> Retry</button>
          </Feedback>
        ) : loading && !result?.data ? (
          <TableSkeleton label="Loading orders" withHeader />
        ) : rows.length === 0 ? (
          <Feedback icon="inbox" title="No orders found" message={status || q ? "Try another status or search." : "Orders will appear here when shoppers buy from your store."} />
        ) : (
          <div className="va-admin-table-scroll" role="region" aria-label="Orders table" tabIndex={0} aria-busy={loading}>
            <table className="va-admin-table vm-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                  <th scope="col" data-align="end">Items</th>
                  <th scope="col" data-align="end">Total</th>
                  <th scope="col" data-align="end"><span className="va-admin-sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td><strong>{o.order_number}</strong></td>
                    <td>{o.customer || "—"}<small className="vm-sub">{o.shipping_city}</small></td>
                    <td>{fmtDate(o.created_at)}</td>
                    <td><Badge tone={STATUS_TONE[o.status]} dot>{STATUS_LABEL[o.status]}</Badge></td>
                    <td data-align="end">{o.item_count}</td>
                    <td data-align="end">{fmtMoney(o.total)}</td>
                    <td data-align="end">
                      <button className="va-admin-button va-admin-button-outline vm-small" type="button" onClick={() => update({ open: o.id })}>
                        Open <Icon name="chevron-right" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <nav className="va-admin-pagination" aria-label="Orders pagination">
            <span className="va-admin-page-summary">{fmtCount(total)} order{total === 1 ? "" : "s"}</span>
            <button className="va-admin-button va-admin-button-outline" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}><Icon name="chevron-left" /> Previous</button>
            <span className="va-admin-page-number">Page {page} of {pages}</span>
            <button className="va-admin-button va-admin-button-outline" type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>Next <Icon name="chevron-right" /></button>
          </nav>
        )}
      </div>

      {openId && (
        <OrderDialog id={openId} onClose={() => update({ open: "" })} onChanged={() => setAttempt((a) => a + 1)} />
      )}
    </section>
  );
}

function OrderDialog({ id, onClose, onChanged }) {
  const dialog = useRef(null);
  const [state, setState] = useState({ loading: true });
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    getMyOrder(id).then((res) => setState({ order: res.data })).catch((err) => setState({ error: err }));
  }, [id]);

  async function move(next) {
    setPending(next);
    setError("");
    try {
      const res = await setOrderStatus(id, next);
      setState((s) => ({ order: { ...s.order, status: res.status, next_statuses: res.next_statuses } }));
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending("");
    }
  }

  function close() {
    dialog.current?.close();
    onClose();
  }

  const o = state.order;
  return (
    <dialog ref={dialog} className="va-admin-dialog vm-order-dialog" aria-labelledby="vm-order-title" onCancel={(e) => { e.preventDefault(); close(); }}>
      <header className="va-admin-dialog-header">
        <span className="va-admin-symbol" data-tone="emerald"><Icon name="receipt" /></span>
        <h2 id="vm-order-title">{o ? `Order ${o.order_number}` : "Order"}</h2>
        {o && <p>{fmtDate(o.created_at)} · <Badge tone={STATUS_TONE[o.status]} dot>{STATUS_LABEL[o.status]}</Badge></p>}
      </header>
      <div className="vm-order-body">
        {state.loading ? (
          <p role="status">Loading order…</p>
        ) : state.error ? (
          <p className="va-admin-action-error" role="alert">{state.error.message}</p>
        ) : (
          <>
            <dl className="vm-order-meta">
              <div><dt>Customer</dt><dd>{[o.customers?.first_name, o.customers?.last_name].filter(Boolean).join(" ") || "—"}</dd></div>
              <div><dt>Ship to</dt><dd>{[o.shipping_city, o.shipping_country].filter(Boolean).join(", ") || "—"}</dd></div>
              <div><dt>Channel</dt><dd>{o.channel}</dd></div>
              <div><dt>Total</dt><dd><strong>{fmtMoney(o.total)}</strong></dd></div>
            </dl>
            <table className="va-admin-table vm-table">
              <thead><tr><th scope="col">Item</th><th scope="col" data-align="end">Qty</th><th scope="col" data-align="end">Price</th><th scope="col" data-align="end">Line total</th></tr></thead>
              <tbody>
                {o.order_items.map((it) => (
                  <tr key={String(it.product_id)}>
                    <td><strong>{it.products?.title || `Product ${it.product_id}`}</strong><small className="vm-sub">{it.products?.sku}</small></td>
                    <td data-align="end">{it.quantity}</td>
                    <td data-align="end">{fmtMoney(it.unit_price)}</td>
                    <td data-align="end">{fmtMoney(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {error && <p className="va-admin-action-error" role="alert"><Icon name="exclamation-circle" /> {error}</p>}
          </>
        )}
      </div>
      <div className="va-admin-filter-actions">
        <button className="va-admin-button va-admin-button-outline" type="button" onClick={close}>Close</button>
        {o?.next_statuses?.map((next) => (
          <button key={next} type="button" disabled={Boolean(pending)}
            className={`va-admin-button${["cancelled", "refunded"].includes(next) ? " va-admin-button-danger" : ""}`}
            onClick={() => move(next)}>
            {pending === next ? "Saving…" : NEXT_LABEL[next] || next}
          </button>
        ))}
      </div>
    </dialog>
  );
}
