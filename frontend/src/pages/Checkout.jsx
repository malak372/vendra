import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import PaymentCard3D from "../components/PaymentCard3D";
import "../css/checkout-editorial.css";
import { getUser } from "../api/client";
import { checkout, clearCartCache, getCart, isCustomer } from "../api/vendra";

export default function Checkout() {
  const navigate = useNavigate();
  const user = getUser();

  // Server cart (GET /api/cart); cached copy shows instantly
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("vendraCart") || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent("/checkout")}`, { replace: true });
      return;
    }
    getCart()
      .then((rows) => {
        setItems(rows);
        if (rows.length === 0) navigate("/cart", { replace: true });
      })
      .catch(() => {});
  }, [navigate]);

  const [shippingSpeed, setShippingSpeed] = useState("standard");
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [orderPlaced, setOrderPlaced] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    fullName: user?.name && user.name !== user.email?.split("@")[0] ? user.name : "",
    email: user?.email || "",
    phone: "",
    city: "",
    country: "PS",
    address: "",
    cardNumber: "4921 •••• •••• 8842",
    expiry: "11/29",
    cvv: "842",
  });

  const subtotal = items.reduce((sum, i) => sum + i.price * (i.qty || 1), 0);
  // The backend has no paid shipping option yet
  const shippingCost = 0;
  const total = subtotal + shippingCost;
  const storeCount = new Set(items.map((i) => i.store || "Vendra")).size;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // POST /api/customer/checkout — the server creates the order from the cart
  async function handleCompleteOrder(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    const [firstName, ...rest] = form.fullName.trim().split(/\s+/);
    if (!firstName) {
      setError("Please enter your full name.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await checkout({
        firstName,
        lastName: rest.join(" ") || firstName,
        countryCode: form.country,
        city: form.city.trim(),
      });
      clearCartCache();
      setOrderPlaced({
        id: res.order.order_number,
        dbId: String(res.order.id),
        total: Number(res.order.total),
        stores: storeCount,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (orderPlaced) {
    return (
      <div className="vchk-page">
        <div className="vchk-container">
          <motion.div
            className="vchk-success-box"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="vchk-success-icon">
              <i className="bi bi-check-lg" />
            </div>

            <span
              style={{
                fontSize: "11.5px",
                fontWeight: 800,
                letterSpacing: "1.8px",
                color: "#F28C28",
                textTransform: "uppercase",
              }}
            >
              PAYMENT CONFIRMED
            </span>

            <h1 style={{ fontSize: "34px", fontWeight: 800, margin: "10px 0 8px" }}>
              Your multi-store order is underway!
            </h1>

            <p style={{ color: "#556961", maxWidth: "480px", margin: "0 auto" }}>
              We&apos;ve notified all <strong>{orderPlaced.stores} boutiques</strong> to
              prepare your items for unified doorstep delivery.
            </p>

            <div className="vchk-order-id">
              Tracking ID: #{orderPlaced.id} · Total Paid: ${orderPlaced.total}
            </div>

            <div
              style={{
                display: "flex",
                gap: "14px",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <Link
                to={`/order-tracking/${orderPlaced.dbId}`}
                className="vchk-pay-btn"
                style={{ width: "auto", marginTop: 0, textDecoration: "none" }}
              >
                <i className="bi bi-geo-alt-fill" /> Track Live Shipment
              </Link>
              <Link
                to="/order-history"
                style={{
                  padding: "16px 24px",
                  borderRadius: "16px",
                  border: "1.5px solid #cde0d7",
                  background: "#ffffff",
                  color: "#0F5C45",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                View Order History
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="vchk-page">
      <div className="vchk-container">
        {/* Progress Steps */}
        <nav className="vchk-steps" aria-label="Checkout progress">
          <Link to="/cart" className="vchk-step-item done">
            <span className="vchk-step-num">✓</span>
            <span>Unified Cart</span>
          </Link>
          <span className="vchk-step-divider" />
          <span className="vchk-step-item active">
            <span className="vchk-step-num">2</span>
            <span>Delivery &amp; Vendra Pay</span>
          </span>
          <span className="vchk-step-divider" />
          <span className="vchk-step-item">
            <span className="vchk-step-num">3</span>
            <span>Live Tracking</span>
          </span>
        </nav>

        <form className="vchk-grid" onSubmit={handleCompleteOrder}>
          {/* LEFT COLUMN: SHIPPING & PAYMENT DETAILS */}
          <div>
            {/* 1. Delivery Details */}
            <motion.section
              className="vchk-card"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >
              <div className="vchk-card-head">
                <div className="vchk-card-icon">
                  <i className="bi bi-geo-alt-fill" />
                </div>
                <div>
                  <h2>Unified Delivery Address</h2>
                  <p>One address receives packages from all {storeCount} stores</p>
                </div>
              </div>

              <div className="vchk-form-grid">
                <div className="vchk-field">
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    required
                    value={form.fullName}
                    onChange={handleChange}
                    placeholder="e.g. Jana Khoury"
                  />
                </div>

                <div className="vchk-field">
                  <label htmlFor="phone">Phone Number</label>
                  <input
                    id="phone"
                    name="phone"
                    required
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+970 59 000 0000"
                  />
                </div>

                <div className="vchk-field">
                  <label htmlFor="email">Email for Receipts</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                  />
                </div>

                <div className="vchk-field">
                  <label htmlFor="city">City</label>
                  <input
                    id="city"
                    name="city"
                    required
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Nablus / Ramallah"
                  />
                </div>

                <div className="vchk-field">
                  <label htmlFor="country">Country</label>
                  <select
                    id="country"
                    name="country"
                    required
                    value={form.country}
                    onChange={handleChange}
                  >
                    <option value="PS">Palestine</option>
                    <option value="JO">Jordan</option>
                    <option value="IL">Israel</option>
                    <option value="EG">Egypt</option>
                    <option value="SA">Saudi Arabia</option>
                    <option value="AE">United Arab Emirates</option>
                    <option value="US">United States</option>
                    <option value="GB">United Kingdom</option>
                  </select>
                </div>

                <div className="vchk-field full">
                  <label htmlFor="address">Street Address &amp; Building</label>
                  <input
                    id="address"
                    name="address"
                    required
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Street name, floor, apartment number"
                  />
                </div>
              </div>

              {/* Delivery Speed Selector */}
              <div className="vchk-delivery-grid">
                <div
                  className={`vchk-option-box ${
                    shippingSpeed === "standard" ? "active" : ""
                  }`}
                  onClick={() => setShippingSpeed("standard")}
                >
                  <div>
                    <strong>Standard Multi-Store</strong>
                    <span>2–4 business days</span>
                  </div>
                  <span className="vchk-option-price">FREE</span>
                </div>

                <div
                  className={`vchk-option-box ${
                    shippingSpeed === "express" ? "active" : ""
                  }`}
                  style={{ opacity: 0.55, cursor: "not-allowed" }}
                  title="Not available yet"
                >
                  <div>
                    <strong>Priority Express</strong>
                    <span>Next-day courier</span>
                  </div>
                  <span className="vchk-option-price">Soon</span>
                </div>
              </div>
            </motion.section>

            {/* 2. Payment Method */}
            <motion.section
              className="vchk-card"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
            >
              <div className="vchk-card-head">
                <div className="vchk-card-icon">
                  <i className="bi bi-credit-card-2-front-fill" />
                </div>
                <div>
                  <h2>Payment Method</h2>
                  <p>Encrypted single transaction split automatically to stores</p>
                </div>
              </div>

              <div className="vchk-pay-methods">
                <button
                  type="button"
                  className={`vchk-pay-tab ${
                    paymentMethod === "card" ? "active" : ""
                  }`}
                  onClick={() => setPaymentMethod("card")}
                >
                  <i className="bi bi-credit-card" />
                  <span>Vendra / Card</span>
                </button>

                <button
                  type="button"
                  className={`vchk-pay-tab ${
                    paymentMethod === "wallet" ? "active" : ""
                  }`}
                  onClick={() => setPaymentMethod("wallet")}
                >
                  <i className="bi bi-phone" />
                  <span>Apple / Google Pay</span>
                </button>

                <button
                  type="button"
                  className={`vchk-pay-tab ${
                    paymentMethod === "cod" ? "active" : ""
                  }`}
                  onClick={() => setPaymentMethod("cod")}
                >
                  <i className="bi bi-cash-coin" />
                  <span>Cash on Delivery</span>
                </button>
              </div>

              {paymentMethod === "card" && (
                <div className="vchk-form-grid">
                  <div className="vchk-field full">
                    <label htmlFor="cardNumber">Card Number</label>
                    <input
                      id="cardNumber"
                      name="cardNumber"
                      value={form.cardNumber}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="vchk-field">
                    <label htmlFor="expiry">Expiry Date</label>
                    <input
                      id="expiry"
                      name="expiry"
                      value={form.expiry}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="vchk-field">
                    <label htmlFor="cvv">Security Code (CVV)</label>
                    <input
                      id="cvv"
                      name="cvv"
                      value={form.cvv}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              )}

              {paymentMethod === "wallet" && (
                <div
                  style={{
                    padding: "18px",
                    borderRadius: "16px",
                    background: "#eaf4f0",
                    color: "#0F5C45",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  <i className="bi bi-shield-lock-fill" style={{ marginRight: "8px" }} />
                  One-tap biometric verification will launch when you click Pay.
                </div>
              )}

              {paymentMethod === "cod" && (
                <div
                  style={{
                    padding: "18px",
                    borderRadius: "16px",
                    background: "rgba(242, 140, 40, 0.12)",
                    color: "#10211A",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  <i className="bi bi-info-circle-fill" style={{ color: "#F28C28", marginRight: "8px" }} />
                  Pay in cash once your consolidated Vendra parcel arrives at your door.
                </div>
              )}
            </motion.section>
          </div>

          {/* RIGHT COLUMN: 3D CARD PREVIEW + ORDER SUMMARY */}
          <motion.aside
            className="vchk-summary-panel"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            {/* Live Rotating 3D Vendra Pay Card */}
            <div className="vchk-3d-wrap">
              <PaymentCard3D />
            </div>

            <div className="vchk-mini-items">
              {items.map((item, i) => (
                <div key={i} className="vchk-mini-row">
                  <div>
                    <span className="vchk-mini-store">{item.store}</span>
                    <strong>
                      {item.qty || 1}× {item.name}
                    </strong>
                  </div>
                  <strong>${item.price * (item.qty || 1)}</strong>
                </div>
              ))}
            </div>

            <div className="vchk-totals">
              <div className="vchk-t-row">
                <span>Boutiques Included</span>
                <strong>{storeCount} Stores</strong>
              </div>
              <div className="vchk-t-row">
                <span>Items Subtotal</span>
                <strong>${subtotal}</strong>
              </div>
              <div className="vchk-t-row">
                <span>Delivery</span>
                <strong>{shippingCost === 0 ? "FREE" : `$${shippingCost}`}</strong>
              </div>

              <div className="vchk-t-final">
                <span>Total Amount</span>
                <strong>${total}</strong>
              </div>
            </div>

            {error && (
              <p role="alert" style={{ color: "#c0392b", fontSize: "13.5px", margin: "10px 0" }}>
                <i className="bi bi-exclamation-circle" /> {error}
              </p>
            )}

            <button type="submit" className="vchk-pay-btn" disabled={submitting || items.length === 0}>
              <i className="bi bi-lock-fill" /> {submitting ? "Placing order..." : <>Pay ${total} &amp; Place Order</>}
            </button>
          </motion.aside>
        </form>
      </div>
    </div>
  );
}