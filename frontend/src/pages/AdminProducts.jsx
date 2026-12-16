import { useState } from "react";
import AdminList from "../components/admin/AdminList";
import AdminIllustration from "../components/admin/AdminIllustration";
import { ActiveBadge, Badge, RecordCell } from "../components/admin/AdminUI";
import { amountLabel, dateLabel, displayId } from "../components/admin/adminListData";
import { productFilters } from "../components/admin/adminFilterFields";

const LOW_STOCK_LIMIT = 5;

function imageSource(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.origin);
    // Only load same-origin static image assets in the administrative workspace.
    if (url.origin === window.location.origin && /^\/images\/[\w/-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(url.pathname)) {
      return url.pathname;
    }
  } catch {
    return null;
  }
  return null;
}

function ProductThumbnail({ source }) {
  const [failed, setFailed] = useState(false);
  const showImage = source && !failed;
  return <span className="va-admin-thumbnail" data-tone={showImage ? "neutral" : "violet"} aria-hidden="true">
    {showImage
      ? <img src={source} alt="" width="46" height="46" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      : <AdminIllustration name="products" />}
  </span>;
}

function ProductCell({ product }) {
  const source = imageSource(product.image_url);
  return <RecordCell title={product.title || "Unavailable"} detail={`SKU ${product.sku || "unavailable"}`}
    leading={<ProductThumbnail key={source} source={source} />} />;
}

function Stock({ quantity }) {
  if (!Number.isInteger(quantity)) return "Unavailable";
  if (quantity <= 0) return <Badge tone="red" dot>Out of stock{quantity < 0 ? ` · ${quantity}` : ""}</Badge>;
  if (quantity > 0 && quantity <= LOW_STOCK_LIMIT) return <Badge tone="orange" dot>Low stock · {quantity}</Badge>;
  return <span className="va-admin-numeric">{quantity}</span>;
}

const productColumns = [
  { label: "Product", value: (product) => <ProductCell product={product} /> },
  { label: "Category", value: (product) => <Badge>{product.category || "Unavailable"}</Badge> },
  { label: "Store", value: (product) => <RecordCell title={product.store_name || "Unavailable"}
    detail={`Store ${displayId(product.store_id)} · Tenant ${displayId(product.tenant_id)}`} /> },
  { label: "Price", align: "end", value: (product) => amountLabel(product.price, product.currency) },
  { label: "Stock", value: (product) => <Stock quantity={product.stock_qty} /> },
  { label: "Status", value: (product) => <ActiveBadge value={product.is_active} /> },
  { label: "Product ID", value: (product) => <span className="va-admin-code">{displayId(product.id)}</span> },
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
