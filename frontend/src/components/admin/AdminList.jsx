import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../../api/client";
import { PAGE_SIZE, filterRows, hasNextPage, readAdminPage } from "./adminListData";

export default function AdminList({ title, description, endpoint, columns, searchFields, filters, backTo, embedded, actions, refreshKey }) {
  const [{ page, attempt, query }, setRequest] = useState({ page: 1, attempt: 0, query: {} });
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request(endpoint, { query: { ...query, page, limit: PAGE_SIZE }, signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        const rows = readAdminPage(response, page);
        setResult({ endpoint, attempt, refreshKey, rows, hasMore: response.has_more ?? rows.length === PAGE_SIZE });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ endpoint, attempt, refreshKey, error });
      });
    return () => controller.abort();
  }, [endpoint, page, attempt, query, refreshKey]);

  const current = result?.endpoint === endpoint && result.attempt === attempt && result.refreshKey === refreshKey ? result : null;
  const { rows, error, hasMore } = current ?? {};
  const visibleRows = rows && searchFields ? filterRows(rows, searchFields, search) : rows;
  const canGoNext = hasNextPage(page, Boolean(hasMore));
  const forbidden = error?.status === 403;

  function loadPage(nextPage) {
    setRequest((previous) => ({ ...previous, page: nextPage, attempt: previous.attempt + 1 }));
  }

  function applyFilters(query) {
    setRequest((previous) => ({ page: 1, attempt: previous.attempt + 1, query }));
  }

  const titleId = embedded ? "admin-embedded-list-title" : "admin-list-title";

  return (
    <section aria-labelledby={titleId}>
      {backTo && <Link className="va-admin-text-link va-admin-back" to={backTo.path}>{backTo.label}</Link>}
      {embedded ? <h2 className="va-admin-detail-heading" id={titleId}>{title}</h2> : (
        <div className="va-admin-dashboard-heading">
          <h1 id={titleId}>{title}</h1>
          <p>{description}</p>
        </div>
      )}

      <div className="va-admin-panel va-admin-list">
        {!forbidden && error?.status !== 404 && actions}
        {filters && (
          <form
            className="va-admin-filters"
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters(Object.fromEntries(new FormData(event.currentTarget)));
            }}
            onReset={() => applyFilters({})}
          >
            {filters.map(({ name, label, options, ...attributes }) => (
              <label className="va-admin-list-search" key={name}>
                {label}
                {options ? (
                  <select name={name} {...attributes}>
                    {options.map(([value, text]) => <option value={value} key={value}>{text}</option>)}
                  </select>
                ) : <input name={name} {...attributes} />}
              </label>
            ))}
            <div className="va-admin-filter-actions">
              <button className="va-admin-button" type="submit">Apply filters</button>
              <button className="va-admin-button va-admin-button-outline" type="reset">Clear</button>
            </div>
          </form>
        )}
        {searchFields && (
          <label className="va-admin-list-search">
            Search this page
            <input
              type="search"
              placeholder="Name, slug, currency or ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        )}

        {!current ? (
          <p className="va-admin-list-message" role="status">Loading page {page}…</p>
        ) : error ? (
          <div className="va-admin-feedback">
            <div role="alert">
              <h2>{forbidden ? "Access denied" : "Data unavailable"}</h2>
              <p>{forbidden ? "This account does not have permission to view this page." : error.message}</p>
            </div>
            {!forbidden && (
              <button className="va-admin-button" type="button" onClick={() => loadPage(page)}>Retry</button>
            )}
          </div>
        ) : visibleRows.length === 0 ? (
          <p className="va-admin-list-message" role="status">
            {rows.length > 0
              ? "No records on this page match your search."
              : page === 1 ? "No records found." : "No more records found."}
          </p>
        ) : (
          <div className="va-admin-table-scroll" role="region" aria-label={`${title} table`} tabIndex={0}>
            <table className="va-admin-table" aria-labelledby={titleId}>
              <thead>
                <tr>
                  {columns.map(({ label }) => <th key={label} scope="col">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
                  <tr key={row.id == null ? `missing-${index}` : String(row.id)}>
                    {columns.map(({ label, value }) => <td key={label}>{value(row)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!forbidden && (rows?.length > 0 || page > 1) && (
          <nav className="va-admin-pagination" aria-label={`${title} pagination`}>
            <button
              className="va-admin-button va-admin-button-outline"
              type="button"
              disabled={page === 1}
              onClick={() => loadPage(page - 1)}
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
              Previous
            </button>
            <span aria-live="polite">Page {page}</span>
            <button
              className="va-admin-button va-admin-button-outline"
              type="button"
              disabled={!canGoNext}
              onClick={() => loadPage(page + 1)}
            >
              Next
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </nav>
        )}
        {hasMore && !canGoNext && (
          <p className="va-admin-list-message" role="status">This page has reached the API pagination limit.</p>
        )}
      </div>
    </section>
  );
}
