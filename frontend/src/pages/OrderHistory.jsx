import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import "../css/orders-editorial.css";
import { addToCart, isCustomer, listOrders, listProducts } from "../api/vendra";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

export default function OrderHistory() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("All");

  // GET /api/customer/orders (+ details for each order)
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isCustomer()) {
      navigate(`/login?redirect=${encodeURIComponent("/order-history")}`, { replace: true });
      return;
    }
    listOrders()
      .then((rows) => setOrders(rows.map((o) => ({ ...o, date: formatDate(o.date), stores: 1 }))))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate]);

  const visibleOrders = orders.filter(
    (o) => filter === "All" || o.status === filter
  );

  // Add the same products to the cart again (found by SKU in the catalogue)
  async function handleReorder(order) {
    setError("");
    for (const item of order.items) {
      try {
        let product = item.productId ? { ...item, id: item.productId } : null;
        if (!product) {
          const res = await listProducts({ q: item.sku || item.name, limit: 1 });
          product = res.data[0];
        }
        if (product) await addToCart(product, item.qty || 1);
      } catch (err) {
        setError(err.message);
      }
    }
    navigate("/cart");
  }

  return (
    <div className="vo-page">
      <div className="vo-container">
        {/* Hero */}
        <motion.section
          className="vo-hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <span className="vo-kicker">
              <i className="bi bi-clock-history" /> PURCHASE ARCHIVE
            </span>
            <h1>
              Your multi-store
              <br />
              <em>order history.</em>
            </h1>
            <p>
              View past consolidated receipts, track active deliveries, or
              reorder your favorite finds in one click.
            </p>
          </div>

          <Link to="/products" className="vo-btn-orange" style={{ padding: "14px 24px" }}>
            <i className="bi bi-bag-plus" /> Shop New Finds
          </Link>
        </motion.section>

        {/* Status Filter Pills */}
        <div className="vo-filter-bar">
          <div className="vo-pills">
            {["All", "Processing", "Shipped", "Delivered"].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`vo-pill ${filter === tab ? "active" : ""}`}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#556961" }}>
            Showing {visibleOrders.length} consolidated orders
          </span>
        </div>

        {(loading || error || orders.length === 0) && (
          <p style={{ textAlign: "center", color: error ? "#c0392b" : "#556961", padding: "30px 0" }}>
            {loading ? "Loading your orders..." : error || "You have no orders yet."}
          </p>
        )}

        {/* Orders List */}
        {visibleOrders.map((order, idx) => (
          <motion.article
            key={`${order.id}-${idx}`}
            className="vo-history-card"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
          >
            <div className="vo-hc-header">
              <div>
                <strong style={{ fontSize: "18px", marginRight: "12px" }}>
                  Order #{order.id}
                </strong>
                <span style={{ fontSize: "13px", color: "#556961" }}>
                  Placed on {order.date} · {order.items.length} item{order.items.length === 1 ? "" : "s"}
                </span>
              </div>

              <span
                className={`vo-status-badge ${
                  order.status === "Delivered" ? "delivered" : ""
                }`}
              >
                <i
                  className={`bi ${
                    order.status === "Delivered"
                      ? "bi-check-circle-fill"
                      : "bi-truck"
                  }`}
                />
                {order.status}
              </span>
            </div>

            <div className="vo-hc-items">
              {order.items.map((item, i) => (
                <div key={i} className="vo-hc-chip">
                  {item.image && <img src={item.image} alt={item.name} />}
                  <div>
                    <strong style={{ display: "block" }}>{item.name}</strong>
                    <span style={{ fontSize: "11.5px", color: "#0F5C45", fontWeight: 700 }}>
                      {item.store} · ${item.price}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="vo-hc-footer">
              <div>
                <span style={{ fontSize: "13px", color: "#556961" }}>
                  Total Paid:{" "}
                </span>
                <strong style={{ fontSize: "20px", color: "#0F5C45" }}>
                  ${order.total}
                </strong>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <Link to={`/order-tracking/${order.dbId}`} className="vo-btn-emerald">
                  <i className="bi bi-geo-alt" /> Track Order
                </Link>
                <button
                  type="button"
                  className="vo-btn-orange"
                  onClick={() => handleReorder(order)}
                >
                  <i className="bi bi-arrow-repeat" /> Reorder All
                </button>
              </div>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  );
}