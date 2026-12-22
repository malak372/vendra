import { useEffect, useState } from "react";
import { request } from "../../api/client";
import { Icon, RecordCell } from "./AdminUI";
import { displayId, hasNextPage, PAGE_SIZE, readAdminPage } from "./adminListData";

export default function AdminStorePicker() {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request("/admin/stores", { query: { page, limit: PAGE_SIZE }, signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setResult({ page, attempt, stores: readAdminPage(response, page), hasMore: response.has_more });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ page, attempt, error });
      });
    return () => controller.abort();
  }, [page, attempt]);

  const current = result?.page === page && result.attempt === attempt ? result : null;
  const stores = current?.stores;
  const store = stores?.find(({ id }) => String(id) === selected);

  function move(next) {
    setSelected("");
    setPage(next);
    setAttempt(attempt + 1);
  }

  return (
    <>
      <label className="va-admin-list-search">
        Existing store
        <select name="storeId" value={selected} onChange={(event) => setSelected(event.target.value)} required>
          <option value="">{!current ? "Loading stores…" : stores?.length ? "Choose a store" : "No stores available on this page"}</option>
          {stores?.map((store) => (
            <option key={store.id} value={store.id}>{store.name} ({store.slug}, ID {store.id})</option>
          ))}
        </select>
      </label>
      {store && (
        <div className="va-admin-store-selection" role="status">
          <RecordCell title={store.name || "Unavailable"} detail={`Store ${displayId(store.id)} · Tenant ${displayId(store.tenant_id)}`}
            leading={<span className="va-admin-symbol" data-tone="emerald"><Icon name="shop" /></span>} />
        </div>
      )}
      {current?.error && (
        <>
          <p className="va-admin-action-error" role="alert">{current.error.message}</p>
          {current.error.status !== 403 && (
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => move(page)}>Retry stores</button>
          )}
        </>
      )}
      <div className="va-admin-pagination">
        <button className="va-admin-button va-admin-button-outline" type="button" disabled={page === 1} onClick={() => move(page - 1)}><Icon name="chevron-left" /> Previous</button>
        <span className="va-admin-page-number" aria-live="polite">Store page {page}</span>
        <button
          className="va-admin-button va-admin-button-outline"
          type="button"
          disabled={!hasNextPage(page, current?.hasMore ?? stores?.length === PAGE_SIZE)}
          onClick={() => move(page + 1)}
        >
          Next <Icon name="chevron-right" />
        </button>
      </div>
    </>
  );
}
