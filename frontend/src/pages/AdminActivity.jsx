import AdminList from "../components/admin/AdminList";
import { EventCell } from "../components/admin/AdminRecentActivity";
import { dateLabel, displayId } from "../components/admin/adminListData";
import { activityFilters } from "../components/admin/adminFilterFields";

const columns = [
  { label: "Event", value: (event) => <EventCell event={event} detail={`Event ID ${displayId(event.id)}`} /> },
  { label: "Occurred (local time)", value: (event) => dateLabel(event.occurred_at) },
  { label: "Store ID", value: (event) => <span className="va-admin-code">{displayId(event.store_id)}</span> },
  { label: "Tenant ID", value: (event) => <span className="va-admin-code">{displayId(event.tenant_id)}</span> },
  { label: "Product ID", value: (event) => event.product_id === null ? <span className="va-admin-muted">None</span> : displayId(event.product_id) },
  { label: "Order ID", value: (event) => event.order_id === null ? <span className="va-admin-muted">None</span> : displayId(event.order_id) },
];

export default function AdminActivity() {
  return (
    <AdminList
      title="Activity"
      description="Marketplace events across all tenants. Administrator security logs are separate."
      endpoint="/admin/events"
      columns={columns}
      filters={activityFilters}
      filterNote="An exact event ID is the fastest lookup. Broad event filters may hit the database time limit."
    />
  );
}
