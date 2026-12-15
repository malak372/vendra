import AdminOverview from "../components/admin/AdminOverview";

const countFormat = new Intl.NumberFormat();

function ReportBreakdown({ metrics }) {
  const largestCount = Math.max(...metrics.map(({ count }) => count));
  const csv = ["Metric,Count", ...metrics.map(({ label, count }) => `${label},${count}`)].join("\r\n") + "\r\n";

  return (
    <section className="va-admin-panel va-admin-breakdown" aria-labelledby="admin-counts-title">
      <div className="va-admin-breakdown-header">
        <h2 className="va-admin-detail-heading" id="admin-counts-title">Counts by record type</h2>
        <a
          className="va-admin-button va-admin-button-outline"
          download="vendra-platform-report.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
        >
          <i className="bi bi-download" aria-hidden="true" />
          Export CSV
        </a>
      </div>

      {largestCount === 0 ? (
        <p className="va-admin-list-message">All available counts are zero.</p>
      ) : (
        <dl className="va-admin-count-chart">
          {metrics.map(({ key, label, count }) => (
            <div className="va-admin-count-row" key={key}>
              <dt>{label}</dt>
              <dd>{countFormat.format(count)}</dd>
              <dd className="va-admin-count-track" aria-hidden="true">
                <span style={{ width: `${(count / largestCount) * 100}%` }} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default function AdminReports() {
  return (
    <section aria-labelledby="admin-reports-title">
      <div className="va-admin-dashboard-heading">
        <h1 id="admin-reports-title">Reports</h1>
        <p>Current marketplace totals across all tenants.</p>
      </div>
      <AdminOverview>{(metrics) => <ReportBreakdown metrics={metrics} />}</AdminOverview>
    </section>
  );
}
