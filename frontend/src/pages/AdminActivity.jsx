import AdminList from "../components/admin/AdminList";
import { dateLabel, displayId } from "../components/admin/adminListData";

const columns = [
  { label: "Event ID", value: (event) => displayId(event.id) },
  { label: "Event type", value: (event) => event.event_type || "Unavailable" },
  { label: "Store ID", value: (event) => displayId(event.store_id) },
  { label: "Tenant ID", value: (event) => displayId(event.tenant_id) },
  { label: "Product ID", value: (event) => event.product_id === null ? "None" : displayId(event.product_id) },
  { label: "Order ID", value: (event) => event.order_id === null ? "None" : displayId(event.order_id) },
  { label: "Occurred (local time)", value: (event) => dateLabel(event.occurred_at) },
];

export default function AdminActivity() {
  return (
    <AdminList
      title="Activity"
      description="Marketplace events across all tenants."
      endpoint="/admin/events"
      columns={columns}
    />
  );
}
