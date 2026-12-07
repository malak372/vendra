import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import "../css/cart-editorial.css";
import {
  getCart,
  removeCartItem,
  updateCartItem
} from "../api/vendra";

export default function Cart() {
  // Cart lives on the server (GET /api/cart). Cached copy shows instantly.
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("vendraCart") || "[]");
    } catch {
      return [];
    }
  });

  const [promoInput, setPromoInput] = useState("");
  const [discountRate, setDiscountRate] = useState(0);
  const [promoMsg, setPromoMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [cartError, setCartError] = useState("");

  useEffect(() => {
    getCart()
      .then(setItems)
      .catch((err) => setCartError(err.message));
  }, []);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setCartError("");
    try {
      setItems(await action());
    } catch (err) {
      setCartError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Group items by boutique store
  const groupedByStore = useMemo(() => {
    const map = {};
    items.forEach((item) => {
      const storeName = item.store || "Vendra Boutique";
      if (!map[storeName]) map[storeName] = [];
      map[storeName].push(item);
    });
    return Object.entries(map);
  }, [items]);

  const totalCount = items.reduce((sum, i) => sum + (i.qty || 1), 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * (i.qty || 1), 0);
  const freeShippingThreshold = 50;
  // The backend does not charge shipping yet (shipping_fee = 0)
  const shippingFee = 0;
  const discountAmount = Math.round(subtotal * discountRate);
  const finalTotal = Math.max(0, subtotal - discountAmount + shippingFee);
  const shippingProgress = Math.min(100, (subtotal / freeShippingThreshold) * 100);

  // PATCH /api/cart/items/:id
  function updateQty(name, option, delta) {
    const item = items.find((i) => i.name === name && (i.option || "") === (option || ""));
    if (!item) return;
    const next = Math.max(1, (item.qty || 1) + delta);
    if (next === item.qty) return;
    run(() => updateCartItem(item.productId, next));
  }

  // DELETE /api/cart/items/:id
  function removeItem(name, option) {
    const item = items.find((i) => i.name === name && (i.option || "") === (option || ""));
    if (item) run(() => removeCartItem(item.productId));
  }

  // No promo-code endpoint on the backend yet
  function handleApplyPromo(e) {
    e.preventDefault();
    setDiscountRate(0);
    setPromoMsg(promoInput.trim() ? "Promo codes are not available yet." : "Enter a promo code.");
  }

  // Reload from the server (GET /api/cart)
  function refreshCart() {
    run(() => getCart());
  }

  return (
    <div className="vc-cart-page">
      <div className="vc-cart-container">
        {/* 1. LUXURY HEADER */}
        <motion.section
          className="vc-cart-hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <span className="vc-cart-kicker">
              <i className="bi bi-bag-check-fill" /> UNIFIED MULTI-STORE CART
            </span>
            <h1>
              Your collected finds,
              <br />
              <em>grouped by store.</em>
            </h1>
            <p>
              Review items from every boutique you visited and check out in one
              protected transaction.
            </p>
          </div>

          <div className="vc-cart-badges">
            <div className="vc-stat-pill">
              <strong>{groupedByStore.length}</strong>
              <span>Stores</span>
            </div>
            <div className="vc-stat-pill">
              <strong>{totalCount}</strong>
              <span>Items</span>
            </div>
            <div className="vc-stat-pill">
              <strong>${finalTotal}</strong>
              <span>Total</span>
            </div>
          </div>
        </motion.section>

        {items.length === 0 ? (
          /* EMPTY CART STATE */
          <motion.div
            className="vc-empty-cart"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className="vc-empty-icon">
              <i className="bi bi-cart-x" />
            </div>
            <h2 style={{ fontSize: "28px", fontWeight: 800, marginBottom: "10px" }}>
              Your Vendra cart is currently empty
            </h2>
            <p style={{ color: "#556961", maxWidth: "420px", margin: "0 auto 24px" }}>
              Explore our verified stores and add your favorite pieces into one
              unified cart.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <Link
                to="/products"
                className="vc-checkout-btn"
                style={{ width: "auto", padding: "14px 28px" }}
              >
                Explore Products <i className="bi bi-arrow-right" />
              </Link>
              <button
                type="button"
                onClick={refreshCart}
                style={{
                  padding: "14px 24px",
                  borderRadius: "16px",
                  border: "1px solid #cde0d7",
                  background: "#ffffff",
                  color: "#0F5C45",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Refresh Cart
              </button>
            </div>
          </motion.div>
        ) : (
          /* 2. CART ITEMS BY STORE + SUMMARY */
          <div className="vc-cart-grid">
            <div>
              {/* Free Shipping Progress */}
              <div className="vc-shipping-bar-card">
                <div className="vc-shipping-top">
                  <span>
                    <i className="bi bi-truck" />
                    {subtotal >= freeShippingThreshold
                      ? "You unlocked FREE Express Multi-Store Delivery!"
                      : `Add $${freeShippingThreshold - subtotal} more for FREE Express Delivery`}
                  </span>
                  <span style={{ color: "#0F5C45" }}>
                    {Math.round(shippingProgress)}%
                  </span>
                </div>
                <div className="vc-progress-track">
                  <motion.div
                    className="vc-progress-fill"
                    initial={{ width: 0 }}
                    animate={{ width: `${shippingProgress}%` }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </div>
              </div>

              {/* Storefront Sections */}
              <AnimatePresence>
                {groupedByStore.map(([storeName, storeItems]) => {
                  const storeSubtotal = storeItems.reduce(
                    (acc, it) => acc + it.price * (it.qty || 1),
                    0
                  );

                  return (
                    <motion.section
                      key={storeName}
                      layout
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="vc-store-group"
                    >
                      <div className="vc-store-group-head">
                        <div className="vc-sg-left">
                          <div className="vc-sg-avatar">{storeName[0]}</div>
                          <div>
                            <div className="vc-sg-name">
                              {storeName} <i className="bi bi-patch-check-fill" />
                            </div>
                            <div className="vc-sg-sub">
                              {storeItems.length}{" "}
                              {storeItems.length === 1 ? "item" : "items"} in this
                              shipment
                            </div>
                          </div>
                        </div>

                        <span className="vc-sg-subtotal">
                          Store Subtotal: ${storeSubtotal}
                        </span>
                      </div>

                      <div className="vc-cart-items">
                        <AnimatePresence>
                          {storeItems.map((item) => (
                            <motion.div
                              key={item.productId}
                              layout
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0, x: -24 }}
                              className="vc-cart-item"
                            >
                              <Link
                                to={`/product/${encodeURIComponent(item.productId)}`}
                                className="vc-ci-thumb"
                              >
                                <img src={item.image} alt={item.name} />
                              </Link>

                              <div>
                                <Link
                                  to={`/product/${encodeURIComponent(item.productId)}`}
                                  className="vc-ci-title"
                                >
                                  {item.name}
                                </Link>
                                {item.option && (
                                  <div>
                                    <span className="vc-ci-option">
                                      {item.option}
                                    </span>
                                  </div>
                                )}
                                <div className="vc-ci-unit">
                                  Unit price: <strong>${item.price}</strong>
                                </div>
                              </div>

                              <div className="vc-ci-controls">
                                <span className="vc-ci-total">
                                  ${item.price * (item.qty || 1)}
                                </span>

                                <div className="vc-ci-actions">
                                  <div className="vc-qty-pill">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQty(item.name, item.option, -1)
                                      }
                                      aria-label="Decrease quantity"
                                    >
                                      −
                                    </button>
                                    <span>{item.qty || 1}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQty(item.name, item.option, 1)
                                      }
                                      aria-label="Increase quantity"
                                    >
                                      +
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    className="vc-remove-btn"
                                    onClick={() =>
                                      removeItem(item.name, item.option)
                                    }
                                    aria-label={`Remove ${item.name}`}
                                  >
                                    <i className="bi bi-trash3" />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>
                    </motion.section>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* RIGHT: STICKY UNIFIED CHECKOUT SUMMARY */}
            <motion.aside
              className="vc-summary-card"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <h2>Unified Order Summary</h2>
              <p className="vc-summary-sub">
                Combining {groupedByStore.length} independent stores into one
                single payment.
              </p>

              <form className="vc-promo-form" onSubmit={handleApplyPromo}>
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code"
                />
                <button type="submit">Apply</button>
              </form>

              {promoMsg && (
                <p
                  style={{
                    fontSize: "12.5px",
                    color: "#FFD3A6",
                    marginTop: "-10px",
                    marginBottom: "14px",
                  }}
                >
                  {promoMsg}
                </p>
              )}

              <div className="vc-summary-rows">
                <div className="vc-s-row">
                  <span>Stores Combined</span>
                  <strong>{groupedByStore.length} Boutiques</strong>
                </div>
                <div className="vc-s-row">
                  <span>Items Subtotal ({totalCount})</span>
                  <strong>${subtotal}</strong>
                </div>
                {discountAmount > 0 && (
                  <div className="vc-s-row discount">
                    <span>Promo Discount (10%)</span>
                    <span>−${discountAmount}</span>
                  </div>
                )}
                <div className="vc-s-row">
                  <span>Multi-Store Express Shipping</span>
                  <strong>
                    {shippingFee === 0 ? "FREE" : `$${shippingFee}`}
                  </strong>
                </div>
              </div>

              <div className="vc-s-total">
                <span>Total Due</span>
                <strong>${finalTotal}</strong>
              </div>

              {cartError && (
                <p role="alert" style={{ fontSize: "13px", color: "#FFD3A6", marginBottom: "12px" }}>
                  <i className="bi bi-exclamation-circle" /> {cartError}
                </p>
              )}

              <Link to="/checkout" className="vc-checkout-btn">
                Proceed to Unified Checkout <i className="bi bi-arrow-right" />
              </Link>

              <Link to="/products" className="vc-continue-link">
                ← Continue shopping across stores
              </Link>
            </motion.aside>
          </div>
        )}
      </div>
    </div>
  );
}