import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import "../css/orders-editorial.css";
import { getOrder, isCustomer, listOrders } from "../api/vendra";

const BASE_STEPS = [
  { icon: "bi-bag-check-fill", title: "Order Confirmed", desc: "Your order was received by the store" },
  { icon: "bi-shop", title: "Prepared by Store", desc: "The store is packing your items" },
  { icon: "bi-truck", title: "Shipped", desc: "Courier en route with your parcel" },
  { icon: "bi-house-heart-fill", title: "Delivered", desc: "Your order has arrived" },
];

// backend status -> how many steps are complete
const STATUS_STEP = { pending: 0, paid: 1, fulfilled: 1, shipped: 2, delivered: 3 };

function stepsFor(rawStatus) {
  if (rawStatus === "cancelled" || rawStatus === "refunded") {
    return [{ icon: "bi-x-circle-fill", title: rawStatus === "refunded" ? "Refunded" : "Cancelled", desc: "This order will not be delivered", state: "current" }];
  }
  const current = STATUS_STEP[rawStatus] ?? 0;
  return BASE_STEPS.map((st, i) => ({
    ...st,
    state: i < current ? "done" : i === current ? (rawStatus === "delivered" ? "done" : "current") : "upcoming",
  }));
}

export default function OrderTracking() {
  const { id: routeId } = useParams();
  const [searchParams] = useSearchParams();
  const startId = routeId || searchParams.get("order") || "";

  // GET /api/customer/orders (list) + /api/customer/orders/:id (details)
  const [orders, setOrders] = useState([]);
  const [queryId, setQueryId] = useState("");
  const [activeOrder, setActiveOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function openOrder(dbId) {
    setLoading(true);
    setError("");
    try {
      const o = await getOrder(dbId);
      setActiveOrder({ ...o, city: o.customer.city || o.customer.country || "—" });
      setQueryId(o.id);
    } catch (err) {
      setError(err.status === 404 ? "Order not found." : err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isCustomer()) {
      setError("Please sign in with your shopper account to track orders.");
      setLoading(false);
      return;
    }
    listOrders({ withItems: false })
      .then((rows) => {
        setOrders(rows);
        const first = /^\d+$/.test(startId) ? startId : rows[0]?.dbId;
        if (first) openOrder(first);
        else {
          setLoading(false);
          setError("You have no orders yet.");
        }
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startId]);

  function handleSearch(e) {
    e.preventDefault();
    const cleaned = queryId.replace("#", "").trim().toUpperCase();
    const found = orders.find((o) => o.id.toUpperCase() === cleaned || o.dbId === cleaned);
    if (found) openOrder(found.dbId);
    else setError("No order with this number in your account.");
  }

  const TRACKING_STEPS = activeOrder ? stepsFor(activeOrder.rawStatus) : [];

  if (!activeOrder) {
    return (
      <div className="vo-page">
        <div className="vo-container" style={{ textAlign: "center", padding: "80px 0" }}>
          <h2>{loading ? "Loading your order..." : error}</h2>
          {!loading && (
            <Link to={isCustomer() ? "/products" : "/login?redirect=/order-tracking"} className="vo-btn-emerald" style={{ display: "inline-flex", marginTop: 16 }}>
              {isCustomer() ? "Shop products" : "Sign in"}
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="vo-page">
      <div className="vo-container">
        {/* Hero Banner */}
        <motion.section
          className="vo-hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <span className="vo-kicker">
              <i className="bi bi-geo-alt-fill" /> LIVE MULTI-STORE TRACKER
            </span>
            <h1>
              Follow every store,
              <br />
              <em>in one live shipment.</em>
            </h1>
            <p>
              Track how your items from multiple boutiques come together into one
              doorstep delivery.
            </p>
          </div>

          <form className="vo-track-search" onSubmit={handleSearch}>
            <i className="bi bi-upc-scan" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Order ID (e.g. VND-84920)"
            />
            <button type="submit">Track</button>
          </form>
          {error && <p style={{ color: "#c0392b", marginTop: 8 }}>{error}</p>}
        </motion.section>

        {/* Live Timeline Card */}
        <motion.section
          className="vo-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <div className="vo-card-top">
            <div>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#556961" }}>
                CONSOLIDATED SHIPMENT
              </span>
              <h2 style={{ fontSize: "26px", fontWeight: 800, margin: "4px 0 0" }}>
                Order #{activeOrder.id}
              </h2>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span className="vo-status-badge">
                <i className="bi bi-truck" /> {activeOrder.status}
              </span>
              <Link to="/order-history" className="vo-btn-emerald">
                All Orders
              </Link>
            </div>
          </div>

          {/* 4-Stage Stepper */}
          <div className="vo-stepper">
            {TRACKING_STEPS.map((step, idx) => (
              <motion.div
                key={step.title}
                className={`vo-step ${step.state}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + idx * 0.08 }}
              >
                <div className="vo-step-icon">
                  <i className={`bi ${step.icon}`} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Boutique-by-Boutique Consolidation Status */}
        <motion.section
          className="vo-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <div className="vo-card-top" style={{ marginBottom: "20px" }}>
            <div>
              <h2 style={{ fontSize: "20px", fontWeight: 800, margin: 0 }}>
                Boutique Parcel Breakdown ({activeOrder.items.length} items)
              </h2>
              <p style={{ fontSize: "13px", color: "#556961", margin: "4px 0 0" }}>
                Destination: {activeOrder.city} · Total Paid: ${activeOrder.total}
              </p>
            </div>
          </div>

          <div className="vo-parcels-grid">
            {activeOrder.items.map((item, i) => (
              <div key={i} className="vo-parcel-card">
                <div className="vo-parcel-head">
                  <span className="vo-parcel-store">
                    <i className="bi bi-patch-check-fill" /> {item.store}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      padding: "3px 9px",
                      borderRadius: "999px",
                      background: "#eaf4f0",
                      color: "#0F5C45",
                    }}
                  >
                    Packed ✓
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{ width: "52px", height: "52px", objectFit: "contain" }}
                    />
                  )}
                  <div>
                    <strong style={{ display: "block", fontSize: "14.5px" }}>
                      {item.name}
                    </strong>
                    <span style={{ fontSize: "12.5px", color: "#556961" }}>
                      Qty: {item.qty || 1} · ${item.price}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      </div>
    </div>
  );
}