import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import "../css/products-editorial.css";
import {
  addToCart,
  addToWishlist,
  getPriceRange,
  getWishlist,
  isCustomer,
  listCategories,
  listProducts,
  listStores,
  removeFromWishlist
} from "../api/vendra";

// Server data: GET /api/catalog/products, /api/catalog/categories, /api/stores
const PAGE_SIZE = 24;

export default function Products() {
  const navigate = useNavigate();
  const location = useLocation();
  const urlParams = new URLSearchParams(location.search);

  const [search, setSearch] = useState(() => urlParams.get("q") || "");
  const [selectedCategory, setSelectedCategory] = useState(() => urlParams.get("category") || "All");
  const [selectedStore, setSelectedStore] = useState("All");
  const [storeSlugFromUrl, setStoreSlugFromUrl] = useState(() => urlParams.get("store") || "");
  // Slider top = highest product price (GET /api/catalog/price-range); top position = "any price"
  const [MAX_PRICE, setMaxPriceLimit] = useState(1000);
  const [maxPrice, setMaxPrice] = useState(1000);
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState("featured");
  const [wishlist, setWishlist] = useState([]);
  const [toastProduct, setToastProduct] = useState(null);
  const [toastError, setToastError] = useState("");

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [categoryList, setCategoryList] = useState([]);
  const [storeList, setStoreList] = useState([]);
  const [debouncedSearch, setDebouncedSearch] = useState(search);

  // categories + stores once
  useEffect(() => {
    listCategories().then(rows => setCategoryList(rows.map(r => r.category))).catch(() => {});
    listStores({ limit: 100 }).then(res => setStoreList(res.data)).catch(() => {});
    getPriceRange()
      .then(r => {
        const top = Math.max(10, Math.ceil(Number(r.max_price || 0) / 10) * 10);
        setMaxPriceLimit(top);
        setMaxPrice(top);
      })
      .catch(() => {});
    if (isCustomer()) {
      getWishlist().then(rows => setWishlist(rows.map(r => r.productId))).catch(() => {});
    }
  }, []);

  // ?q= / ?store= / ?category= links from other pages
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("q") !== null) setSearch(params.get("q"));
    if (params.get("category") !== null) setSelectedCategory(params.get("category"));
    if (params.get("store") !== null) setStoreSlugFromUrl(params.get("store"));
  }, [location.search]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const stores = useMemo(() => ["All", ...storeList.map(s => s.name)], [storeList]);
  const CATEGORIES = useMemo(() => ["All", ...categoryList], [categoryList]);

  const storeSlug =
    selectedStore !== "All"
      ? storeList.find(s => s.name === selectedStore)?.slug || ""
      : storeSlugFromUrl;

  useEffect(() => {
    const controller = new AbortController();
    const sortMap = { featured: "newest", "price-asc": "price_asc", "price-desc": "price_desc", rating: "rating" };
    setLoading(true);
    setLoadError("");
    listProducts(
      {
        q: debouncedSearch,
        category: selectedCategory === "All" ? "" : selectedCategory,
        store: storeSlug,
        max_price: maxPrice < MAX_PRICE ? String(maxPrice) : "",
        min_rating: minRating > 0 ? String(minRating) : "",
        sort: sortMap[sortBy] || "newest",
        page: 1,
        limit: Math.min(limit, 100)
      },
      controller.signal
    )
      .then(res => {
        setProducts(res.data);
        setTotal(res.total);
        setLoading(false);
      })
      .catch(err => {
        if (err.name === "AbortError") return;
        setProducts([]);
        setTotal(0);
        setLoadError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, selectedCategory, storeSlug, maxPrice, minRating, sortBy, limit]);

  const filteredProducts = products;

  function resetFilters() {
    setSearch("");
    setSelectedCategory("All");
    setSelectedStore("All");
    setStoreSlugFromUrl("");
    setMaxPrice(MAX_PRICE);
    setMinRating(0);
    setSortBy("featured");
    setLimit(PAGE_SIZE);
  }

  // POST / DELETE /api/wishlist
  async function toggleWishlist(id) {
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent("/products")}`);
      return;
    }
    const liked = wishlist.includes(id);
    setWishlist(prev => (liked ? prev.filter(x => x !== id) : [...prev, id]));
    try {
      if (liked) await removeFromWishlist(id);
      else await addToWishlist(id);
    } catch (err) {
      setWishlist(prev => (liked ? [...prev, id] : prev.filter(x => x !== id)));
      showError(err.message);
    }
  }

  function showError(message) {
    setToastError(message);
    setTimeout(() => setToastError(""), 4000);
  }

  // POST /api/cart/items
  async function handleAddToCart(product) {
    try {
      await addToCart(product, 1);
    } catch (err) {
      showError(err.message);
      return;
    }
    setToastProduct(product);
    setTimeout(() => {
      setToastProduct((current) =>
        current?.id === product.id ? null : current
      );
    }, 3200);
  }

  return (
    <div className="vp-page">
      {/* 1. EMERALD & TANGERINE HEADER BANNER */}
      <section className="vp-banner">
        <div className="vp-banner-grid">
          <div>
            <span className="vp-kicker">
              <i className="bi bi-grid-fill" /> MULTI-STORE CATALOG
            </span>
            <h1>
              Discover curated finds
              <br />
              <em>across every boutique.</em>
            </h1>
            <p>
              Browse verified products from independent stores and combine them
              into one seamless Vendra cart.
            </p>
          </div>

          <div className="vp-search-wrap">
            <div className="vp-search-box">
              <i className="bi bi-search" />
              <input
                type="search"
                autoFocus={Boolean(location.state?.focusSearch)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products, brands, stores..."
                aria-label="Search products"
              />
              {search && (
                <button
                  type="button"
                  className="vp-search-clear"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <i className="bi bi-x" />
                </button>
              )}
            </div>

            <div className="vp-quick-stats">
              <span>
                Showing <strong>{filteredProducts.length}</strong> of{" "}
                {total} items
              </span>
              <span>
                <strong>{stores.length - 1}</strong> Verified Stores
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="vp-container">
        {/* 2. QUICK CATEGORY PILLS & SORTING */}
        <div className="vp-pills-bar">
          <div className="vp-pills" role="tablist" aria-label="Product categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`vp-pill ${selectedCategory === cat ? "active" : ""}`}
                onClick={() => { setSelectedCategory(cat); setLimit(PAGE_SIZE); }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="vp-sort-group">
            <label htmlFor="vp-sort">Sort by:</label>
            <select
              id="vp-sort"
              className="vp-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* 3. SIDEBAR FILTERS + PRODUCTS GRID */}
        <div className="vp-layout">
          <aside className="vp-sidebar" aria-label="Filters">
            <div className="vp-sidebar-head">
              <h2>
                <i className="bi bi-sliders" /> Filters
              </h2>
              <button
                type="button"
                className="vp-reset-btn"
                onClick={resetFilters}
              >
                Reset all
              </button>
            </div>

            {/* Price Range */}
            <div className="vp-filter-block">
              <div className="vp-filter-title">
                <span>Max Price</span>
                <span className="vp-price-val">{maxPrice >= MAX_PRICE ? "Any" : `$${maxPrice}`}</span>
              </div>
              <input
                type="range"
                min="10"
                max={MAX_PRICE}
                step="10"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="vp-range"
              />
            </div>

            {/* Store Filter */}
            <div className="vp-filter-block">
              <div className="vp-filter-title">
                <span>Boutique Store</span>
              </div>
              <div className="vp-store-list">
                {stores.map((store) => (
                  <button
                    key={store}
                    type="button"
                    className={`vp-store-option ${
                      selectedStore === store ? "active" : ""
                    }`}
                    onClick={() => { setSelectedStore(store); setStoreSlugFromUrl(""); setLimit(PAGE_SIZE); }}
                  >
                    <span>{store}</span>
                    {selectedStore === store && (
                      <i className="bi bi-check2-circle" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Rating Filter */}
            <div className="vp-filter-block">
              <div className="vp-filter-title">
                <span>Minimum Rating</span>
              </div>
              <div className="vp-rating-pills">
                {[0, 4.7, 4.9].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`vp-rating-btn ${
                      minRating === r ? "active" : ""
                    }`}
                    onClick={() => setMinRating(r)}
                  >
                    {r === 0 ? (
                      "Any"
                    ) : (
                      <>
                        {r}+ <i className="bi bi-star-fill" />
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Products Grid */}
          <div className="vp-grid">
            {filteredProducts.length === 0 ? (
              <div className="vp-empty">
                <i className="bi bi-search" />
                <h3>{loading ? "Loading products..." : loadError ? "Could not load products" : "No matching products found"}</h3>
                {loadError && <p style={{ color: "#c0392b" }}>{loadError}</p>}
                <p style={{ color: "#556961", marginBottom: "18px" }}>
                  Try clearing your search or adjusting your price and store filters.
                </p>
                <button
                  type="button"
                  className="vp-add-btn"
                  onClick={resetFilters}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredProducts.map((product) => {
                const isLiked = wishlist.includes(product.id);
                return (
                  <motion.article
                    key={product.id}
                    layout
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35 }}
                    className="vp-card"
                  >
                    <div className="vp-card-media">
                      {product.badge && (
                        <span
                          className={`vp-badge ${
                            product.badge === "New" ? "new" : ""
                          }`}
                        >
                          {product.badge}
                        </span>
                      )}

                      <button
                        type="button"
                        className={`vp-wishlist-btn ${isLiked ? "liked" : ""}`}
                        onClick={() => toggleWishlist(product.id)}
                        aria-label="Save to wishlist"
                      >
                        <i
                          className={`bi ${
                            isLiked ? "bi-heart-fill" : "bi-heart"
                          }`}
                        />
                      </button>

                      <Link to={`/product/${encodeURIComponent(product.id)}`}>
                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                        />
                      </Link>
                    </div>

                    <div className="vp-card-body">
                      <div className="vp-card-meta">
                        <span className="vp-store-pill">
                          <i className="bi bi-patch-check-fill" />{" "}
                          {product.store}
                        </span>
                        <span className="vp-rating">
                          <i className="bi bi-star-fill" /> {product.rating ? product.rating.toFixed(1) : "New"} (
                          {product.reviews})
                        </span>
                      </div>

                      <h3 className="vp-card-title">
                        <Link
                          to={`/product/${encodeURIComponent(product.id)}`}
                        >
                          {product.name}
                        </Link>
                      </h3>

                      <p className="vp-card-desc">{product.desc}</p>

                      <div className="vp-card-footer">
                        <div className="vp-price-box">
                          <span className="vp-price">${product.price}</span>
                          {product.oldPrice && (
                            <span className="vp-old-price">
                              ${product.oldPrice}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="vp-add-btn"
                          onClick={() => handleAddToCart(product)}
                        >
                          <i className="bi bi-bag-plus" /> Add
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })
            )}
            {products.length > 0 && products.length < total && limit < 100 && (
              <div style={{ gridColumn: "1 / -1", textAlign: "center", marginTop: 8 }}>
                <button
                  type="button"
                  className="vp-add-btn"
                  disabled={loading}
                  onClick={() => setLimit(l => Math.min(100, l + PAGE_SIZE))}
                >
                  {loading ? "Loading..." : `Load more (${products.length} of ${total})`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {toastError && (
        <div className="vp-toast" role="alert" style={{ background: "#7a1f1f" }}>
          <i className="bi bi-exclamation-circle-fill" />
          <span>{toastError}</span>
        </div>
      )}

      {/* Live Toast Feedback */}
      <AnimatePresence>
        {toastProduct && (
          <motion.div
            className="vp-toast"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
          >
            <i className="bi bi-check-circle-fill" />
            <span>
              <strong>{toastProduct.name}</strong> added to your cart.
            </span>
            <Link to="/cart">View Cart →</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}