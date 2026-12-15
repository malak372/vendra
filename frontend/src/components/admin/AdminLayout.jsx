import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from "react-router-dom";
import { logout } from "../../api/vendra";

const adminSections = [
  { label: "Dashboard", icon: "bi-grid-1x2", path: "/admin" },
  { label: "Merchants", icon: "bi-people", path: "/admin/merchants" },
  { label: "Stores", icon: "bi-shop", path: "/admin/stores" },
  { label: "Users", icon: "bi-person-circle", path: "/admin/users" },
  { label: "Orders", icon: "bi-receipt", path: "/admin/orders" },
  { label: "Products", icon: "bi-box-seam", path: "/admin/products" },
  { label: "Activity", icon: "bi-activity", path: "/admin/activity" },
  { label: "Reports", icon: "bi-bar-chart", path: "/admin/reports" },
  { label: "Settings", icon: "bi-gear", path: "/admin/settings" },
];

const TABLE_DENSITY_KEY = "vendraAdminTableDensity";

function readTableDensity() {
  try {
    if (window.localStorage.getItem(TABLE_DENSITY_KEY) === "compact") return "compact";
  } catch {
    // The default layout is available when browser storage is blocked.
  }
  return "comfortable";
}

export default function AdminLayout() {
  const admin = useOutletContext();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [tableDensity, setTableDensity] = useState(readTableDensity);

  function updateTableDensity(value) {
    setTableDensity(value);
    try {
      window.localStorage.setItem(TABLE_DENSITY_KEY, value);
      return true;
    } catch {
      return false;
    }
  }

  async function handleLogout() {
    setSigningOut(true);
    await logout();
    navigate("/login?redirect=%2Fadmin", { replace: true });
  }

  return (
    <div className="vendra-admin va-admin-layout" data-table-density={tableDensity}>
      <a className="va-admin-skip" href="#admin-main">Skip to content</a>
      <aside className="va-admin-sidebar">
        <div className="va-admin-brand-row">
          <Link className="va-admin-brand" to="/admin" aria-label="Vendra admin dashboard" onClick={() => setMenuOpen(false)}>
            <img src="/images/vendra-logo.svg" alt="" width="128" />
          </Link>
          <button
            className="va-admin-menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="admin-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <i className={`bi ${menuOpen ? "bi-x-lg" : "bi-list"}`} aria-hidden="true" />
            Menu
          </button>
        </div>
        <nav
          id="admin-navigation"
          className={`va-admin-navigation${menuOpen ? " va-admin-navigation-open" : ""}`}
          aria-label="Administration"
        >
          <ul>
            {adminSections.map(({ label, icon, path }) => (
              <li key={label}>
                <NavLink className="va-admin-nav-item" to={path} end={path === "/admin"} onClick={() => setMenuOpen(false)}>
                  <i className={`bi ${icon}`} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="va-admin-workspace">
        <header className="va-admin-header">
          <div className="va-admin-header-title">Platform Administration</div>
          <div className="va-admin-header-account">
            <div className="va-admin-identity">
              <i className="bi bi-person-circle" aria-hidden="true" />
              <div>
                <span>Administrator</span>
                <strong>{admin.email}</strong>
              </div>
            </div>
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={handleLogout} disabled={signingOut}>
              <i className="bi bi-box-arrow-right" aria-hidden="true" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <main className="va-admin-main" id="admin-main" tabIndex={-1}>
          <Outlet context={{ admin, tableDensity, updateTableDensity }} />
        </main>
      </div>
    </div>
  );
}

export function AdminPageUnavailable() {
  return (
    <section className="va-admin-panel va-admin-feedback">
      <h1>Page unavailable</h1>
      <p>This administration page is unavailable.</p>
      <Link className="va-admin-button" to="/admin">Back to dashboard</Link>
    </section>
  );
}
