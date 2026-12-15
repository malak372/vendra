import AdminOverview from "../components/admin/AdminOverview";

export default function AdminDashboard() {
  return (
    <section aria-labelledby="admin-dashboard-title">
      <div className="va-admin-dashboard-heading">
        <h1 id="admin-dashboard-title">Dashboard</h1>
        <p>Marketplace totals across all tenants.</p>
      </div>
      <AdminOverview />
    </section>
  );
}
