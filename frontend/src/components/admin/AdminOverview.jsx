import { useEffect, useState } from "react";
import { request } from "../../api/client";

const metrics = [
  { key: "stores", label: "Stores", icon: "bi-shop" },
  { key: "products", label: "Products", icon: "bi-box-seam" },
  { key: "orders", label: "Orders", icon: "bi-receipt" },
  { key: "tenants", label: "Tenants", icon: "bi-buildings" },
];

const countFormat = new Intl.NumberFormat();
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

export default function AdminOverview({ children }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request("/admin/overview", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ attempt, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ attempt, error });
      });
    return () => controller.abort();
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;
  const data = current?.data;
  const error = current?.error;
  const available = metrics
    .filter(({ key }) => isCount(data?.[key]))
    .map((metric) => ({ ...metric, count: data[metric.key] }));
  const missingCounts = available.length < metrics.length;
  const retry = () => setAttempt(attempt + 1);

  return (
    <>
      {!current ? (
        <div className="va-admin-panel va-admin-feedback" role="status">
          Loading marketplace totals…
        </div>
      ) : error ? (
        <div className="va-admin-panel va-admin-feedback">
          <div role="alert">
            <h2>{error.status === 403 ? "Access denied" : "Marketplace totals could not be loaded"}</h2>
            <p>{error.status === 403 ? "This account does not have permission to view the overview." : error.message}</p>
          </div>
          {error.status !== 403 && (
            <button className="va-admin-button" type="button" onClick={retry}>Retry</button>
          )}
        </div>
      ) : (
        <>
          <dl className="va-admin-metrics">
            {metrics.map(({ key, label, icon }) => (
              <div className="va-admin-panel va-admin-metric" key={key}>
                <dt>
                  <span className="va-admin-metric-icon"><i className={`bi ${icon}`} aria-hidden="true" /></span>
                  {label}
                </dt>
                <dd className={isCount(data?.[key]) ? undefined : "va-admin-count-unavailable"}>
                  {isCount(data?.[key]) ? countFormat.format(data[key]) : "Unavailable"}
                </dd>
              </div>
            ))}
          </dl>
          {missingCounts && (
            <div className="va-admin-panel va-admin-feedback">
              <p role="status">
                {children && available.length === 0 ? "No report data was returned." : "The server did not return every count."}
              </p>
              <button className="va-admin-button" type="button" onClick={retry}>Retry</button>
            </div>
          )}
          {available.length > 0 && children?.(available)}
        </>
      )}
    </>
  );
}
