import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import "../css/auth-editorial.css";
import { login } from "../api/vendra";

const panelStagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.09, delayChildren: 0.2 },
  },
};

const itemSlideUp = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
};

const PERKS = [
  {
    icon: "bi-bag-check-fill",
    text: "Sync your 3D multi-store cart across devices",
  },
  {
    icon: "bi-credit-card-2-front-fill",
    text: "One-tap checkout with Vendra Pay protection",
  },
  {
    icon: "bi-geo-alt-fill",
    text: "Real-time tracking for all boutique parcels",
  },
];

function safeLoginRedirect(value) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\t\n\r]/.test(value)) return null;
  const target = new URL(value, window.location.origin);
  if (target.origin !== window.location.origin || target.pathname.startsWith("//")) {
    return null;
  }
  return target.pathname + target.search + target.hash;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirect = safeLoginRedirect(new URLSearchParams(location.search).get("redirect"));
  const adminSignIn = /^\/admin(?:\/|[?#]|$)/i.test(redirect || "");
  const [role, setRole] = useState("shopper");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Subtle 3D Mouse Tilt for the whole Auth Card
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [2.5, -2.5]), {
    stiffness: 150,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-2.5, 2.5]), {
    stiffness: 150,
    damping: 22,
  });

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function handleMouseLeave() {
    mouseX.set(0);
    mouseY.set(0);
  }

  const [error, setError] = useState("");

  // POST /api/auth/login
  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    try {
      const user = await login(email.trim().toLowerCase(), password);
      if (adminSignIn && user.role === "admin") {
        navigate(redirect);
        return;
      }
      if (!adminSignIn && role === "seller" && user.role !== "merchant") {
        setError("Signed in, but this account is a shopper account (not a store owner).");
      }
      setTimeout(() => navigate(redirect || (user.role === "admin" ? "/admin" : user.role === "merchant" ? "/merchant" : "/")), 550);
    } catch (err) {
      setError(err.status === 401 ? "Incorrect email or password." : err.message);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="va-page" style={{ perspective: 1200 }}>
      <motion.div
        className="va-shell"
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        initial={{ opacity: 0, scale: 0.94, y: 28 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Left Emerald Showcase Panel */}
        <motion.div
          className="va-visual-panel"
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          {/* Visible Moving Light Orbs */}
          <motion.div
            className="va-aurora-orb"
            animate={{
              x: [0, -28, 15, 0],
              y: [0, 22, -12, 0],
              scale: [1, 1.25, 0.95, 1],
            }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="va-aurora-orb-secondary"
            animate={{
              x: [0, 24, -15, 0],
              y: [0, -20, 14, 0],
              scale: [1, 1.2, 1],
            }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          />

          <div style={{ position: "relative", zIndex: 2 }}>
            <motion.span
              className="va-brand-pill"
              animate={{
                boxShadow: [
                  "0 0 0px rgba(242,140,40,0)",
                  "0 0 18px rgba(242,140,40,0.45)",
                  "0 0 0px rgba(242,140,40,0)",
                ],
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <i className="bi bi-stars" /> VENDRA MEMBER ACCESS
            </motion.span>

            <AnimatePresence mode="wait">
              <motion.div
                key={adminSignIn ? "admin" : role}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <h2>
                  {adminSignIn ? (
                    <>Vendra platform<br /><em>administration.</em></>
                  ) : role === "shopper" ? (
                    <>
                      Welcome back to
                      <br />
                      <em>one unified cart.</em>
                    </>
                  ) : (
                    <>
                      Manage your store,
                      <br />
                      <em>grow every order.</em>
                    </>
                  )}
                </h2>
                <p>
                  {adminSignIn
                    ? "Sign in with your administrator account to access the marketplace dashboard."
                    : role === "shopper"
                    ? "Sign in to access your saved multi-store cart, track consolidated deliveries, or manage your boutique wishlist."
                    : "Access your Vendra seller dashboard to track incoming multi-store orders, update inventory, and view payouts."}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Continuously Floating Perks Widgets */}
          <div className="va-perks" style={{ position: "relative", zIndex: 2 }}>
            {!adminSignIn && PERKS.map((perk, idx) => (
              <motion.div
                key={perk.text}
                className="va-perk-item"
                initial={{ opacity: 0, x: -20 }}
                animate={{
                  opacity: 1,
                  x: 0,
                  y: [0, -4, 0],
                }}
                transition={{
                  opacity: { delay: 0.3 + idx * 0.12, duration: 0.45 },
                  x: { delay: 0.3 + idx * 0.12, duration: 0.45 },
                  y: {
                    delay: idx * 0.5,
                    duration: 3.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }}
                whileHover={{ x: 8, scale: 1.02 }}
              >
                <motion.i
                  className={`bi ${perk.icon}`}
                  animate={{ rotate: [0, -6, 6, 0] }}
                  transition={{
                    delay: idx * 0.6,
                    duration: 4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
                <span>{perk.text}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Right Login Form Panel */}
        <motion.div
          className="va-form-panel"
          variants={panelStagger}
          initial="hidden"
          animate="visible"
        >
          <motion.h1 variants={itemSlideUp}>{adminSignIn ? "Administrator sign-in" : "Sign in"}</motion.h1>
          <motion.p variants={itemSlideUp} className="va-sub">
            {adminSignIn
              ? location.state?.adminSessionExpired
                ? "Your session has ended. Sign in again to continue."
                : "Use your Platform Administrator account."
              : "Choose your account type to continue"}
          </motion.p>

          {!adminSignIn && <motion.div variants={itemSlideUp} className="va-role-tabs">
            {[
              { id: "shopper", label: "Shopper", icon: "bi-person-fill" },
              { id: "seller", label: "Store Owner", icon: "bi-shop" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`va-role-btn ${role === tab.id ? "active" : ""}`}
                onClick={() => setRole(tab.id)}
              >
                {role === tab.id && (
                  <motion.span
                    layoutId="loginRolePill"
                    className="va-role-pill-bg"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  />
                )}
                <i className={`bi ${tab.icon}`} /> {tab.label}
              </button>
            ))}
          </motion.div>}

          <form className="va-form" onSubmit={handleSubmit}>
            <motion.div variants={itemSlideUp} className="va-field">
              <label htmlFor="login-email">Email Address</label>
              <div className="va-input-wrap">
                <i className="bi bi-envelope" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </motion.div>

            <motion.div variants={itemSlideUp} className="va-field">
              <label htmlFor="login-pass">Password</label>
              <div className="va-input-wrap">
                <i className="bi bi-lock" />
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </motion.div>

            {!adminSignIn && <motion.div variants={itemSlideUp} className="va-row-between">
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  defaultChecked
                  style={{ accentColor: "#0F5C45" }}
                />
                <span>Remember me</span>
              </label>
              <Link to="/login">Forgot password?</Link>
            </motion.div>}

            {error && (
              <p role="alert" style={{ color: "#c0392b", fontSize: "13.5px", margin: "0 0 12px" }}>
                <i className="bi bi-exclamation-circle" /> {error}
              </p>
            )}

            <motion.button
              variants={itemSlideUp}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="submit"
              className="va-submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <i className="bi bi-check-circle-fill" /> Welcome back...
                </>
              ) : (
                <>
                  {adminSignIn ? "Sign in" : `Sign in as ${role === "shopper" ? "Shopper" : "Store Owner"}`}{" "}
                  <i className="bi bi-arrow-right" />
                </>
              )}
            </motion.button>
          </form>

          <motion.p variants={itemSlideUp} className="va-switch-text">
            {adminSignIn ? <Link to="/login">Shopper or store owner sign-in</Link> : (
              <>New to Vendra? <Link to="/register">Create an account</Link></>
            )}
          </motion.p>
        </motion.div>
      </motion.div>
    </div>
  );
}
