import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { request } from "../../api/client";
import { Feedback } from "./AdminUI";
import AdminIllustration from "./AdminIllustration";

const metrics = [
  { key: "stores", label: "Stores", icon: "shop-window", tone: "emerald" },
  { key: "products", label: "Products", icon: "box-seam", tone: "violet" },
  { key: "orders", label: "Orders", icon: "receipt-cutoff", tone: "orange" },
  { key: "tenants", label: "Tenants", icon: "buildings", tone: "blue" },
];

const countFormat = new Intl.NumberFormat();
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

function MetricCount({ value, animated }) {
  const reducedMotion = useReducedMotion();
  const counter = useRef(null);

  useLayoutEffect(() => {
    const element = counter.current;
    if (!animated || reducedMotion || value === 0) {
      element.textContent = countFormat.format(value);
      return;
    }

    let displayed = 0;
    element.textContent = countFormat.format(displayed);
    const animation = animate(0, value, {
      duration: 0.72,
      ease: [0.2, 0.75, 0.3, 1],
      onUpdate: (latest) => {
        const next = Math.min(value, Math.round(latest));
        if (next === displayed) return;
        displayed = next;
        element.textContent = countFormat.format(next);
      },
      onComplete: () => { element.textContent = countFormat.format(value); },
    });
    return () => animation.stop();
  }, [animated, reducedMotion, value]);

  return <><span className="va-admin-sr-only">{countFormat.format(value)}</span><span ref={counter} aria-hidden="true">{countFormat.format(value)}</span></>;
}

function Metrics({ data, animated, loading = false }) {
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
              isCount(data?.[key]) ? <MetricCount value={data[key]} animated={animated} /> : "Unavailable"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminOverview({ children, animated = false }) {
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
        <div role="status">
          <span className="va-admin-sr-only">Loading marketplace totals</span>
          <Metrics loading />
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
          <Metrics data={data} animated={animated} />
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
