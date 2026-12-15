import AdminList from "../components/admin/AdminList";
import { activeLabel, amountLabel, dateLabel, displayId } from "../components/admin/adminListData";

const productFilters = [
  { name: "q", label: "Title or SKU starts with", type: "search", maxLength: 100 },
  { name: "store_id", label: "Store ID", inputMode: "numeric", pattern: "[0-9]+", maxLength: 10 },
  { name: "category", label: "Category", maxLength: 60 },
  { name: "is_active", label: "Status", options: [["", "All products"], ["true", "Active"], ["false", "Inactive"]] },
];
const productColumns = [
  { label: "Product ID", value: (product) => displayId(product.id) },
  { label: "Title", value: (product) => product.title || "Unavailable" },
  { label: "SKU", value: (product) => product.sku || "Unavailable" },
  { label: "Category", value: (product) => product.category || "Unavailable" },
  { label: "Store", value: (product) => product.store_name || "Unavailable" },
  { label: "Store ID", value: (product) => displayId(product.store_id) },
  { label: "Tenant ID", value: (product) => displayId(product.tenant_id) },
  { label: "Price", value: (product) => amountLabel(product.price, product.currency) },
  { label: "Previous price", value: (product) => product.old_price === null ? "None" : amountLabel(product.old_price, product.currency) },
  { label: "Stock quantity", value: (product) => product.stock_qty ?? "Unavailable" },
  { label: "Status", value: (product) => activeLabel(product.is_active) },
  { label: "Created (local time)", value: (product) => dateLabel(product.created_at) },
];

export default function AdminProducts() {
  return (
    <AdminList
      title="Products"
      description="Active and inactive inventory across all tenants."
      endpoint="/admin/products"
      columns={productColumns}
      filters={productFilters}
    />
  );
}
