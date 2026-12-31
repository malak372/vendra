import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api/client";
import {
  addToCart,
  getStats,
  listCategories,
  listFeaturedStores,
  listProducts,
  listTrending,
  productArt,
  storeArt,
  toUiProduct
} from "../api/vendra";
import "../css/home-market.css";

// =========================================================
// Home — every section reads live data from the backend:
//   GET /api/stats, /api/catalog/categories, /api/catalog/trending,
//   GET /api/stores/featured, /api/stores/:slug/products
// =========================================================

const CATEGORY_ICONS = {
  apparel: "bi-handbag", baby: "bi-balloon-heart", beauty: "bi-flower1", books: "bi-book",
  electronics: "bi-headphones", footwear: "bi-person-walking", garden: "bi-tree", grocery: "bi-basket",
  home: "bi-lamp", jewelry: "bi-gem", sports: "bi-trophy", toys: "bi-puzzle"
};

const count = new Intl.NumberFormat("en-US");
const money = (v) => `$${Number(v || 0).toFixed(2).replace(/\.00$/, "")}`;
const withImage = (p) => ({ ...p, image: p.image || productArt(p) });

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [wall, setWall] = useState([]);
  const [trending, setTrending] = useState([]);
  const [shelves, setShelves] = useState([]);
  const [added, setAdded] = useState("");
  const [cartError, setCartError] = useState("");

  useEffect(() => {
    document.title = "Vendra — shop every store in one place";
    getStats().then(setStats).catch(() => {});
    listCategories().then(setCategories).catch(() => {});

    // Best sellers first; fall back to top-rated products when there are no sales yet
    listTrending(30)
      .then(async (rows) => (rows.length >= 8 ? rows : (await listProducts({ sort: "rating", limit: 30 })).data))
      .then((rows) => {
        // Products with a real photo go first, drawn pictures only fill the gaps
        const isReal = (p) => p.image && !p.image.startsWith("data:");
        const ordered = [...rows.filter(isReal), ...rows.filter((p) => !isReal(p))];
        setWall(ordered.slice(0, 8).map(withImage));
        const rest = ordered.slice(8);
        setTrending((rest.length >= 8 ? rest : ordered).slice(0, 8).map(withImage));
      })
      .catch(() => {});

    // Three stores, each with four of its own products
    listFeaturedStores(3)
      .then((stores) =>
        Promise.all(
          stores.map(async (s) => {
            try {
              const res = await request(`/stores/${encodeURIComponent(s.slug)}/products`, { query: { limit: 4 }, auth: false });
              const rows = (res.data || []).map((p) => withImage(toUiProduct({ ...p, store: { name: s.name, slug: s.slug, currency: s.currency } })));
              return { ...s, products: rows };
            } catch {
              return { ...s, products: [] };
            }
          })
        )
      )
      .then(setShelves)
      .catch(() => {});
  }, []);

  function search(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  }

  async function add(product) {
    setCartError("");
    try {
      await addToCart(product, 1);
      setAdded(product.id);
      setTimeout(() => setAdded(""), 1600);
    } catch (err) {
      setCartError(err.message);
      setTimeout(() => setCartError(""), 4000);
    }
  }

  const topCategories = [...categories].sort((a, b) => b.product_count - a.product_count);

  return (
    <main className="vh2">
      {/* ---------------- HERO ---------------- */}
      <section className="vh2-hero" aria-labelledby="vh2-title">
        <div className="vh2-hero-copy">
          <h1 id="vh2-title">Shop every store in town without leaving one page.</h1>
          <p className="vh2-lede">
            {stats
              ? `${count.format(stats.products)} products from ${count.format(stats.stores)} independent stores, with one account, one cart and order tracking in one place.`
              : "Products from independent stores, with one account, one cart and order tracking in one place."}
          </p>

          <form className="vh2-search" role="search" onSubmit={search}>
            <i className="bi bi-search" aria-hidden="true" />
            <label htmlFor="vh2-q" className="vh2-sr">Search products or stores</label>
            <input id="vh2-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “headphones”, “olive oil” or a store name" />
            <button type="submit">Search</button>
          </form>

          {topCategories.length > 0 && (
            <div className="vh2-quick" aria-label="Popular categories">
              <span>Popular:</span>
              {topCategories.slice(0, 5).map((c) => (
                <Link key={c.category} to={`/products?category=${encodeURIComponent(c.category)}`}>{c.category}</Link>
              ))}
            </div>
          )}
        </div>

        {/* The market wall: real products, each tagged with the store that sells it */}
        <div className="vh2-wall" aria-label="Products from different stores">
          {(wall.length ? wall : Array.from({ length: 8 }, (_, i) => ({ id: `s${i}` }))).map((p, i) => (
            <Link key={p.id} to={p.name ? `/product/${encodeURIComponent(p.id)}` : "/products"} className={`vh2-tile vh2-tile-${i}`} aria-label={p.name ? `${p.name} from ${p.store}` : "Loading product"}>
              {p.image ? <img src={p.image} alt="" loading={i < 3 ? "eager" : "lazy"} /> : <span className="vh2-tile-skeleton" />}
              {p.name && (
                <span className="vh2-tag">
                  <strong>{p.store}</strong>
                  <span>{money(p.price)}</span>
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------- CATEGORIES ---------------- */}
      {topCategories.length > 0 && (
        <section className="vh2-section vh2-cats" aria-labelledby="vh2-cats-title">
          <div className="vh2-head">
            <h2 id="vh2-cats-title">Browse by category</h2>
            <Link to="/products" className="vh2-more">All products</Link>
          </div>
          <ul className="vh2-cat-list">
            {topCategories.map((c) => (
              <li key={c.category}>
                <Link to={`/products?category=${encodeURIComponent(c.category)}`}>
                  <i className={`bi ${CATEGORY_ICONS[String(c.category).toLowerCase()] || "bi-tag"}`} aria-hidden="true" />
                  <span className="vh2-cat-name">{c.category}</span>
                  <span className="vh2-cat-count">{count.format(c.product_count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------- STORE SHELVES ---------------- */}
      <section className="vh2-section" aria-labelledby="vh2-shelves-title">
        <div className="vh2-head">
          <h2 id="vh2-shelves-title">Stores worth a visit</h2>
          <Link to="/stores" className="vh2-more">See all stores</Link>
        </div>

        <div className="vh2-shelves">
          {(shelves.length ? shelves : [0, 1, 2].map((i) => ({ id: `s${i}`, loading: true }))).map((s) => (
            <article key={s.id} className="vh2-shelf">
              {s.loading ? (
                <div className="vh2-shelf-info"><span className="vh2-line" /><span className="vh2-line short" /></div>
              ) : (
                <>
                  <div className="vh2-shelf-info">
                    <img className="vh2-store-mark" src={s.logo_url || storeArt(s)} alt="" />
                    <div>
                      <h3><Link to={`/products?store=${encodeURIComponent(s.slug)}`}>{s.name}</Link></h3>
                      <p>{[s.top_category, s.product_count != null ? `${count.format(s.product_count)} products` : null, s.currency].filter(Boolean).join(", ")}</p>
                    </div>
                    <Link className="vh2-btn-ghost" to={`/products?store=${encodeURIComponent(s.slug)}`}>Visit store</Link>
                  </div>
                  <ul className="vh2-shelf-row">
                    {s.products.map((p) => (
                      <li key={p.id}>
                        <Link to={`/product/${encodeURIComponent(p.id)}`}>
                          <span className="vh2-shelf-img"><img src={p.image} alt="" loading="lazy" /></span>
                          <span className="vh2-shelf-name">{p.name}</span>
                          <span className="vh2-shelf-price">{money(p.price)}</span>
                        </Link>
                      </li>
                    ))}
                    {s.products.length === 0 && <li className="vh2-empty">This store has no products yet.</li>}
                  </ul>
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* ---------------- TRENDING ---------------- */}
      <section className="vh2-section" id="catalog" aria-labelledby="vh2-trend-title">
        <div className="vh2-head">
          <h2 id="vh2-trend-title">What people are buying</h2>
          <Link to="/products?sort=rating" className="vh2-more">More products</Link>
        </div>
        <ul className="vh2-grid">
          {trending.map((p) => (
            <li key={p.id} className="vh2-card">
              <Link to={`/product/${encodeURIComponent(p.id)}`} className="vh2-card-img">
                <img src={p.image} alt="" loading="lazy" />
                {p.sale && <span className="vh2-sale">{p.discount}</span>}
              </Link>
              <div className="vh2-card-body">
                <Link to={`/products?store=${encodeURIComponent(p.storeSlug)}`} className="vh2-card-store">{p.store}</Link>
                <Link to={`/product/${encodeURIComponent(p.id)}`} className="vh2-card-name">{p.name}</Link>
                <div className="vh2-card-foot">
                  <span className="vh2-price">
                    {money(p.price)}
                    {p.oldPrice && <del>{money(p.oldPrice)}</del>}
                  </span>
                  <button type="button" className={`vh2-add${added === p.id ? " is-added" : ""}`} onClick={() => add(p)} aria-label={`Add ${p.name} to cart`}>
                    <i className={`bi ${added === p.id ? "bi-check-lg" : "bi-bag-plus"}`} aria-hidden="true" />
                    {added === p.id ? "Added" : "Add"}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {cartError && <p className="vh2-error" role="alert"><i className="bi bi-exclamation-circle" aria-hidden="true" /> {cartError}</p>}
      </section>

      {/* ---------------- HOW IT WORKS (a real sequence) ---------------- */}
      <section className="vh2-section vh2-how" id="how" aria-labelledby="vh2-how-title">
        <h2 id="vh2-how-title">How buying on Vendra works</h2>
        <ol className="vh2-steps">
          <li>
            <strong>Find it</strong>
            <p>Search across every store at once, or open one store and browse its shelves.</p>
          </li>
          <li>
            <strong>Add to cart</strong>
            <p>Your cart is saved to your account, so it is still there on your phone later.</p>
          </li>
          <li>
            <strong>Pay and follow it</strong>
            <p>Check out once, then watch the order move from packed to delivered in My Orders.</p>
          </li>
        </ol>
      </section>

      {/* ---------------- SELLERS ---------------- */}
      <section className="vh2-sell" aria-labelledby="vh2-sell-title">
        <div>
          <h2 id="vh2-sell-title">Have a shop? Sell it here.</h2>
          <p>Store owners get their own dashboard for products, stock, orders and sales.</p>
        </div>
        <Link to="/login" className="vh2-btn-accent">Store owner sign in</Link>
      </section>
    </main>
  );
}
