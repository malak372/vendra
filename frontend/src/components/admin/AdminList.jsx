import { useEffect, useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { request } from "../../api/client";
import { adminRead } from "./adminRead";
import AdminFilters from "./AdminFilters";
import { PAGE_SIZE, hasNextPage, readAdminPage } from "./adminListData";
import { Feedback, Icon, PageHeading, TableSkeleton } from "./AdminUI";

export default function AdminList({ title, description, endpoint, columns, filters, filterNote, backTo, embedded, actions, refreshKey }) {
  const [urlParams, setUrlParams] = useSearchParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const titleId = useId();
  const urlPage = urlParams.get("page");
  const requestedPage = Number(urlPage);
  const page = urlPage && /^[1-9][0-9]*$/.test(urlPage) && hasNextPage(requestedPage - 1, true) ? requestedPage : 1;
  const query = useMemo(() => Object.fromEntries((filters ?? [])
    .map(({ name }) => [name, urlParams.get(name)?.trim()]).filter(([, value]) => value)), [filters, urlParams]);
  const requestKey = JSON.stringify([endpoint, page, attempt, refreshKey, query]);

  useEffect(() => {
    const controller = new AbortController();
    adminRead(controller.signal, () =>
      request(endpoint, { query: { ...query, page, limit: PAGE_SIZE }, signal: controller.signal }))
      .then((response) => {
        if (controller.signal.aborted) return;
        const rows = readAdminPage(response, page);
        setResult({ key: requestKey, rows, hasMore: response.has_more ?? rows.length === PAGE_SIZE });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, error });
      });
    return () => controller.abort();
  }, [endpoint, page, query, requestKey]);

  const current = result?.key === requestKey ? result : null;
  const { rows, error, hasMore } = current ?? {};
  const canGoNext = hasNextPage(page, Boolean(hasMore));
  const forbidden = error?.status === 403;

  function loadPage(nextPage) {
    const next = new URLSearchParams(query);
    if (nextPage > 1) next.set("page", String(nextPage));
    setUrlParams(next, { preventScrollReset: true });
  }

  return (
    <section aria-labelledby={titleId}>
      {backTo && <Link className="va-admin-text-link va-admin-back" to={backTo.path}><Icon name="arrow-left" />{backTo.label}</Link>}
      {embedded ? <h2 className="va-admin-detail-heading" id={titleId}>{title}</h2> : <PageHeading id={titleId} title={title} description={description} />}

      <div className="va-admin-panel va-admin-list">
        {!forbidden && error?.status !== 404 && actions}
        {filters && <AdminFilters fields={filters} values={query} note={filterNote}
          onApply={(values) => setUrlParams(values, { preventScrollReset: true })} />}

        {!current ? (
          <TableSkeleton label={`Loading ${title.toLowerCase()}, page ${page}`} withHeader />
        ) : error ? (
          <Feedback error title={forbidden ? "Access denied" : "Data unavailable"}
            message={forbidden ? "This account does not have permission to view this page." : error.message}>
            {!forbidden && (
              <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => setAttempt((value) => value + 1)}><Icon name="arrow-clockwise" /> Retry</button>
            )}
          </Feedback>
        ) : rows.length === 0 ? (
          <Feedback icon="inbox" title={page > 1 && rows.length === 0 ? "No more records" : "No records found"}
            message={Object.keys(query).some((name) => name !== "sort") ? "Try a different search or remove a filter." : undefined} />
        ) : (
          <div className="va-admin-table-scroll" role="region" aria-label={`${title} table`} tabIndex={0}>
            <table className="va-admin-table" aria-labelledby={titleId}>
              <thead>
                <tr>
                  {columns.map(({ label, align }) => <th key={label} scope="col" data-align={align}>{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id == null ? `missing-${index}` : String(row.id)}>
                    {columns.map(({ label, value, align }) => <td key={label} data-align={align}>{value(row)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!forbidden && (rows?.length > 0 || page > 1) && (
          <nav className="va-admin-pagination" aria-label={`${title} pagination`}>
            <span className="va-admin-page-summary">{rows ? `${rows.length} on this page` : ""}</span>
            <button
              className="va-admin-button va-admin-button-outline"
              type="button"
              disabled={page === 1}
              onClick={() => loadPage(page - 1)}
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
              Previous
            </button>
            <span className="va-admin-page-number" aria-live="polite">Page {page}</span>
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
