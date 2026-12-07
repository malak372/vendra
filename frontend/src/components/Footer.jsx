import { useState } from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function handleSubscribe(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  }

  return (
    <footer
      style={{
        background:
          "radial-gradient(circle at 88% 12%, rgba(242, 140, 40, 0.22) 0%, transparent 42%), radial-gradient(circle at 12% 88%, rgba(22, 117, 88, 0.28) 0%, transparent 45%), linear-gradient(180deg, #06271D 0%, #031711 100%)",
        color: "#FFFFFF",
        padding: "56px 0 30px",
        borderTop: "1px solid rgba(242, 140, 40, 0.3)",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        position: "relative",
        zIndex: 20,
      }}
    >
      <div style={{ width: "min(1340px, 92%)", margin: "0 auto" }}>
        {/* Top Newsletter Banner */}
        <div
          style={{
            background: "rgba(255, 255, 255, 0.06)",
            backdropFilter: "blur(14px)",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: "24px",
            padding: "28px 32px",
            marginBottom: "48px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "20px",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-block",
                fontSize: "11px",
                fontWeight: 800,
                letterSpacing: "1.6px",
                textTransform: "uppercase",
                color: "#F28C28",
                marginBottom: "6px",
              }}
            >
              VENDRA INSIDER
            </span>
            <h3
              style={{
                fontSize: "24px",
                fontWeight: 800,
                margin: "0 0 6px",
                color: "#FFFFFF",
              }}
            >
              Get the best deals first
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                color: "rgba(255, 255, 255, 0.74)",
              }}
            >
              Subscribe and receive weekly offers from your favorite stores.
            </p>
          </div>

          {subscribed ? (
            <div
              style={{
                padding: "12px 20px",
                borderRadius: "14px",
                background: "rgba(242, 140, 40, 0.18)",
                border: "1px solid #F28C28",
                color: "#FFD8B1",
                fontSize: "14px",
                fontWeight: 700,
              }}
            >
              <i className="bi bi-check-circle-fill" style={{ marginRight: "8px", color: "#F28C28" }} />
              You&apos;re subscribed to weekly Vendra drops!
            </div>
          ) : (
            <form
              onSubmit={handleSubscribe}
              style={{
                display: "flex",
                alignItems: "center",
                background: "#FFFFFF",
                padding: "5px",
                borderRadius: "14px",
                width: "100%",
                maxWidth: "420px",
                boxShadow: "0 12px 30px rgba(0, 0, 0, 0.25)",
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                style={{
                  flex: 1,
                  border: 0,
                  outline: 0,
                  background: "transparent",
                  padding: "10px 14px",
                  fontSize: "14px",
                  color: "#10211A",
                }}
              />
              <button
                type="submit"
                style={{
                  background: "linear-gradient(135deg, #F28C28, #FF9F40)",
                  border: 0,
                  borderRadius: "10px",
                  padding: "11px 22px",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Subscribe
              </button>
            </form>
          )}
        </div>

        {/* Main Footer Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "36px",
            alignItems: "start",
          }}
        >
          {/* Brand Column */}
          <div style={{ gridColumn: "span 1" }}>
            <Link
              to="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                textDecoration: "none",
                marginBottom: "14px",
              }}
            >
              <span
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "11px",
                  background: "linear-gradient(135deg, #0F5C45, #1E8264)",
                  border: "1px solid rgba(242, 140, 40, 0.45)",
                  display: "grid",
                  placeItems: "center",
                  color: "#FFFFFF",
                  fontSize: "18px",
                }}
              >
                <i className="bi bi-bag-check-fill" />
              </span>
              <span
                style={{
                  fontSize: "23px",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  letterSpacing: "-0.03em",
                }}
              >
                Vendra<span style={{ color: "#F28C28" }}>.</span>
              </span>
            </Link>

            <p
              style={{
                fontSize: "14px",
                lineHeight: 1.65,
                color: "rgba(255, 255, 255, 0.72)",
                margin: "0 0 18px",
                maxWidth: "280px",
              }}
            >
              One marketplace that brings trusted stores and happy shoppers
              together in one unified cart.
            </p>

            {/* Social Icons */}
            <div style={{ display: "flex", gap: "10px" }}>
              {[
                ["bi-instagram", "Instagram"],
                ["bi-facebook", "Facebook"],
                ["bi-twitter-x", "X"],
                ["bi-tiktok", "TikTok"],
              ].map(([icon, label]) => (
                <a
                  key={label}
                  href="#social"
                  onClick={(e) => e.preventDefault()}
                  aria-label={label}
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "12px",
                    background: "rgba(255, 255, 255, 0.08)",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    display: "grid",
                    placeItems: "center",
                    color: "#FFFFFF",
                    textDecoration: "none",
                    fontSize: "15px",
                  }}
                >
                  <i className={`bi ${icon}`} />
                </a>
              ))}
            </div>
          </div>

          {/* Shop Column */}
          <div>
            <h4 style={{ fontSize: "15px", fontWeight: 800, color: "#FFFFFF", marginBottom: "16px" }}>
              Shop
            </h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "11px" }}>
              {[
                ["/products", "Products"],
                ["/#stores", "Stores"],
                ["/products", "Deals"],
              ].map(([to, label]) => (
                <li key={label}>
                  <Link
                    to={to}
                    style={{
                      color: "rgba(255, 255, 255, 0.76)",
                      textDecoration: "none",
                      fontSize: "14px",
                    }}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Sell Column */}
          <div>
            <h4 style={{ fontSize: "15px", fontWeight: 800, color: "#FFFFFF", marginBottom: "16px" }}>
              Sell
            </h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "11px" }}>
              {[
                ["/register", "Open a store"],
                ["/login", "Seller center"],
              ].map(([to, label]) => (
                <li key={label}>
                  <Link
                    to={to}
                    style={{
                      color: "rgba(255, 255, 255, 0.76)",
                      textDecoration: "none",
                      fontSize: "14px",
                    }}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help Column */}
          <div>
            <h4 style={{ fontSize: "15px", fontWeight: 800, color: "#FFFFFF", marginBottom: "16px" }}>
              Help
            </h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "11px" }}>
              {[
                ["/order-tracking", "Track Order"],
                ["/order-history", "Order History"],
                ["/cart", "Unified Cart"],
              ].map(([to, label]) => (
                <li key={label}>
                  <Link
                    to={to}
                    style={{
                      color: "rgba(255, 255, 255, 0.76)",
                      textDecoration: "none",
                      fontSize: "14px",
                    }}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Column */}
          <div>
            <h4 style={{ fontSize: "15px", fontWeight: 800, color: "#FFFFFF", marginBottom: "16px" }}>
              Company
            </h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "11px" }}>
              {[
                ["/", "About Vendra"],
                ["/", "Privacy Policy"],
              ].map(([to, label]) => (
                <li key={label}>
                  <Link
                    to={to}
                    style={{
                      color: "rgba(255, 255, 255, 0.76)",
                      textDecoration: "none",
                      fontSize: "14px",
                    }}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div
          style={{
            marginTop: "44px",
            paddingTop: "22px",
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            fontSize: "13px",
            color: "rgba(255, 255, 255, 0.65)",
          }}
        >
          <span>© 2026 Vendra. All rights reserved.</span>
          <span>
            Made with <span style={{ color: "#F28C28" }}>♥</span> for shoppers
          </span>
        </div>
      </div>
    </footer>
  );
}