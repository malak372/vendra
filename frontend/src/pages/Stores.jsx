import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import "../css/products-editorial.css";
import { listStores, storeArt } from "../api/vendra";

const PAGE_SIZE = 24;

// GET /api/stores?q=&page=&limit=
export default function Stores() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [stores, setStores] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Stores — Vendra";
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    listStores({ q: debounced, page: 1, limit })
      .then((res) => {
        if (cancelled) return;
        setStores(res.data);
        setTotal(res.total ?? res.data.length);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, limit]);

  return (
    <div className="vp-page">
      <section className="vp-banner">
        <div className="vp-banner-grid">
          <div>
            <span className="vp-kicker">
              <i className="bi bi-shop" /> VERIFIED STORES
            </span>
            <h1>
              Every boutique,
              <br />
              <em>one marketplace.</em>
            </h1>
            <p>Browse the stores selling on Vendra and explore their products.</p>
          </div>

          <div className="vp-search-wrap">
            <div className="vp-search-box">
              <i className="bi bi-search" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="Search stores..."
                aria-label="Search stores"
              />
            </div>
            <div className="vp-quick-stats">
              <span>
                Showing <strong>{stores.length}</strong> of {total} stores
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="vp-container" style={{ marginTop: 28 }}>
        {(loading && stores.length === 0) || error || (!loading && stores.length === 0) ? (
          <div className="vp-empty">
            <i className="bi bi-shop" />
            <h3>{loading ? "Loading stores..." : error ? "Could not load stores" : "No stores found"}</h3>
            {error && <p style={{ color: "#c0392b" }}>{error}</p>}
          </div>
        ) : (
          <div className="vp-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {stores.map((store) => (
              <motion.article
                key={store.id}
                className="vp-card"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
              >
                <div className="vp-card-media">
                  <Link to={`/products?store=${encodeURIComponent(store.slug)}`}>
                    <img src={store.logo_url || storeArt(store)} alt={store.name} loading="lazy" />
                  </Link>
                </div>
                <div className="vp-card-body">
                  <div className="vp-card-meta">
                    <span className="vp-store-pill">
                      <i className="bi bi-patch-check-fill" /> {store.top_category || "Marketplace"}
                    </span>
                    <span className="vp-rating">{store.currency}</span>
                  </div>
                  <h3 className="vp-card-title">
                    <Link to={`/products?store=${encodeURIComponent(store.slug)}`}>{store.name}</Link>
                  </h3>
                  <p className="vp-card-desc">
                    {store.product_count == null ? "Browse this store's products" : `${store.product_count} product${store.product_count === 1 ? "" : "s"} available`}
                  </p>
                  <div className="vp-card-footer">
                    <span />
                    <Link
                      to={`/products?store=${encodeURIComponent(store.slug)}`}
                      className="vp-add-btn"
                      style={{ textDecoration: "none" }}
                    >
                      <i className="bi bi-shop" /> Visit store
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}

        {stores.length > 0 && stores.length < total && (
          <div style={{ textAlign: "center", marginTop: 24 }}>
            <button
              type="button"
              className="vp-add-btn"
              disabled={loading}
              onClick={() => setLimit((l) => Math.min(100, l + PAGE_SIZE))}
            >
              {loading ? "Loading..." : `Load more (${stores.length} of ${total})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
