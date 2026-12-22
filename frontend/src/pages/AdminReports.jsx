import AdminOverview from "../components/admin/AdminOverview";
import { reportCsv } from "../components/admin/adminReport";
import { Icon, PageHeading } from "../components/admin/AdminUI";

const countFormat = new Intl.NumberFormat();
const axisFormat = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function ReportBreakdown({ metrics, values, ordersAsOf }) {
  const largestCount = Math.max(...metrics.map(({ count }) => count));
  const smallestNonzeroCount = Math.min(...metrics.filter(({ count }) => count > 0).map(({ count }) => count));
  const logarithmic = largestCount / smallestNonzeroCount >= 100;
  const maximum = logarithmic ? Math.ceil(Math.log10(1 + largestCount)) : Math.max(1, largestCount);
  const position = (count) => ((logarithmic ? Math.log10(1 + count) : count) / maximum) * 100;
  const tickStep = Math.ceil(maximum / 4);
  const ticks = logarithmic
    ? [0, ...Array.from({ length: Math.floor(maximum / tickStep) }, (_, index) => 10 ** ((index + 1) * tickStep))
      .filter((count) => Number.isSafeInteger(count) && position(count) <= 100)]
    : [...new Set([0, Math.round(largestCount / 2), largestCount])];
  const csv = reportCsv(metrics, values, ordersAsOf);

  return (
    <section className="va-admin-panel va-admin-breakdown" aria-labelledby="admin-counts-title">
      <div className="va-admin-breakdown-header">
        <div>
          <h2 className="va-admin-detail-heading" id="admin-counts-title">Counts by record type</h2>
          <p className="va-admin-muted">The CSV includes available counts and eligible order values by currency.</p>
        </div>
        <a
          className="va-admin-button va-admin-button-outline"
          download="vendra-platform-report.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
        >
          <Icon name="file-earmark-arrow-down" /> Export CSV
        </a>
      </div>

      <dl className="va-admin-count-chart">
        {metrics.map(({ key, label, count, tone, icon }) => (
          <div className="va-admin-count-row" key={key}>
            <dt><span className="va-admin-symbol" data-tone={tone}><Icon name={icon} /></span>{label}</dt>
            <dd className="va-admin-count-track" data-tone={tone}>
              <span className="va-admin-count-rail" aria-hidden="true">
                {largestCount > 0 && ticks.map((tick) => (
                  <span className="va-admin-count-tick" key={tick} style={{ left: `${position(tick)}%` }} />
                ))}
                <span className="va-admin-count-fill" style={{ width: `${position(count)}%` }} />
              </span>
              <strong>{countFormat.format(count)}</strong>
            </dd>
          </div>
        ))}
      </dl>
      {largestCount > 0 && <div className="va-admin-chart-axis" aria-hidden="true">
        {ticks.map((tick) => <span key={tick} style={{ left: `${Math.min(position(tick), 100)}%` }} title={countFormat.format(tick)}>{axisFormat.format(tick)}</span>)}
      </div>}
      <p className="va-admin-chart-note">{largestCount === 0 ? "All available counts are zero." : logarithmic
        ? "Bars use a logarithmic scale (log₁₀ of count + 1). Labels show exact counts."
        : "Bars use a linear scale. Labels show exact counts."}</p>
    </section>
  );
}

export default function AdminReports() {
  return (
    <section aria-labelledby="admin-reports-title">
      <PageHeading id="admin-reports-title" title="Reports" description="Compare current marketplace counts and export the available metrics." />
      <AdminOverview>{(metrics, values, ordersAsOf) =>
        <ReportBreakdown metrics={metrics} values={values} ordersAsOf={ordersAsOf} />}
      </AdminOverview>
    </section>
  );
}
