import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  adjustStock, createProduct, fmtCount, fmtMoney, listMyProducts, setStock, stockTone, updateProduct
} from "../../api/merchant";
import { productArt } from "../../api/productArt";
import AdminActionDialog from "../../components/admin/AdminActionDialog";
import { Badge, Feedback, Icon, PageHeading, TableSkeleton } from "../../components/admin/AdminUI";

const PAGE_SIZE = 20;
const STOCK_FILTERS = [
  { id: "all", label: "All" },
  { id: "in", label: "In stock" },
  { id: "low", label: "Low (1–5)" },
  { id: "out", label: "Out of stock" }
];

// mode="products"  -> catalogue management (add / edit / activate)
// mode="inventory" -> stock levels first (adjust / set quantities)
export default function MerchantProducts({ mode = "products" }) {
  const inventory = mode === "inventory";
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const stock = params.get("stock") || "all";
  const status = params.get("status") || "all";
  const category = params.get("category") || "";
  const sort = params.get("sort") || (inventory ? "stock_asc" : "newest");
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [search, setSearch] = useState(q);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState(params.get("new") === "1" ? { type: "create" } : null);
  const [busy, setBusy] = useState({});
  const [notice, setNotice] = useState(null);

  const query = useMemo(() => ({ q, stock, status, category, sort, page, limit: PAGE_SIZE }), [q, stock, status, category, sort, page]);

  useEffect(() => {
    const t = setTimeout(() => { if (search !== q) update({ q: search, page: "" }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    listMyProducts(query, controller.signal)
      .then((data) => setResult({ data, key: JSON.stringify(query) }))
      .catch((error) => !controller.signal.aborted && setResult({ error, key: JSON.stringify(query) }));
    return () => controller.abort();
  }, [query, attempt]);

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete("new");
    setParams(next, { preventScrollReset: true });
  }

  function flash(text, tone = "emerald") {
    setNotice({ text, tone });
    setTimeout(() => setNotice(null), 3500);
  }

  function replaceRow(row) {
    setResult((r) => r?.data ? { ...r, data: { ...r.data, data: r.data.data.map((p) => (p.id === row.id ? row : p)) } } : r);
  }

  async function run(id, action, message) {
    setBusy((b) => ({ ...b, [id]: true }));
    try {
      const res = await action();
      replaceRow(res.data);
      if (message) flash(message(res.data));
    } catch (error) {
      flash(error.message, "red");
    } finally {
      setBusy((b) => ({ ...b, [id]: false }));
    }
  }

  const loading = !result || result.key !== JSON.stringify(query);
  const rows = result?.data?.data ?? [];
  const total = result?.data?.total ?? 0;
  const categories = result?.data?.categories ?? [];
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section aria-labelledby="merchant-products-title">
      <PageHeading id="merchant-products-title"
        title={inventory ? "Inventory" : "Products"}
        description={inventory
          ? "Keep stock levels right. Changes are saved instantly and can never go below zero."
          : "Add products, edit prices and details, and choose what shoppers can see."}>
        {!inventory && (
          <button className="va-admin-button" type="button" onClick={() => setDialog({ type: "create" })}>
            <Icon name="plus-lg" /> Add product
          </button>
        )}
      </PageHeading>

      <div className="va-admin-panel va-admin-list">
        <div className="vm-toolbar">
          <label className="va-admin-list-search vm-search">
            <span className="va-admin-sr-only">Search products</span>
            <span className="va-admin-input-wrap">
              <Icon name="search" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU…" />
            </span>
          </label>

          <div className="vm-segmented" role="group" aria-label="Stock filter">
            {STOCK_FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={stock === f.id} onClick={() => update({ stock: f.id === "all" ? "" : f.id, page: "" })}>
                {f.label}
              </button>
            ))}
          </div>

          <label className="va-admin-list-search vm-select">
            <span className="va-admin-sr-only">Category</span>
            <select value={category} onChange={(e) => update({ category: e.target.value, page: "" })}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.count})</option>)}
            </select>
          </label>

          {!inventory && (
            <label className="va-admin-list-search vm-select">
              <span className="va-admin-sr-only">Visibility</span>
              <select value={status} onChange={(e) => update({ status: e.target.value === "all" ? "" : e.target.value, page: "" })}>
                <option value="all">Visible & hidden</option>
                <option value="active">Visible only</option>
                <option value="inactive">Hidden only</option>
              </select>
            </label>
          )}

          <label className="va-admin-list-search vm-select">
            <span className="va-admin-sr-only">Sort</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value, page: "" })}>
              <option value="newest">Newest first</option>
              <option value="stock_asc">Stock: low to high</option>
              <option value="stock_desc">Stock: high to low</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="title">Name A–Z</option>
            </select>
          </label>
        </div>

        {result?.error && !loading ? (
          <Feedback error title="Products unavailable" message={result.error.message}>
            <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => setAttempt((a) => a + 1)}><Icon name="arrow-clockwise" /> Retry</button>
          </Feedback>
        ) : loading && !result?.data ? (
          <TableSkeleton label="Loading products" withHeader />
        ) : rows.length === 0 ? (
          <Feedback icon="inbox" title="No products found" message={q || stock !== "all" || category ? "Try another search or remove a filter." : "Add your first product to start selling."} />
        ) : (
          <div className="va-admin-table-scroll" role="region" aria-label="Products table" tabIndex={0} aria-busy={loading}>
            <table className="va-admin-table vm-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Category</th>
                  <th scope="col" data-align="end">Price</th>
                  <th scope="col">{inventory ? "Stock level" : "Stock"}</th>
                  {inventory ? <th scope="col">Adjust</th> : <th scope="col">Visible</th>}
                  <th scope="col" data-align="end"><span className="va-admin-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className={p.is_active ? "" : "vm-row-muted"}>
                    <td>
                      <div className="va-admin-record">
                        <img className="va-admin-thumbnail" src={p.image_url || productArt({ id: p.id, title: p.title, category: p.category, description: p.description })} alt="" loading="lazy" />
                        <div><strong>{p.title}</strong><small>{p.sku}</small></div>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td data-align="end">
                      {fmtMoney(p.price)}
                      {p.old_price && <small className="vm-old-price">{fmtMoney(p.old_price)}</small>}
                    </td>
                    <td>
                      <Badge tone={stockTone(p.stock_qty)} dot>
                        {p.stock_qty === 0 ? "Out of stock" : `${fmtCount(p.stock_qty)} in stock`}
                      </Badge>
                    </td>
                    {inventory ? (
                      <td>
                        <StockStepper key={p.stock_qty} product={p} busy={busy[p.id]}
                          onAdjust={(delta) => run(p.id, () => adjustStock(p.id, delta), (row) => `${row.title}: ${row.stock_qty} in stock`)}
                          onSet={(value) => run(p.id, () => setStock(p.id, value), (row) => `${row.title}: stock set to ${row.stock_qty}`)} />
                      </td>
                    ) : (
                      <td>
                        <label className="vm-switch">
                          <input type="checkbox" checked={p.is_active} disabled={busy[p.id]}
                            onChange={(e) => run(p.id, () => updateProduct(p.id, { isActive: e.target.checked }),
                              (row) => `${row.title} is now ${row.is_active ? "visible to shoppers" : "hidden"}`)} />
                          <span aria-hidden="true" />
                          <span className="va-admin-sr-only">Visible to shoppers</span>
                        </label>
                      </td>
                    )}
                    <td data-align="end">
                      <button className="va-admin-button va-admin-button-outline vm-small" type="button" onClick={() => setDialog({ type: "edit", product: p })}>
                        <Icon name="pencil" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <nav className="va-admin-pagination" aria-label="Products pagination">
            <span className="va-admin-page-summary">{fmtCount(total)} product{total === 1 ? "" : "s"}</span>
            <button className="va-admin-button va-admin-button-outline" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
              <Icon name="chevron-left" /> Previous
            </button>
            <span className="va-admin-page-number">Page {page} of {pages}</span>
            <button className="va-admin-button va-admin-button-outline" type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>
              Next <Icon name="chevron-right" />
            </button>
          </nav>
        )}
      </div>

      {dialog && (
        <ProductDialog
          product={dialog.product}
          categories={categories.map((c) => c.category)}
          onDismiss={() => { setDialog(null); update({}); }}
          onSuccess={(message) => { setDialog(null); flash(message); setAttempt((a) => a + 1); }}
        />
      )}

      {notice && <div className="vm-toast" data-tone={notice.tone} role="status"><Icon name={notice.tone === "red" ? "exclamation-circle" : "check-circle"} /> {notice.text}</div>}
    </section>
  );
}

function StockStepper({ product, busy, onAdjust, onSet }) {
  const [value, setValue] = useState(String(product.stock_qty));
  const changed = value !== String(product.stock_qty) && /^\d+$/.test(value);
  return (
    <div className="vm-stepper" aria-busy={busy}>
      <button type="button" aria-label={`Remove one ${product.title}`} disabled={busy || product.stock_qty === 0} onClick={() => onAdjust(-1)}><Icon name="dash" /></button>
      <input aria-label={`Stock for ${product.title}`} inputMode="numeric" value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
        onKeyDown={(e) => { if (e.key === "Enter" && changed) onSet(Number(value)); }} />
      <button type="button" aria-label={`Add one ${product.title}`} disabled={busy} onClick={() => onAdjust(1)}><Icon name="plus" /></button>
      <button type="button" className="vm-step-wide" disabled={busy} onClick={() => onAdjust(10)}>+10</button>
      {changed && <button type="button" className="vm-step-save" disabled={busy} onClick={() => onSet(Number(value))}>Save</button>}
    </div>
  );
}

function ProductDialog({ product, categories, onDismiss, onSuccess }) {
  const editing = Boolean(product);
  async function submit(fields) {
    const text = (name) => String(fields.get(name) ?? "").trim();
    const body = {
      title: text("title"),
      sku: text("sku"),
      category: text("category"),
      price: text("price"),
      old_price: text("old_price") || (editing ? null : undefined),
      stockQty: Number(text("stockQty") || 0),
      description: text("description") || (editing ? null : undefined),
      image_url: text("image_url") || (editing ? null : undefined),
      isActive: fields.get("isActive") === "on"
    };
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(body.price)) throw new Error("Price must be a number like 19.99");
    if (body.old_price && !/^\d{1,8}(\.\d{1,2})?$/.test(body.old_price)) throw new Error("Old price must be a number like 24.99");
    if (editing) {
      await updateProduct(product.id, body);
      return `${body.title} was updated.`;
    }
    await createProduct(body);
    return `${body.title} was added to your store.`;
  }

  return (
    <AdminActionDialog
      title={editing ? `Edit ${product.title}` : "Add a product"}
      prompt={editing ? `SKU ${product.sku}` : "Shoppers will see it as soon as it is visible and in stock."}
      icon={editing ? "pencil-square" : "bag-plus"}
      submitLabel={editing ? "Save changes" : "Add product"}
      submit={submit}
      onDismiss={onDismiss}
      onSuccess={onSuccess}
    >
      <div className="vm-form-grid">
        <label className="va-admin-list-search vm-span-2">Name<input name="title" required maxLength={200} defaultValue={product?.title} /></label>
        <label className="va-admin-list-search">SKU<input name="sku" required maxLength={40} defaultValue={product?.sku} /></label>
        <label className="va-admin-list-search">Category
          <input name="category" required maxLength={60} list="vm-categories" defaultValue={product?.category} />
          <datalist id="vm-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="va-admin-list-search">Price ($)<input name="price" required inputMode="decimal" defaultValue={product?.price} placeholder="19.99" /></label>
        <label className="va-admin-list-search">Old price ($) <small>optional, shows a sale</small><input name="old_price" inputMode="decimal" defaultValue={product?.old_price ?? ""} placeholder="24.99" /></label>
        <label className="va-admin-list-search">Stock<input name="stockQty" required inputMode="numeric" pattern="\d+" defaultValue={product?.stock_qty ?? 0} /></label>
        <label className="va-admin-list-search">Image URL <small>optional</small><input name="image_url" type="url" maxLength={2048} defaultValue={product?.image_url ?? ""} placeholder="https://…" /></label>
        <label className="va-admin-list-search vm-span-2">Description<textarea name="description" rows={3} maxLength={10000} defaultValue={product?.description ?? ""} /></label>
        <label className="vm-check vm-span-2"><input type="checkbox" name="isActive" defaultChecked={product ? product.is_active : true} /> Visible to shoppers</label>
      </div>
    </AdminActionDialog>
  );
}
