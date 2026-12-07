import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import "../css/product-details.css";
import {
  addToCart,
  addToWishlist,
  getProduct,
  getReviews,
  getWishlist,
  isCustomer,
  listProducts,
  postReview,
  removeFromWishlist
} from "../api/vendra";

// Builds the extra fields this page shows from a backend product
function buildDetails(p) {
  return {
    ...p,
    gallery: [p.image],
    options: [],
    specs: [
      ["Category", p.category || "—"],
      ["Store", p.store || "—"],
      ["Availability", p.stock],
      ["Currency", p.currency],
      ["Product ID", p.id]
    ]
  };
}

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const fadeUpItem = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function ProductDetails() {
  const { productName, name, id } = useParams();
  const navigate = useNavigate();
  const productId = decodeURIComponent(productName || name || id || "");

  // GET /api/catalog/products/:id
  const [product, setProduct] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [related, setRelated] = useState([]);
  const [reviewData, setReviewData] = useState({ average: null, count: 0, data: [] });
  const [liked, setLiked] = useState(false);

  const [activeImg, setActiveImg] = useState("");
  const [selectedOption, setSelectedOption] = useState("");
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState("specs");
  const [addedToast, setAddedToast] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [cartError, setCartError] = useState("");
  const [myRating, setMyRating] = useState(5);
  const [myComment, setMyComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  // Subtle 3D Mouse Tilt for Product Showcase Frame
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), { stiffness: 180, damping: 20 });

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function handleMouseLeave() {
    mouseX.set(0);
    mouseY.set(0);
  }

  function loadReviews() {
    // GET /api/products/:id/reviews
    getReviews(productId, { limit: 20 })
      .then(setReviewData)
      .catch(() => setReviewData({ average: null, count: 0, data: [] }));
  }

  useEffect(() => {
    let cancelled = false;
    setProduct(null);
    setLoadError("");
    setQty(1);
    setCartError("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    getProduct(productId)
      .then((p) => {
        if (cancelled) return;
        const full = buildDetails(p);
        setProduct(full);
        setActiveImg(full.image);
        setSelectedOption(full.options[0] || "");
        listProducts({ category: full.category, limit: 5 })
          .then((res) => !cancelled && setRelated(res.data.filter((x) => x.id !== full.id).slice(0, 4)))
          .catch(() => {});
      })
      .catch((err) => !cancelled && setLoadError(err.status === 404 || err.status === 400 ? "Product not found." : err.message));

    loadReviews();

    if (isCustomer()) {
      getWishlist()
        .then((rows) => !cancelled && setLiked(rows.some((r) => String(r.productId) === String(productId))))
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // POST /api/cart/items
  async function addItemToCart() {
    setCartError("");
    try {
      await addToCart(product, qty, selectedOption || undefined);
      return true;
    } catch (err) {
      setCartError(err.message);
      return false;
    }
  }

  async function handleAddToCart() {
    if (!(await addItemToCart())) return;
    setJustAdded(true);
    setAddedToast(true);
    setTimeout(() => setJustAdded(false), 1400);
    setTimeout(() => setAddedToast(false), 3200);
  }

  async function handleBuyNow() {
    if (await addItemToCart()) navigate("/checkout");
  }

  // POST / DELETE /api/wishlist
  async function toggleWishlist() {
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent(`/product/${productId}`)}`);
      return;
    }
    const next = !liked;
    setLiked(next);
    try {
      if (next) await addToWishlist(productId);
      else await removeFromWishlist(productId);
    } catch (err) {
      setLiked(!next);
      setCartError(err.message);
    }
  }

  // POST /api/products/:id/reviews
  async function submitReview(e) {
    e.preventDefault();
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent(`/product/${productId}`)}`);
      return;
    }
    setReviewMsg("");
    try {
      await postReview(productId, myRating, myComment.trim());
      setMyComment("");
      setReviewMsg("Thank you! Your review was saved.");
      loadReviews();
    } catch (err) {
      setReviewMsg(err.message);
    }
  }

  if (!product) {
    return (
      <div className="vpd-page">
        <div className="vpd-container" style={{ textAlign: "center", padding: "80px 0" }}>
          {loadError ? (
            <>
              <h2>{loadError}</h2>
              <Link to="/products" className="vpd-btn-cart" style={{ display: "inline-flex", width: "auto", marginTop: 16, textDecoration: "none" }}>
                Back to products
              </Link>
            </>
          ) : (
            <p>Loading product...</p>
          )}
        </div>
      </div>
    );
  }

  const displayRating = Number(reviewData.average ?? product.rating ?? 0);
  const reviewCount = reviewData.count || product.reviews || 0;

  return (
    <div className="vpd-page">
      <div className="vpd-container">
        {/* Animated Breadcrumb */}
        <motion.nav
          className="vpd-breadcrumb"
          aria-label="Breadcrumb"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Link to="/">Home</Link>
          <i className="bi bi-chevron-right" />
          <Link to="/products">Products</Link>
          <i className="bi bi-chevron-right" />
          <span>{product.category}</span>
          <i className="bi bi-chevron-right" />
          <strong style={{ color: "#10211A" }}>{product.name}</strong>
        </motion.nav>

        {/* Main Showcase Card */}
        <section className="vpd-stage" style={{ perspective: 1000 }}>
          {/* Left: Interactive 3D-Tilt Gallery */}
          <div className="vpd-gallery">
            <motion.div
              className="vpd-main-frame"
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55 }}
            >
              {product.badge && (
                <motion.span
                  className="vpd-floating-badge"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 }}
                >
                  {product.badge}
                </motion.span>
              )}

              <AnimatePresence mode="wait">
                <motion.img
                  key={activeImg}
                  src={activeImg}
                  alt={product.name}
                  initial={{ opacity: 0, scale: 0.9, y: 12 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    y: [0, -7, 0],
                  }}
                  exit={{ opacity: 0, scale: 0.92, y: -10 }}
                  transition={{
                    opacity: { duration: 0.3 },
                    scale: { duration: 0.35 },
                    y: { duration: 5, repeat: Infinity, ease: "easeInOut" },
                  }}
                />
              </AnimatePresence>
            </motion.div>

            {product.gallery.length > 1 && (
              <div className="vpd-thumbs">
                {product.gallery.map((img, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    whileHover={{ y: -3, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    className={`vpd-thumb ${activeImg === img ? "active" : ""}`}
                    onClick={() => setActiveImg(img)}
                  >
                    <img src={img} alt="" />
                  </motion.button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Staggered Details & Controls */}
          <motion.div
            className="vpd-info"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {/* Boutique Store Strip */}
            <motion.div variants={fadeUpItem} className="vpd-store-card">
              <div className="vpd-store-left">
                <div className="vpd-store-icon">{product.store[0]}</div>
                <div>
                  <div className="vpd-store-title">
                    {product.store} <i className="bi bi-patch-check-fill" />
                  </div>
                  <div className="vpd-store-sub">
                    Verified Vendra Boutique · {product.category}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  onClick={toggleWishlist}
                  aria-label="Save to wishlist"
                  className="vpd-store-link"
                  style={{ border: 0, cursor: "pointer" }}
                >
                  <i className={`bi ${liked ? "bi-heart-fill" : "bi-heart"}`} />
                </button>
                <Link to={`/products?store=${encodeURIComponent(product.storeSlug)}`} className="vpd-store-link">
                  Visit Store
                </Link>
              </div>
            </motion.div>

            <motion.h1 variants={fadeUpItem} className="vpd-title">
              {product.name}
            </motion.h1>

            <motion.div variants={fadeUpItem} className="vpd-rating-row">
              <div className="vpd-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <i key={n} className={`bi ${n <= Math.round(displayRating) ? "bi-star-fill" : "bi-star"}`} />
                ))}
              </div>
              <strong>{displayRating.toFixed(1)}</strong>
              <span style={{ color: "#556961" }}>
                ({reviewCount} verified reviews)
              </span>
              <span className="vpd-stock-pill">{product.stock}</span>
            </motion.div>

            {/* Price Panel */}
            <motion.div variants={fadeUpItem} className="vpd-price-panel">
              <span className="vpd-price-main">${product.price}</span>
              {product.oldPrice && (
                <>
                  <span className="vpd-price-old">${product.oldPrice}</span>
                  <span className="vpd-save-tag">
                    You save ${product.oldPrice - product.price}
                  </span>
                </>
              )}
            </motion.div>

            <motion.p variants={fadeUpItem} className="vpd-summary">
              {product.desc}
            </motion.p>

            {/* Variant / Option Picker (only if the product has options) */}
            {product.options.length > 0 && (
            <motion.div variants={fadeUpItem} className="vpd-option-group">
              <span className="vpd-option-label">
                Select Edition / Option: <strong>{selectedOption}</strong>
              </span>
              <div className="vpd-swatches">
                {product.options.map((opt) => (
                  <motion.button
                    key={opt}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    className={`vpd-swatch-btn ${
                      selectedOption === opt ? "active" : ""
                    }`}
                    onClick={() => setSelectedOption(opt)}
                  >
                    {opt}
                  </motion.button>
                ))}
              </div>
            </motion.div>
            )}

            {/* Quantity & Action Buttons */}
            <motion.div variants={fadeUpItem} className="vpd-actions">
              <div className="vpd-qty" aria-label="Quantity selector">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </motion.button>
                <motion.span
                  key={qty}
                  initial={{ scale: 1.3, color: "#F28C28" }}
                  animate={{ scale: 1, color: "#10211A" }}
                  transition={{ duration: 0.2 }}
                >
                  {qty}
                </motion.span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Increase quantity"
                >
                  +
                </motion.button>
              </div>

              <motion.button
                type="button"
                className="vpd-btn-cart"
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleAddToCart}
              >
                {justAdded ? (
                  <>
                    <i className="bi bi-check-circle-fill" /> Added to Cart!
                  </>
                ) : (
                  <>
                    <i className="bi bi-bag-plus-fill" /> Add to Unified Cart · $
                    {product.price * qty}
                  </>
                )}
              </motion.button>

              <motion.button
                type="button"
                className="vpd-btn-buy"
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleBuyNow}
              >
                Buy Now
              </motion.button>

              {cartError && (
                <p role="alert" style={{ color: "#c0392b", fontSize: 13.5, marginTop: 10 }}>
                  <i className="bi bi-exclamation-circle" /> {cartError}
                </p>
              )}
            </motion.div>

            {/* Trust Guarantees */}
            <motion.div variants={fadeUpItem} className="vpd-guarantees">
              <div className="vpd-guarantee-item">
                <i className="bi bi-truck" />
                <span>Free Express Delivery over $50</span>
              </div>
              <div className="vpd-guarantee-item">
                <i className="bi bi-shield-check" />
                <span>Protected by Vendra Pay</span>
              </div>
              <div className="vpd-guarantee-item">
                <i className="bi bi-arrow-counterclockwise" />
                <span>30-Day Hassle-Free Returns</span>
              </div>
            </motion.div>
          </motion.div>
        </section>

        {/* Animated Specifications & Shipping Tabs */}
        <motion.section
          className="vpd-tabs-box"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
        >
          <div className="vpd-tab-nav">
            <button
              type="button"
              className={`vpd-tab-btn ${activeTab === "specs" ? "active" : ""}`}
              onClick={() => setActiveTab("specs")}
            >
              Specifications
            </button>
            <button
              type="button"
              className={`vpd-tab-btn ${
                activeTab === "shipping" ? "active" : ""
              }`}
              onClick={() => setActiveTab("shipping")}
            >
              Multi-Store Shipping
            </button>
            <button
              type="button"
              className={`vpd-tab-btn ${activeTab === "reviews" ? "active" : ""}`}
              onClick={() => setActiveTab("reviews")}
            >
              Reviews ({reviewCount})
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "reviews" ? (
              <motion.div
                key="reviews"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                {reviewData.data.length === 0 && (
                  <p style={{ color: "#556961" }}>No reviews yet. Be the first to review this product.</p>
                )}
                {reviewData.data.map((r) => (
                  <div key={r.id} className="vpd-spec-row" style={{ display: "block" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <strong>{r.author}</strong>
                      <span>{new Date(r.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style={{ color: "#F28C28" }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={`bi ${n <= r.rating ? "bi-star-fill" : "bi-star"}`} />
                      ))}
                    </div>
                    {r.comment && <p style={{ margin: "6px 0 0", color: "#334" }}>{r.comment}</p>}
                  </div>
                ))}

                <form onSubmit={submitReview} style={{ marginTop: 20 }}>
                  <strong>Write a review</strong>
                  <div style={{ color: "#F28C28", fontSize: 22, margin: "6px 0" }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i
                        key={n}
                        role="button"
                        aria-label={`${n} stars`}
                        className={`bi ${n <= myRating ? "bi-star-fill" : "bi-star"}`}
                        onClick={() => setMyRating(n)}
                        style={{ cursor: "pointer", marginRight: 4 }}
                      />
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={myComment}
                    onChange={(e) => setMyComment(e.target.value)}
                    placeholder="Share your thoughts about this product..."
                    style={{ width: "100%", borderRadius: 12, border: "1px solid #cde0d7", padding: 12 }}
                  />
                  <button type="submit" className="vpd-btn-cart" style={{ width: "auto", marginTop: 10 }}>
                    Submit review
                  </button>
                  {reviewMsg && <p style={{ marginTop: 8 }}>{reviewMsg}</p>}
                </form>
              </motion.div>
            ) : activeTab === "specs" ? (
              <motion.div
                key="specs"
                className="vpd-specs-grid"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                {product.specs.map(([label, value]) => (
                  <div key={label} className="vpd-spec-row">
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.p
                key="shipping"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                style={{ color: "#556961", lineHeight: 1.7, margin: 0 }}
              >
                Orders placed with <strong>{product.store}</strong> can be
                combined in your single Vendra cart alongside items from any
                other verified store. Track every boutique shipment from one
                unified dashboard with guaranteed doorstep delivery within 2–4
                business days.
              </motion.p>
            )}
          </AnimatePresence>
        </motion.section>

        {/* Related Finds */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5 }}
        >
          <div className="vpd-related-head">
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "1.6px",
                  color: "#0F5C45",
                  textTransform: "uppercase",
                }}
              >
                COMPLETE YOUR CART
              </span>
              <h2>More curated finds</h2>
            </div>
            <Link
              to="/products"
              style={{
                color: "#0F5C45",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Browse all →
            </Link>
          </div>

          <div className="vpd-related-grid">
            {related.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08, duration: 0.4 }}
                whileHover={{ y: -6 }}
              >
                <Link
                  to={`/product/${encodeURIComponent(item.id)}`}
                  className="vpd-rel-card"
                  style={{ height: "100%" }}
                >
                  <div className="vpd-rel-img">
                    <img src={item.image} alt={item.name} loading="lazy" />
                  </div>
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#0F5C45",
                    }}
                  >
                    {item.store}
                  </span>
                  <strong style={{ fontSize: "16px", margin: "4px 0 8px" }}>
                    {item.name}
                  </strong>
                  <span
                    style={{
                      marginTop: "auto",
                      fontWeight: 800,
                      color: "#F28C28",
                      fontSize: "16px",
                    }}
                  >
                    ${item.price}
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.section>
      </div>

      {/* Added to Cart Toast */}
      <AnimatePresence>
        {addedToast && (
          <motion.div
            className="vpd-toast"
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
          >
            <i
              className="bi bi-bag-check-fill"
              style={{ color: "#F28C28", fontSize: "18px" }}
            />
            <span>
              Added {qty}× <strong>{product.name}</strong> to your cart.
            </span>
            <Link
              to="/cart"
              style={{
                color: "#F28C28",
                fontWeight: 800,
                textDecoration: "none",
                marginLeft: "6px",
              }}
            >
              Open Cart →
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}