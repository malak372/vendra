import { useEffect, useState } from "react";
import { adminRead } from "./adminRead";
import { request } from "../../api/client";
import { Feedback } from "./AdminUI";
import { dateLabel } from "./adminListData";
import AdminIllustration from "./AdminIllustration";

const metrics = [
  { key: "users", label: "App users", icon: "people", tone: "blue" },
  { key: "stores", label: "Stores", icon: "shop-window", tone: "emerald" },
  { key: "products", label: "Products", icon: "box-seam", tone: "violet" },
  { key: "orders", label: "Orders", icon: "receipt-cutoff", tone: "orange" },
  { key: "tenants", label: "Tenants", icon: "buildings", tone: "blue" },
];

const countFormat = new Intl.NumberFormat();
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

function readOrderValues(data) {
  const rows = data?.order_values;
  if (!Array.isArray(rows) || !isCount(data.order_window) || !data.order_window) return null;
  if (!rows.every((row) => typeof row?.currency === "string" && /^[A-Z]{3}$/.test(row.currency)
    && typeof row.amount === "string" && /^-?\d+\.\d{2}$/.test(row.amount)
    && isCount(row.eligible) && row.eligible > 0)) return null;
  if (new Set(rows.map(({ currency }) => currency)).size !== rows.length ||
    rows.reduce((total, row) => total + row.eligible, 0) > data.order_window) return null;
  return { rows, size: data.order_window };
}

function OrderValues({ values }) {
  return (
    <section className="va-admin-panel va-admin-values" aria-labelledby="admin-value-title">
      <h2 className="va-admin-detail-heading" id="admin-value-title">Eligible order value by currency</h2>
      {values ? <>
        <p>Up to {countFormat.format(values.size)} highest order IDs across all stores. Includes paid, fulfilled, shipped and delivered orders.
          Payment capture and refunds are not reconciled.</p>
        {values.rows.length ? (
          <dl>
            {values.rows.map(({ currency, amount, eligible }) => (
              <div key={currency}>
                <dt>{currency} <span>· {countFormat.format(eligible)} {eligible === 1 ? "order" : "orders"}</span></dt>
                <dd>{amount}</dd>
              </div>
            ))}
          </dl>
        ) : <p role="status">No eligible orders in this group.</p>}
      </> : <p role="status">Order values unavailable.</p>}
    </section>
  );
}

function Metrics({ data, loading = false }) {
  return (
    <dl className="va-admin-metrics" aria-hidden={loading || undefined}>
      {metrics.map(({ key, label, tone }) => (
        <div className="va-admin-panel va-admin-metric" data-tone={tone} key={key}>
          <dt>
            <span>{label}</span>
            <span className="va-admin-metric-icon" aria-hidden="true">
              {loading ? <span className="va-admin-skeleton va-admin-metric-art-placeholder" /> : <AdminIllustration name={key} />}
            </span>
          </dt>
          <dd className={!loading && !isCount(data?.[key]) ? "va-admin-count-unavailable" : undefined}>
            {loading ? <span className="va-admin-skeleton va-admin-metric-placeholder" /> :
              isCount(data?.[key]) ? countFormat.format(data[key]) :
                key === "orders" && data?.orders_refreshing ? "Counting…" : "Unavailable"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminOverview({ children }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    // Refresh only the count. Stop on navigation, failure, or a slow background job.
    function receive(data, polls = 0) {
      if (signal.aborted) return;
      if (data?.orders_refreshing && polls >= 15) {
        setResult({ attempt, data: { ...data, orders_refreshing: false }, refreshError: true });
        return;
      }
      setResult({ attempt, data });
      if (data?.orders_refreshing) {
        timer = setTimeout(async () => {
          try {
            const state = await request("/admin/overview/orders", { signal });
            receive({ ...data, ...state }, polls + 1);
          } catch {
            if (!signal.aborted) setResult({ attempt, data: { ...data, orders_refreshing: false }, refreshError: true });
          }
        }, 1000);
      }
    }

    adminRead(signal, () => request("/admin/overview", { signal }))
      .then((data) => receive(data))
      .catch((error) => {
        if (!signal.aborted) setResult({ attempt, error });
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;
  const data = current?.data;
  const error = current?.error;
  const available = metrics
    .filter(({ key }) => isCount(data?.[key]))
    .map((metric) => ({ ...metric, count: data[metric.key] }));
  const missingCounts = metrics.some(({ key }) =>
    !isCount(data?.[key]) && !(key === "orders" && data?.orders_refreshing));
  const values = readOrderValues(data);
  const retry = () => setAttempt(attempt + 1);

  return (
    <>
      {!current ? (
        <div role="status">
          <span className="va-admin-sr-only">Loading marketplace totals</span>
          <Metrics loading />
          <div className="va-admin-skeleton va-admin-values-placeholder" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="va-admin-panel">
          <Feedback error title={error.status === 403 ? "Access denied" : "Marketplace totals could not be loaded"}
            message={error.status === 403 ? "This account does not have permission to view the overview." : error.message}>
            {error.status !== 403 && (
              <button className="va-admin-button" type="button" onClick={retry}>Retry</button>
            )}
          </Feedback>
        </div>
      ) : (
        <>
          <Metrics data={data} />
          <p className="va-admin-chart-note">App users include active and inactive accounts. Marketplace customer records are excluded.
            {isCount(data?.orders) && data.orders_as_of && ` Exact order count as of ${dateLabel(data.orders_as_of)} (local time).`}
          </p>
          {data?.orders_refreshing && (
            <p className="va-admin-chart-note" role="status">
              {isCount(data.orders) ? "Updating the saved order count…" : "Counting orders. The total will appear automatically."}
            </p>
          )}
          {(missingCounts || !values || data?.orders_retry_at || current.refreshError) && (
            <div className="va-admin-panel va-admin-feedback">
              <div role="status">
                {children && !available.length && <p>No counts are available for the report.</p>}
                {data?.orders_retry_at && <p>Could not update the order count. Retry after {dateLabel(data.orders_retry_at)} (local time).</p>}
                {current.refreshError && <p>Could not confirm the latest order count.</p>}
                {!data?.orders_retry_at && !current.refreshError && (!children || available.length > 0) && <p>Some statistics are unavailable.</p>}
              </div>
              <button className="va-admin-button" type="button" onClick={retry}>Retry</button>
            </div>
          )}
          {available.length > 0 && children?.(available, values, data.orders_as_of)}
          <OrderValues values={values} />
        </>
      )}
    </>
  );
}
