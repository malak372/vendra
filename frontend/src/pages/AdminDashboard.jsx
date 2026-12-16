import { Link } from "react-router-dom";
import AdminOverview from "../components/admin/AdminOverview";
import AdminIllustration from "../components/admin/AdminIllustration";
import AdminRecentActivity from "../components/admin/AdminRecentActivity";
import { Icon, PageHeading } from "../components/admin/AdminUI";

const shortcuts = [
  { label: "Orders", description: "Review order status and line items", icon: "receipt", path: "/admin/orders", tone: "orange" },
  { label: "Products", description: "Check inventory and availability", icon: "box-seam", path: "/admin/products", tone: "violet" },
  { label: "Merchants", description: "Manage accounts and store assignments", icon: "people", path: "/admin/merchants", tone: "emerald" },
  { label: "Users", description: "Review roles and account access", illustration: "users", path: "/admin/users", tone: "blue" },
];

export default function AdminDashboard() {
  return (
    <section aria-labelledby="admin-dashboard-title">
      <PageHeading id="admin-dashboard-title" title="Marketplace overview" description="Monitor commerce and manage operations across all tenants." featured>
        <Link className="va-admin-button va-admin-hero-button" to="/admin/reports">View reports <Icon name="arrow-up-right" /></Link>
        <div className="va-admin-hero-art" aria-hidden="true"><span /><span /><span><Icon name="grid-1x2-fill" /></span></div>
      </PageHeading>
      <h2 className="va-admin-detail-heading">Marketplace totals</h2>
      <AdminOverview animated />
      <section className="va-admin-shortcuts" aria-labelledby="admin-shortcuts-title">
        <h2 id="admin-shortcuts-title" className="va-admin-detail-heading">Quick access</h2>
        <div className="va-admin-shortcut-grid">
          {shortcuts.map(({ label, description, icon, illustration, path, tone }) => (
            <Link className="va-admin-panel va-admin-shortcut" key={path} to={path}>
              <span className="va-admin-symbol" data-tone={tone}>
                {illustration ? <AdminIllustration name={illustration} /> : <Icon name={icon} />}
              </span>
              <span><strong>{label}</strong><small>{description}</small></span>
              <Icon name="arrow-right" className="va-admin-shortcut-arrow" />
            </Link>
          ))}
        </div>
      </section>
      <AdminRecentActivity />
    </section>
  );
}
