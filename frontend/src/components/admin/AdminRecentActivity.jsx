import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../../api/client";
import { adminRead } from "./adminRead";
import { dateLabel, displayId, readAdminPage } from "./adminListData";
import { Feedback, Icon, RecordCell, TableSkeleton } from "./AdminUI";
import { eventTypes } from "./adminFilterFields";

const previewLimit = 3;

export function EventCell({ event, detail }) {
  const type = Object.hasOwn(eventTypes, event.event_type) ? eventTypes[event.event_type] : null;
  return <RecordCell title={type?.label || event.event_type || "Unavailable"} detail={detail}
    leading={<span className="va-admin-symbol va-admin-event-icon" data-tone={type?.tone}><Icon name={type?.icon || "activity"} /></span>} />;
}

export default function AdminRecentActivity() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    adminRead(controller.signal, () =>
      request("/admin/events", { query: { page: 1, limit: previewLimit }, signal: controller.signal }))
      .then((response) => {
        if (!controller.signal.aborted) setResult({ attempt, events: readAdminPage(response, 1, previewLimit) });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ attempt, error });
      });
    return () => controller.abort();
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;

  return (
    <section className="va-admin-panel va-admin-recent" aria-labelledby="admin-recent-title">
      <div className="va-admin-recent-header">
        <h2 id="admin-recent-title" className="va-admin-detail-heading">Recent activity</h2>
        <Link className="va-admin-text-link" to="/admin/activity">View activity <Icon name="arrow-up-right" /></Link>
      </div>
      {!current ? <TableSkeleton label="Loading recent activity" rows={3} /> : current.error ? (
        <Feedback error title="Recent activity unavailable" message={current.error.message}>
          {current.error.status !== 403 && (
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => setAttempt(attempt + 1)}>Retry</button>
          )}
        </Feedback>
      ) : current.events.length === 0 ? <Feedback icon="activity" title="No activity recorded" /> : (
        <ul className="va-admin-recent-events">
          {current.events.map((event) => (
            <li key={event.id}>
              <EventCell event={event} detail={`Store ${displayId(event.store_id)} · Tenant ${displayId(event.tenant_id)}`} />
              <span>{dateLabel(event.occurred_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
