import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import "../css/products-editorial.css";
import { addToCart, getWishlist, isCustomer, removeFromWishlist } from "../api/vendra";

// GET /api/wishlist, DELETE /api/wishlist/:productId, POST /api/cart/items
export default function Wishlist() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    document.title = "Wishlist — Vendra";
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent("/wishlist")}`, { replace: true });
      return;
    }
    getWishlist()
      .then((rows) => setItems(rows.filter((r) => r.product)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate]);

  function flash(text) {
    setMessage(text);
    setTimeout(() => setMessage(""), 3200);
  }

  async function remove(productId) {
    try {
      await removeFromWishlist(productId);
      setItems((prev) => prev.filter((i) => i.productId !== productId));
    } catch (err) {
      flash(err.message);
    }
  }

  async function moveToCart(product) {
    try {
      await addToCart(product, 1);
      flash(`${product.name} added to your cart.`);
    } catch (err) {
      flash(err.message);
    }
  }

  return (
    <div className="vp-page">
      <section className="vp-banner">
        <div className="vp-banner-grid">
          <div>
            <span className="vp-kicker">
              <i className="bi bi-heart-fill" /> SAVED FOR LATER
            </span>
            <h1>
              Your wishlist,
              <br />
              <em>ready when you are.</em>
            </h1>
            <p>Products you saved while browsing Vendra stores.</p>
          </div>
        </div>
      </section>

      <div className="vp-container" style={{ marginTop: 28 }}>
        {loading || error || items.length === 0 ? (
          <div className="vp-empty">
            <i className="bi bi-heart" />
            <h3>{loading ? "Loading your wishlist..." : error ? "Could not load wishlist" : "Your wishlist is empty"}</h3>
            {error && <p style={{ color: "#c0392b" }}>{error}</p>}
            {!loading && (
              <Link to="/products" className="vp-add-btn" style={{ textDecoration: "none", display: "inline-flex" }}>
                Browse products
              </Link>
            )}
          </div>
        ) : (
          <div className="vp-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            <AnimatePresence>
              {items.map(({ productId, product }) => (
                <motion.article
                  key={productId}
                  layout
                  className="vp-card"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <div className="vp-card-media">
                    <button
                      type="button"
                      className="vp-wishlist-btn liked"
                      onClick={() => remove(productId)}
                      aria-label="Remove from wishlist"
                    >
                      <i className="bi bi-heart-fill" />
                    </button>
                    <Link to={`/product/${encodeURIComponent(productId)}`}>
                      <img src={product.image} alt={product.name} loading="lazy" />
                    </Link>
                  </div>
                  <div className="vp-card-body">
                    <div className="vp-card-meta">
                      <span className="vp-store-pill">
                        <i className="bi bi-patch-check-fill" /> {product.store}
                      </span>
                    </div>
                    <h3 className="vp-card-title">
                      <Link to={`/product/${encodeURIComponent(productId)}`}>{product.name}</Link>
                    </h3>
                    <div className="vp-card-footer">
                      <div className="vp-price-box">
                        <span className="vp-price">${product.price}</span>
                        {product.oldPrice && <span className="vp-old-price">${product.oldPrice}</span>}
                      </div>
                      <button type="button" className="vp-add-btn" onClick={() => moveToCart(product)}>
                        <i className="bi bi-bag-plus" /> Add
                      </button>
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {message && (
        <div className="vp-toast" role="status">
          <i className="bi bi-info-circle-fill" />
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
