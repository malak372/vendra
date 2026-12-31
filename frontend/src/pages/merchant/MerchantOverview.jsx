import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { adjustStock, fmtCount, fmtDate, fmtMoney, getDashboard, STATUS_LABEL, STATUS_TONE } from "../../api/merchant";
import { Badge, Feedback, Icon, PageHeading } from "../../components/admin/AdminUI";
import SalesChart from "../../components/merchant/SalesChart";

// GET /api/merchant/dashboard
export default function MerchantOverview() {
  const { store } = useOutletContext();
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getDashboard({ fresh: attempt > 0, signal: controller.signal })
      .then((data) => setState({ data, attempt }))
      .catch((error) => !controller.signal.aborted && setState({ error, attempt }));
    return () => controller.abort();
  }, [attempt]);

  async function restock(product) {
    try {
      await adjustStock(product.id, 10);
      setNotice(`Added 10 units to ${product.title}.`);
      setAttempt((a) => a + 1);
    } catch (error) {
      setNotice(error.message);
    }
    setTimeout(() => setNotice(""), 3500);
  }

  const { data, error } = state;
  const loading = state.attempt !== attempt;

  return (
    <section aria-labelledby="merchant-overview-title">
      <PageHeading id="merchant-overview-title" featured title={`Welcome back to ${store.name}`}
        description={data ? `Sales from ${fmtDate(data.window.from)} to ${fmtDate(data.window.to)} (the last 30 days with activity).` : "Your store at a glance."}>
        <div className="vm-heading-actions">
          <Link className="va-admin-button vm-hero-button" to="/merchant/products?new=1"><Icon name="plus-lg" /> Add product</Link>
          <button className="va-admin-button va-admin-button-outline vm-hero-outline" type="button" onClick={() => setAttempt((a) => a + 1)} disabled={loading}>
            <Icon name="arrow-clockwise" /> Refresh
          </button>
        </div>
      </PageHeading>

      {error ? (
        <div className="va-admin-panel">
          <Feedback error title="Dashboard unavailable" message={error.message}>
            <button className="va-admin-button" type="button" onClick={() => setAttempt((a) => a + 1)}>Retry</button>
          </Feedback>
        </div>
      ) : !data ? (
        <div className="va-admin-metrics" role="status">
          <span className="va-admin-sr-only">Loading your store figures</span>
          {[0, 1, 2, 3].map((i) => <div key={i} className="va-admin-panel va-admin-metric"><span className="va-admin-skeleton va-admin-metric-placeholder" /></div>)}
        </div>
      ) : (
        <>
          <dl className="va-admin-metrics vm-kpis">
            <Kpi tone="emerald" icon="cash-stack" label="Revenue (all time)" value={fmtMoney(data.kpis.revenue)} hint={`${fmtMoney(data.kpis.window_revenue)} in the last 30 days`} />
            <Kpi tone="blue" icon="receipt-cutoff" label="Orders" value={fmtCount(data.kpis.total_orders)} hint={`${fmtCount(data.kpis.window_orders)} in the last 30 days`} />
            <Kpi tone="violet" icon="graph-up-arrow" label="Average order" value={fmtMoney(data.kpis.avg_order_value)} hint={`${fmtCount(data.kpis.completed_orders)} completed orders`} />
            <Kpi tone="orange" icon="box-seam" label="Products" value={fmtCount(data.inventory.products)}
              hint={`${data.inventory.low_stock} low · ${data.inventory.out_of_stock} out of stock`} />
          </dl>

          <div className="vm-grid-2">
            <div className="va-admin-panel vm-panel">
              <header className="vm-panel-head">
                <div><h2>Daily revenue</h2><p>Completed and open orders (cancelled and refunded orders are excluded)</p></div>
                <strong className="vm-panel-figure">{fmtMoney(data.kpis.window_revenue)}</strong>
              </header>
              <SalesChart daily={data.daily} />
            </div>

            <div className="va-admin-panel vm-panel">
              <header className="vm-panel-head"><div><h2>Orders by status</h2><p>All time</p></div></header>
              <ul className="vm-status-list">
                {data.by_status.sort((a, b) => b.orders - a.orders).map((s) => (
                  <li key={s.status}>
                    <Badge tone={STATUS_TONE[s.status]} dot>{STATUS_LABEL[s.status] || s.status}</Badge>
                    <span className="vm-bar" data-tone={STATUS_TONE[s.status]}>
                      <span style={{ width: `${(s.orders / Math.max(1, data.kpis.total_orders)) * 100}%` }} />
                    </span>
                    <strong>{fmtCount(s.orders)}</strong>
                  </li>
                ))}
                {data.by_status.length === 0 && <li className="va-admin-muted">No orders yet.</li>}
              </ul>
              <Link className="va-admin-text-link" to="/merchant/orders">See all orders <Icon name="arrow-right" /></Link>
            </div>
          </div>

          <div className="vm-grid-3">
            <div className="va-admin-panel vm-panel">
              <header className="vm-panel-head"><div><h2>Best sellers</h2><p>Units sold in the last 30 days</p></div></header>
              <ol className="vm-rank">
                {data.top_products.map((p, i) => (
                  <li key={p.product_id}>
                    <span className="vm-rank-n">{i + 1}</span>
                    <div><strong>{p.title}</strong><small>{p.sku} · {fmtMoney(p.revenue)}</small></div>
                    <Badge tone="emerald">{p.units} sold</Badge>
                  </li>
                ))}
                {data.top_products.length === 0 && <li className="va-admin-muted">No sales in this period.</li>}
              </ol>
            </div>

            <div className="va-admin-panel vm-panel">
              <header className="vm-panel-head">
                <div><h2>Stock alerts</h2><p>Active products with 5 units or fewer</p></div>
                <Link className="va-admin-text-link" to="/merchant/inventory">Inventory</Link>
              </header>
              <ul className="vm-rank">
                {data.low_stock.map((p) => (
                  <li key={p.id}>
                    <span className="vm-stock-dot" data-tone={p.stock_qty === 0 ? "red" : "orange"} aria-hidden="true" />
                    <div><strong>{p.title}</strong><small>{p.sku} · {p.stock_qty === 0 ? "Out of stock" : `${p.stock_qty} left`}</small></div>
                    <button className="va-admin-button va-admin-button-outline vm-small" type="button" onClick={() => restock(p)}>
                      <Icon name="plus" /> 10
                    </button>
                  </li>
                ))}
                {data.low_stock.length === 0 && <li className="va-admin-muted">All products are well stocked. 🎉</li>}
              </ul>
            </div>

            <div className="va-admin-panel vm-panel">
              <header className="vm-panel-head"><div><h2>Latest orders</h2><p>Most recent first</p></div></header>
              <ul className="vm-rank">
                {data.recent_orders.map((o) => (
                  <li key={o.id}>
                    <Icon name="receipt" className="vm-rank-icon" />
                    <div>
                      <Link to={`/merchant/orders?open=${o.id}`}><strong>{o.order_number}</strong></Link>
                      <small>{fmtDate(o.created_at)} · {o.item_count} item{o.item_count === 1 ? "" : "s"}</small>
                    </div>
                    <div className="vm-rank-end">
                      <strong>{fmtMoney(o.total)}</strong>
                      <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                    </div>
                  </li>
                ))}
                {data.recent_orders.length === 0 && <li className="va-admin-muted">No orders yet.</li>}
              </ul>
            </div>
          </div>

          <p className="vm-footnote">
            <Icon name="lightning-charge" /> Loaded in {data.took_ms} ms{data.cached ? " (cached for 60 s)" : ""} · Stock value {fmtMoney(data.inventory.stock_value)} · {fmtCount(data.inventory.units_in_stock)} units in stock
          </p>
        </>
      )}

      {notice && <div className="vm-toast" role="status"><Icon name="info-circle" /> {notice}</div>}
    </section>
  );
}

function Kpi({ tone, icon, label, value, hint }) {
  return (
    <div className="va-admin-panel va-admin-metric vm-kpi" data-tone={tone}>
      <dt><span>{label}</span><span className="va-admin-metric-icon vm-kpi-icon"><Icon name={icon} /></span></dt>
      <dd>{value}</dd>
      <p className="vm-kpi-hint">{hint}</p>
    </div>
  );
}
