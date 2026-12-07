import { useEffect, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import {
  productArt,
  getStats,
  listFeaturedStores,
  listProducts,
  listTrending
} from "../api/vendra";
import FloatingCart3D from "../components/FloatingCart3D";
import PaymentCard3D from "../components/PaymentCard3D";
import "../css/home-cinematic.css";

// Shown until the backend answers (and if it is offline)
const DEMO_STOPS = [
  {
    storeNumber: "STORE 01",
    storeName: "SoundHub",
    department: "Audio & Electronics",
    name: "Wireless Headphones",
    image: "/images/headPhone.png",
    price: 79,
    oldPrice: 99,
    desc: "Studio-grade wireless acoustics with active noise isolation and 40-hour battery life.",
    reverse: false,
  },
  {
    storeNumber: "STORE 02",
    storeName: "Timeless Co.",
    department: "Luxury Watches & Accessories",
    name: "Classic Women Watch",
    image: "/images/whtcheswoman.png",
    price: 129,
    oldPrice: null,
    desc: "Minimalist brushed dial crafted with sapphire crystal and genuine leather strap.",
    reverse: true,
  },
  {
    storeNumber: "STORE 03",
    storeName: "Stride",
    department: "Contemporary Footwear",
    name: "Running Sneakers",
    image: "/images/choo.png",
    price: 95,
    oldPrice: null,
    desc: "Featherlight responsive cushioning engineered for all-day city movement.",
    reverse: false,
  },
  {
    storeNumber: "STORE 04",
    storeName: "Glow Beauty",
    department: "Signature Fragrances",
    name: "Floral Perfume",
    image: "/images/edit-perfume.webp",
    price: 58,
    oldPrice: 72,
    desc: "Warm botanical notes blended with amber and citrus for an unforgettable signature.",
    reverse: true,
  },
];

const DEMO_CATALOG = [
  { name: "Wireless Headphones", store: "SoundHub", image: "/images/headPhone.png", price: 79, badge: "-20%" },
  { name: "Classic Women Watch", store: "Timeless Co.", image: "/images/whtcheswoman.png", price: 129, badge: "Top Rated" },
  { name: "Running Sneakers", store: "Stride", image: "/images/choo.png", price: 95, badge: "New" },
  { name: "Floral Perfume", store: "Glow Beauty", image: "/images/edit-perfume.webp", price: 58, badge: "Bestseller" },
  { name: "Wooden Chair", store: "HomeNest", image: "/images/edit-chair.webp", price: 149, badge: null },
  { name: "Summer Sunglasses", store: "Optica", image: "/images/edit-sunglasses.webp", price: 45, badge: null },
  { name: "Urban Backpack", store: "Urban Wear", image: "/images/edit-pack.webp", price: 65, badge: "Popular" },
  { name: "Studio Edition Audio", store: "SoundHub", image: "/images/home-audio-studio.png", price: 189, badge: "Limited" },
];

const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K+` : `${n}`);

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [storeStops, setStoreStops] = useState(DEMO_STOPS);
  const [catalogProducts, setCatalogProducts] = useState(DEMO_CATALOG);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    // GET /api/stats
    getStats().then(setStats).catch(() => {});

    // GET /api/stores/featured -> the 4 store stops of the 3D cart journey
    listFeaturedStores(4)
      .then((stores) => {
        const stops = stores
          .filter((st) => st.featured_product)
          .map((st, i) => ({
            storeNumber: `STORE ${String(i + 1).padStart(2, "0")}`,
            storeName: st.name,
            storeSlug: st.slug,
            department: st.top_category || "Marketplace",
            id: st.featured_product.id,
            name: st.featured_product.title,
            image: st.featured_product.image_url || productArt({ id: st.featured_product.id, title: st.featured_product.title, category: st.top_category }),
            price: Number(st.featured_product.price),
            oldPrice: null,
            desc: `${st.product_count} products from ${st.name}.`,
            reverse: i % 2 === 1,
          }));
        // the 3D cart animation needs exactly 4 stops
        if (stops.length === 4) setStoreStops(stops);
      })
      .catch(() => {});

    // GET /api/catalog/trending (falls back to top-rated products)
    listTrending(8)
      .then(async (rows) => (rows.length ? rows : (await listProducts({ sort: "rating", limit: 8 })).data))
      .then((rows) => rows.length && setCatalogProducts(rows))
      .catch(() => {});
  }, []);

  const filteredCatalog = catalogProducts;
  const stopsTotal = storeStops.reduce((sum, st) => sum + Number(st.price), 0);

  function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (q) navigate(`/products?q=${encodeURIComponent(q)}`);
    else document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="vc-page">
        {/* Precision DOM-Synced 3D Cart */}
        <FloatingCart3D />

        {/* 1. HERO SECTION */}
        <section className="vc-hero">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <span className="vc-hero-badge">
              <i className="bi bi-stars" /> MULTI-STORE MARKETPLACE
            </span>

            <h1>
              One cart.
              <br />
              <em>Every store.</em>
            </h1>

            <p>
              Scroll down to guide your 3D Vendra cart from store to store,
              collect signature items, and pay once with Vendra Pay.
            </p>

            <form className="vc-search" onSubmit={handleSearch}>
              <i className="bi bi-search" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stores or products..."
              />
              <button type="submit">
                Explore <i className="bi bi-arrow-right" />
              </button>
            </form>

            <div className="vc-stats">
              <div>
                <strong>{stats ? compact(stats.stores) : "…"}</strong>
                <span>Verified stores</span>
              </div>
              <div>
                <strong>1 Cart</strong>
                <span>Unified checkout</span>
              </div>
              <div>
                <strong>{stats ? compact(stats.customers) : "…"}</strong>
                <span>Happy shoppers</span>
              </div>
            </div>
          </motion.div>

          {/* Dock 0: Hero Stage */}
          <div className="vc-hero-stage" data-cart-dock="hero" aria-hidden="true">
            <div className="vc-stage-glow">YOUR 3D CART</div>
          </div>
        </section>

        {/* 2. MULTI-STORE VALUE PILLARS */}
        <section className="vc-container vc-pillars" id="how">
          <div className="vc-pillar-card">
            <div className="vc-pillar-icon">
              <i className="bi bi-shop" />
            </div>
            <div>
              <h3>Shop Multiple Stores</h3>
              <p>Visit Electronics, Fashion, Watches, and Beauty boutiques in one scroll.</p>
            </div>
          </div>

          <div className="vc-pillar-card">
            <div className="vc-pillar-icon">
              <i className="bi bi-cart-check" />
            </div>
            <div>
              <h3>One Unified 3D Cart</h3>
              <p>Every item you collect across different stores lands in a single shared cart.</p>
            </div>
          </div>

          <div className="vc-pillar-card">
            <div className="vc-pillar-icon">
              <i className="bi bi-credit-card-2-front" />
            </div>
            <div>
              <h3>Instant Unified Payment</h3>
              <p>Pay once for all stores with Vendra Pay and track every package together.</p>
            </div>
          </div>
        </section>

        {/* 3. STOREFRONT STOPS (Docks 1 to 4) */}
        <section className="vc-container vc-journey">
          <div className="vc-journey-header">
            <div className="vc-eyebrow">THE STORE-TO-STORE JOURNEY</div>
            <h2>Watch your cart shop across stores</h2>
            <p>
              As you scroll, your cart docks precisely at each storefront and
              collects its signature piece.
            </p>
          </div>

          {storeStops.map((stop, idx) => (
            <motion.article
              key={stop.id || stop.name}
              className={`vc-storefront ${stop.reverse ? "reverse" : ""}`}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6 }}
            >
              <div className="vc-store-info-side">
                <div className="vc-store-awning">
                  <div className="vc-store-identity">
                    <div className="vc-store-avatar">{stop.storeName[0]}</div>
                    <div>
                      <div className="vc-store-name">
                        {stop.storeName} <i className="bi bi-patch-check-fill" />
                      </div>
                      <div className="vc-store-dept">{stop.department}</div>
                    </div>
                  </div>
                  <span className="vc-store-status">{stop.storeNumber}</span>
                </div>

                <div className="vc-product-showcase">
                  <div className="vc-product-img-box">
                    <img src={stop.image} alt={stop.name} />
                  </div>
                  <div>
                    <h3>{stop.name}</h3>
                    <div className="vc-price-row">
                      <span className="vc-price">${stop.price}</span>
                      {stop.oldPrice && (
                        <span className="vc-old-price">${stop.oldPrice}</span>
                      )}
                    </div>
                  </div>
                </div>

                <p style={{ color: "#52665e", fontSize: "14.5px", lineHeight: 1.6 }}>
                  {stop.desc}
                </p>

                <div className="vc-card-actions">
                  <Link
                    to={stop.id ? `/product/${encodeURIComponent(stop.id)}` : "/products"}
                    className="vc-btn-primary"
                  >
                    Inspect Item <i className="bi bi-arrow-up-right" />
                  </Link>
                  <Link
                    to={stop.storeSlug ? `/products?store=${encodeURIComponent(stop.storeSlug)}` : "/products"}
                    className="vc-btn-outline"
                  >
                    Browse Store
                  </Link>
                </div>
              </div>

              {/* Exact Docking Station */}
              <div
                className="vc-store-dock"
                data-cart-dock={`store-${idx + 1}`}
                aria-hidden="true"
              >
                <div className="vc-dock-top">
                  <span>{stop.storeName} PICKUP BAY</span>
                  <span className="vc-dock-badge">+ ${stop.price}</span>
                </div>
                <div className="vc-dock-floor">3D CART DOCKING ZONE</div>
              </div>
            </motion.article>
          ))}
        </section>

        {/* 4. UNIFIED PAYMENT SECTION WITH 3D CREDIT CARD & FINAL CART DOCK */}
        <section className="vc-checkout-hub">
          <div>
            <span className="vc-hero-badge">
              <i className="bi bi-shield-check" /> ONE-TAP UNIFIED PAYMENT
            </span>
            <h2>
              4 stores collected.
              <br />
              <em>Pay once in 3D.</em>
            </h2>
            <p style={{ color: "rgba(255,255,255,0.85)", maxWidth: "460px" }}>
              Your 3D cart docks right beside your Vendra Pay card—combining all
              four boutiques into a single protected transaction.
            </p>

            <div className="vc-receipt-box">
              {storeStops.map((s) => (
                <div key={s.storeName + s.name} className="vc-receipt-row">
                  <span>
                    <strong>{s.storeName}</strong> · {s.name}
                  </span>
                  <span>${s.price}</span>
                </div>
              ))}
              <div className="vc-receipt-row">
                <span>Total Multi-Store Order</span>
                <span>${stopsTotal.toFixed(2).replace(/\.00$/, "")}</span>
              </div>
            </div>

            <div className="vc-card-actions">
              <Link to="/checkout" className="vc-btn-primary">
                Complete Payment <i className="bi bi-credit-card" />
              </Link>
              <Link
                to="/cart"
                className="vc-btn-outline"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.3)",
                }}
              >
                Review Cart
              </Link>
            </div>
          </div>

          {/* Right Stage: 3D Payment Card Rotating in Place + Final Cart Dock */}
          <div className="vc-payment-stage">
            <PaymentCard3D />
            <div
              className="vc-payment-cart-dock"
              data-cart-dock="payment-final"
              aria-hidden="true"
            >
              FINAL CHECKOUT DOCK · CART STOPS HERE
            </div>
          </div>
        </section>

        {/* 5. TRENDING CATALOG */}
        <section className="vc-container vc-catalog" id="catalog">
          <div className="vc-section-top">
            <div>
              <div className="vc-eyebrow">MORE BOUTIQUES</div>
              <h2>Trending across Vendra</h2>
            </div>
            <Link to="/products" className="vc-btn-outline">
              All products <i className="bi bi-arrow-right" />
            </Link>
          </div>

          <div className="vc-grid">
            {filteredCatalog.map((item) => (
              <div key={item.id || item.name} className="vc-grid-card">
                <div className="vc-grid-thumb">
                  {item.badge && (
                    <span className="vc-grid-badge">{item.badge}</span>
                  )}
                  <img src={item.image} alt={item.name} loading="lazy" />
                </div>
                <div className="vc-grid-body">
                  <span className="vc-grid-store">{item.store}</span>
                  <h3>{item.name}</h3>
                  <div className="vc-grid-footer">
                    <strong>${item.price}</strong>
                    <Link
                      to={item.id ? `/product/${encodeURIComponent(item.id)}` : "/products"}
                      className="vc-grid-link"
                      aria-label={`View ${item.name}`}
                    >
                      <i className="bi bi-arrow-up-right" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}