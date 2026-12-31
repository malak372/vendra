import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { updateMyStore } from "../../api/merchant";
import { storeArt } from "../../api/productArt";
import { Icon, PageHeading } from "../../components/admin/AdminUI";

// PATCH /api/merchant/store {name, logo_url}
export default function MerchantStore() {
  const { store } = useOutletContext();
  const [name, setName] = useState(store.name);
  const [logo, setLogo] = useState(store.logo_url || "");
  const [state, setState] = useState({});

  async function save(e) {
    e.preventDefault();
    setState({ saving: true });
    try {
      await updateMyStore({ name: name.trim(), logo_url: logo.trim() || null });
      setState({ message: "Store profile saved." });
      window.dispatchEvent(new Event("vendra-merchant-refresh")); // reload the store name in the sidebar
    } catch (err) {
      setState({ error: err.message });
    }
  }

  return (
    <section aria-labelledby="merchant-store-title">
      <PageHeading id="merchant-store-title" title="Store profile" description="How your store appears to shoppers on Vendra." />
      <div className="va-admin-settings-grid">
        <form className="va-admin-panel vm-panel vm-form" onSubmit={save}>
          <label className="va-admin-list-search">Store name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
          </label>
          <label className="va-admin-list-search">Logo URL <small>optional — leave empty to use your initials</small>
            <input type="url" value={logo} onChange={(e) => setLogo(e.target.value)} maxLength={2048} placeholder="https://…" />
          </label>
          <dl className="vm-order-meta">
            <div><dt>Store address</dt><dd>/{store.slug}</dd></div>
            <div><dt>Currency</dt><dd>{store.currency}</dd></div>
            <div><dt>Tenant</dt><dd>#{store.tenant_id}</dd></div>
          </dl>
          {state.error && <p className="va-admin-action-error" role="alert"><Icon name="exclamation-circle" /> {state.error}</p>}
          {state.message && <p className="vm-success" role="status"><Icon name="check-circle" /> {state.message}</p>}
          <div>
            <button className="va-admin-button" type="submit" disabled={state.saving}>{state.saving ? "Saving…" : "Save profile"}</button>
          </div>
        </form>

        <div className="va-admin-panel vm-panel vm-store-preview">
          <p className="vm-preview-label">Preview</p>
          <img src={logo || storeArt({ id: store.id, name })} alt="" />
          <strong>{name || "Store name"}</strong>
          <Link className="va-admin-text-link" to={`/products?store=${encodeURIComponent(store.slug)}`} target="_blank" rel="noreferrer">
            Open my store page <Icon name="box-arrow-up-right" />
          </Link>
        </div>
      </div>
    </section>
  );
}
