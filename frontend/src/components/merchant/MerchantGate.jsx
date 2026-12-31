import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { getToken } from "../../api/client";
import { logout, me } from "../../api/vendra";
import { getSelectedStore, listMyStores, setSelectedStore } from "../../api/merchant";
import "../../css/admin.css";
import "../../css/merchant.css";

function subscribe(onChange) {
  window.addEventListener("vendra-user-updated", onChange);
  window.addEventListener("vendra-merchant-store", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("vendra-user-updated", onChange);
    window.removeEventListener("vendra-merchant-store", onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Only signed-in store owners (role = merchant) reach the merchant pages.
export default function MerchantGate() {
  const location = useLocation();
  const token = useSyncExternalStore(subscribe, getToken);
  const selected = useSyncExternalStore(subscribe, getSelectedStore);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const refresh = () => setAttempt((a) => a + 1);
    window.addEventListener("vendra-merchant-refresh", refresh);
    return () => window.removeEventListener("vendra-merchant-refresh", refresh);
  }, []);
  const loginUrl = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    Promise.all([me(controller.signal), listMyStores(controller.signal).catch((error) => ({ error }))])
      .then(([{ user }, stores]) => {
        if (controller.signal.aborted) return;
        setResult({ token, attempt, user, stores: stores.data ?? [], storesError: stores.error });
      })
      .catch((error) => !controller.signal.aborted && setResult({ token, attempt, error }));
    return () => controller.abort();
  }, [token, attempt]);

  const verified = result?.token === token ? result : null;
  const stores = useMemo(() => verified?.stores ?? [], [verified]);
  const store = stores.find((s) => String(s.id) === selected) ?? (stores.length === 1 ? stores[0] : null);

  useEffect(() => {
    // remember the only store, forget a store that is no longer assigned
    if (!verified?.user) return;
    if (stores.length === 1 && selected !== String(stores[0].id)) setSelectedStore(stores[0].id);
    if (selected && stores.length > 1 && !stores.some((s) => String(s.id) === selected)) setSelectedStore("");
  }, [verified, stores, selected]);

  if (!token || verified?.error?.status === 401) return <Navigate to={loginUrl} replace />;

  if (verified?.user?.role === "merchant" && store) {
    return <Outlet context={{ user: verified.user, store, stores }} />;
  }

  return (
    <main className="vendra-admin va-admin-access vendra-merchant">
      <section className="va-admin-panel va-admin-access-panel" aria-labelledby="merchant-access-title">
        <img src="/images/vendra-logo.svg" alt="Vendra" width="128" />
        {!verified ? (
          <div role="status">
            <h1 id="merchant-access-title">Opening your store</h1>
            <p>Checking your store owner account…</p>
          </div>
        ) : verified.user && verified.user.role !== "merchant" ? (
          <>
            <h1 id="merchant-access-title">Store owner account required</h1>
            <p>You are signed in as {verified.user.email}. Sign in with a store owner account to manage a store.</p>
            <Link className="va-admin-button" to={loginUrl}>Switch account</Link>
          </>
        ) : verified.user && stores.length === 0 ? (
          <>
            <h1 id="merchant-access-title">No store assigned yet</h1>
            <p>{verified.storesError?.message || "Ask the Vendra administrator to assign a store to your account."}</p>
            <button className="va-admin-button" type="button" onClick={async () => { await logout(); window.location.assign(loginUrl); }}>
              Switch account
            </button>
          </>
        ) : verified.user ? (
          <>
            <h1 id="merchant-access-title">Choose a store</h1>
            <p>Your account manages {stores.length} stores. Which one do you want to open?</p>
            <div className="vm-store-choices">
              {stores.map((s) => (
                <button key={s.id} type="button" className="va-admin-button va-admin-button-outline" onClick={() => setSelectedStore(s.id)}>
                  <i className="bi bi-shop" aria-hidden="true" /> {s.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div role="alert">
              <h1 id="merchant-access-title">Unable to open your store</h1>
              <p>{verified.error?.message}</p>
            </div>
            <button className="va-admin-button" type="button" onClick={() => setAttempt(attempt + 1)}>Retry</button>
          </>
        )}
        <Link className="va-admin-text-link" to="/">Back to Vendra</Link>
      </section>
    </main>
  );
}
