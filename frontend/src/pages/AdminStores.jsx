import AdminList from "../components/admin/AdminList";
import { displayId } from "../components/admin/adminListData";

const columns = [
  { label: "Store ID", value: (store) => displayId(store.id) },
  { label: "Name", value: (store) => store.name || "Unavailable" },
  { label: "Slug", value: (store) => store.slug || "Unavailable" },
  { label: "Tenant ID", value: (store) => displayId(store.tenant_id) },
  { label: "Currency", value: (store) => store.currency || "Unavailable" },
];

export default function AdminStores() {
  return (
    <AdminList
      title="Stores"
      description="Stores across all tenants."
      endpoint="/admin/stores"
      columns={columns}
      searchFields={["id", "name", "slug", "tenant_id", "currency"]}
    />
  );
}
