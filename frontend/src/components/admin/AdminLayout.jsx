import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { logout } from "../../api/vendra";
import { Avatar, Icon } from "./AdminUI";
import AdminSearch from "./AdminSearch";

const navigation = [
  { label: "Workspace", items: [
    { label: "Dashboard", icon: "grid-1x2", path: "/admin" },
    { label: "Merchants", icon: "people", path: "/admin/merchants" },
    { label: "Stores", icon: "shop", path: "/admin/stores" },
    { label: "Users", icon: "person-circle", path: "/admin/users" },
  ] },
  { label: "Commerce", items: [
    { label: "Orders", icon: "receipt", path: "/admin/orders" },
    { label: "Products", icon: "box-seam", path: "/admin/products" },
    { label: "Activity", icon: "activity", path: "/admin/activity" },
    { label: "Reports", icon: "bar-chart", path: "/admin/reports" },
  ] },
  { label: "System", items: [{ label: "Settings", icon: "gear", path: "/admin/settings" }] },
];

const TABLE_DENSITY_KEY = "vendraAdminTableDensity";
const sections = navigation.flatMap(({ items }) => items);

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
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [tableDensity, setTableDensity] = useState(readTableDensity);
  const menuButton = useRef(null);
  const main = useRef(null);
  const pageContent = useRef(null);
  const initialPath = useRef(pathname);
  const previousPage = useRef(pathname);
  const reducedMotion = useReducedMotion();
  const activeSection = sections.find(({ path }) =>
    path === pathname || (path !== "/admin" && pathname.startsWith(`${path}/`)),
  );

  useEffect(() => {
    if (initialPath.current === pathname) return;
    initialPath.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  useLayoutEffect(() => {
    if (previousPage.current === pathname) return;
    previousPage.current = pathname;
    if (reducedMotion) return;

    const entrance = pageContent.current?.animate?.(
      [{ opacity: 0.82, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
      { duration: 190, easing: "cubic-bezier(.2,.75,.3,1)" },
    );
    return () => entrance?.cancel();
  }, [pathname, reducedMotion]);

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
      <aside className="va-admin-sidebar" onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}>
        <div className="va-admin-brand-row">
          <Link className="va-admin-brand" to="/admin" aria-label="Vendra admin dashboard" onClick={() => setMenuOpen(false)}>
            <span className="va-admin-brand-mark"><Icon name="shop-window" /></span>
            <span><strong>Vendra</strong><small>Platform Admin</small></span>
          </Link>
          <button
            className="va-admin-menu-toggle"
            ref={menuButton}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="admin-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name={menuOpen ? "x-lg" : "list"} />
            Menu
          </button>
        </div>
        <div className={`va-admin-navigation-shell${menuOpen ? " va-admin-navigation-open" : ""}`}>
          <nav id="admin-navigation" className="va-admin-navigation" aria-label="Administration">
            {navigation.map((group) => (
              <div className="va-admin-nav-group" key={group.label}>
                <p>{group.label}</p>
                <ul>{group.items.map(({ label, icon, path }) => (
                  <li key={label}>
                    <NavLink className="va-admin-nav-item" to={path} end={path === "/admin"} onClick={() => setMenuOpen(false)}>
                      <Icon name={icon} />{label}
                    </NavLink>
                  </li>
                ))}</ul>
              </div>
            ))}
          </nav>
        </div>
      </aside>

      <div className="va-admin-workspace">
        <header className="va-admin-header">
          <div className="va-admin-header-title">
            <Icon name="shield-check" />
            <span>Administration</span>
            {activeSection && <><Icon name="chevron-right" /><strong>{activeSection.label}</strong></>}
          </div>
          <div className="va-admin-header-account">
            <AdminSearch sections={sections} />
            <Link className="va-admin-identity" to="/admin/settings" aria-label="Administrator account settings" title={admin.email}>
              <Avatar email={admin.email} />
              <div>
                <span>Administrator</span>
                <strong>{admin.email}</strong>
              </div>
            </Link>
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={handleLogout} disabled={signingOut}>
              <Icon name="box-arrow-right" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <main className="va-admin-main" id="admin-main" tabIndex={-1} ref={main}>
          <div ref={pageContent}><Outlet context={{ admin, tableDensity, updateTableDensity }} /></div>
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
