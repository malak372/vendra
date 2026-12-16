import AdminList from "../components/admin/AdminList";
import { Badge, Icon, RecordCell } from "../components/admin/AdminUI";
import { displayId } from "../components/admin/adminListData";
import { storeFilters } from "../components/admin/adminFilterFields";

const columns = [
  { label: "Store", value: (store) => <RecordCell title={store.name || "Unavailable"} detail={store.slug || "Slug unavailable"}
    leading={<span className="va-admin-symbol" data-tone="emerald"><Icon name="shop" /></span>} /> },
  { label: "Store ID", value: (store) => <span className="va-admin-code">{displayId(store.id)}</span> },
  { label: "Tenant ID", value: (store) => <Badge icon="buildings">{displayId(store.tenant_id)}</Badge> },
  { label: "Currency", value: (store) => <Badge tone="blue">{store.currency || "Unavailable"}</Badge> },
];

export default function AdminStores() {
  return (
    <AdminList
      title="Stores"
      description="Stores across all tenants."
      endpoint="/admin/stores"
      columns={columns}
      filters={storeFilters}
    />
  );
}
