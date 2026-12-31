import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { logout } from "../../api/vendra";
import { setSelectedStore } from "../../api/merchant";
import { Avatar, Icon } from "../admin/AdminUI";

const navigation = [
  { label: "My store", items: [
    { label: "Overview", icon: "grid-1x2", path: "/merchant" },
    { label: "Products", icon: "box-seam", path: "/merchant/products" },
    { label: "Inventory", icon: "boxes", path: "/merchant/inventory" },
    { label: "Orders", icon: "receipt", path: "/merchant/orders" },
  ] },
  { label: "Settings", items: [{ label: "Store profile", icon: "shop-window", path: "/merchant/store" }] },
];
const sections = navigation.flatMap(({ items }) => items);

export default function MerchantLayout() {
  const context = useOutletContext();
  const { user, store, stores } = context;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const active = sections.find(({ path }) => path === pathname || (path !== "/merchant" && pathname.startsWith(`${path}/`)));

  async function handleLogout() {
    setSigningOut(true);
    setSelectedStore("");
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="vendra-admin va-admin-layout vendra-merchant">
      <a className="va-admin-skip" href="#merchant-main">Skip to content</a>
      <aside className="va-admin-sidebar">
        <div className="va-admin-brand-row">
          <Link className="va-admin-brand" to="/merchant" onClick={() => setMenuOpen(false)}>
            <span className="va-admin-brand-mark"><Icon name="shop" /></span>
            <span><strong>Vendra</strong><small>Store Owner</small></span>
          </Link>
          <button className="va-admin-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="merchant-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            <Icon name={menuOpen ? "x-lg" : "list"} /> Menu
          </button>
        </div>
        <div className={`va-admin-navigation-shell${menuOpen ? " va-admin-navigation-open" : ""}`}>
          <div className="vm-store-card">
            <span className="vm-store-initial" aria-hidden="true">{store.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{store.name}</strong>
              <small>{store.currency} · Tenant {store.tenant_id}</small>
            </div>
          </div>
          {stores.length > 1 && (
            <label className="vm-store-switch">
              <span>Switch store</span>
              <select value={store.id} onChange={(e) => { setSelectedStore(e.target.value); navigate("/merchant"); }}>
                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          <nav id="merchant-navigation" className="va-admin-navigation" aria-label="Store management">
            {navigation.map((group) => (
              <div className="va-admin-nav-group" key={group.label}>
                <p>{group.label}</p>
                <ul>{group.items.map(({ label, icon, path }) => (
                  <li key={label}>
                    <NavLink className="va-admin-nav-item" to={path} end={path === "/merchant"} onClick={() => setMenuOpen(false)}>
                      <Icon name={icon} />{label}
                    </NavLink>
                  </li>
                ))}</ul>
              </div>
            ))}
            <div className="va-admin-nav-group">
              <p>Storefront</p>
              <ul>
                <li>
                  <Link className="va-admin-nav-item" to={`/products?store=${encodeURIComponent(store.slug)}`} target="_blank" rel="noreferrer">
                    <Icon name="box-arrow-up-right" />View my store
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>
      </aside>

      <div className="va-admin-workspace">
        <header className="va-admin-header">
          <div className="va-admin-header-title">
            <Icon name="shop" />
            <span>{store.name}</span>
            {active && <><Icon name="chevron-right" /><strong>{active.label}</strong></>}
          </div>
          <div className="va-admin-header-account">
            <div className="va-admin-identity" title={user.email}>
              <Avatar email={user.email} tone="orange" />
              <div><span>Store owner</span><strong>{user.email}</strong></div>
            </div>
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={handleLogout} disabled={signingOut}>
              <Icon name="box-arrow-right" />{signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>
        <main className="va-admin-main" id="merchant-main" tabIndex={-1}>
          <div key={store.id}><Outlet context={context} /></div>
        </main>
      </div>
    </div>
  );
}
