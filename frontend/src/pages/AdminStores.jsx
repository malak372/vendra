import { Link } from "react-router-dom";
import AdminList from "../components/admin/AdminList";
import { Badge, Icon, RecordCell } from "../components/admin/AdminUI";
import { displayId } from "../components/admin/adminListData";
import { storeFilters } from "../components/admin/adminFilterFields";

function AssignedMerchants({ store }) {
  const { merchant_count: count, merchants } = store;
  if (!Number.isSafeInteger(count) || count < 0 || !Array.isArray(merchants)) return "Unavailable";
  if (count === 0) return <span className="va-admin-muted">Unassigned</span>;
  return (
    <div className="va-admin-assigned">
      {merchants.map((email) => <span key={email}>{email}</span>)}
      <Link className="va-admin-text-link" to={`/admin/merchants?store_id=${store.id}&tenant_id=${store.tenant_id}`}
        aria-label={`View ${count} assigned ${count === 1 ? "merchant" : "merchants"} for store ${store.id}`}>
        View {count === 1 ? "merchant" : `all ${count} merchants`} <Icon name="arrow-up-right" />
      </Link>
    </div>
  );
}

const columns = [
  { label: "Store", value: (store) => <RecordCell title={store.name || "Unavailable"} detail={store.slug || "Slug unavailable"}
    leading={<span className="va-admin-symbol" data-tone="emerald"><Icon name="shop" /></span>} /> },
  { label: "Store ID", value: (store) => <span className="va-admin-code">{displayId(store.id)}</span> },
  { label: "Tenant ID", value: (store) => <Badge icon="buildings">{displayId(store.tenant_id)}</Badge> },
  { label: "Currency", value: (store) => <Badge tone="blue">{store.currency || "Unavailable"}</Badge> },
  { label: "Assigned merchants", value: (store) => <AssignedMerchants store={store} /> },
];

export default function AdminStores() {
  return (
    <AdminList
      title="Stores"
      description="Stores across all tenants. Store activation status and controls are unavailable."
      endpoint="/admin/stores"
      columns={columns}
      filters={storeFilters}
    />
  );
}
