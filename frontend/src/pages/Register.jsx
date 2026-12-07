import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import "../css/auth-editorial.css";
import { register } from "../api/vendra";

const panelStagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.22 },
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

export default function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState("shopper");
  const [fullName, setFullName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState("");

  // POST /api/auth/register (shoppers only — store owners are created by the admin)
  async function handleRegister(e) {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    if (role !== "shopper") {
      setError("Store owner accounts are created by the Vendra admin. Choose Shopper to sign up now.");
      return;
    }
    if (password.length < 10) {
      setError("Password must contain at least 10 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const [firstName, ...rest] = fullName.trim().split(/\s+/);
      await register(email.trim().toLowerCase(), password, {
        name: fullName.trim(),
        firstName: firstName || "",
        lastName: rest.join(" ")
      });
      setTimeout(() => navigate("/"), 550);
    } catch (err) {
      setError(err.status === 409 ? "This email is already registered." : err.message);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="va-page">
      <motion.div
        className="va-shell"
        initial={{ opacity: 0, scale: 0.96, y: 26 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Left Emerald Showcase Panel */}
        <motion.div
          className="va-visual-panel"
          initial={{ opacity: 0, x: -32 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="va-aurora-orb"
            animate={{ scale: [1, 1.18, 1], opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="va-aurora-orb-secondary"
            animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.9, 0.6] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          />

          <div style={{ position: "relative", zIndex: 2 }}>
            <motion.span
              className="va-brand-pill"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              <i className="bi bi-stars" /> JOIN VENDRA MARKETPLACE
            </motion.span>

            <AnimatePresence mode="wait">
              <motion.div
                key={role}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.32 }}
              >
                <h2>
                  {role === "shopper" ? (
                    <>
                      Shop 100+ stores,
                      <br />
                      <em>check out once.</em>
                    </>
                  ) : (
                    <>
                      Launch your boutique,
                      <br />
                      <em>reach thousands.</em>
                    </>
                  )}
                </h2>
                <p>
                  {role === "shopper"
                    ? "Create your free shopper pass to collect items across independent boutiques in one unified cart."
                    : "Open your verified Vendra storefront and let shoppers add your products straight into their shared cart."}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <motion.div
            className="va-perks"
            variants={panelStagger}
            initial="hidden"
            animate="visible"
            style={{ position: "relative", zIndex: 2 }}
          >
            <motion.div
              variants={itemSlideUp}
              whileHover={{ x: 6 }}
              className="va-perk-item"
            >
              <i className="bi bi-check2-circle" />
              <span>Free express shipping on combined orders over $50</span>
            </motion.div>
            <motion.div
              variants={itemSlideUp}
              whileHover={{ x: 6 }}
              className="va-perk-item"
            >
              <i className="bi bi-shield-check" />
              <span>Instant buyer &amp; seller protection with Vendra Pay</span>
            </motion.div>
            <motion.div
              variants={itemSlideUp}
              whileHover={{ x: 6 }}
              className="va-perk-item"
            >
              <i className="bi bi-lightning-charge-fill" />
              <span>Zero setup fees — start in under 60 seconds</span>
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Right Register Form */}
        <motion.div
          className="va-form-panel"
          variants={panelStagger}
          initial="hidden"
          animate="visible"
        >
          <motion.h1 variants={itemSlideUp}>Create account</motion.h1>
          <motion.p variants={itemSlideUp} className="va-sub">
            Join as a shopper or open your own storefront
          </motion.p>

          {/* Animated Sliding Role Switcher */}
          <motion.div variants={itemSlideUp} className="va-role-tabs">
            {[
              { id: "shopper", label: "Shopper Account", icon: "bi-person-fill" },
              { id: "seller", label: "Open a Store", icon: "bi-shop" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`va-role-btn ${role === tab.id ? "active" : ""}`}
                onClick={() => setRole(tab.id)}
              >
                {role === tab.id && (
                  <motion.span
                    layoutId="registerRolePill"
                    className="va-role-pill-bg"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  />
                )}
                <i className={`bi ${tab.icon}`} /> {tab.label}
              </button>
            ))}
          </motion.div>

          <form className="va-form" onSubmit={handleRegister}>
            <motion.div variants={itemSlideUp} className="va-field">
              <label htmlFor="reg-name">Full Name</label>
              <div className="va-input-wrap">
                <i className="bi bi-person" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jana Khoury"
                />
              </div>
            </motion.div>

            <AnimatePresence initial={false}>
              {role === "seller" && (
                <motion.div
                  key="store-field"
                  className="va-field"
                  initial={{ opacity: 0, height: 0, y: -8 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                  style={{ overflow: "hidden" }}
                >
                  <label htmlFor="reg-store">Boutique / Store Name</label>
                  <div className="va-input-wrap">
                    <i className="bi bi-shop" />
                    <input
                      id="reg-store"
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="e.g. Studio Emerald"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div variants={itemSlideUp} className="va-field">
              <label htmlFor="reg-email">Email Address</label>
              <div className="va-input-wrap">
                <i className="bi bi-envelope" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </motion.div>

            <motion.div variants={itemSlideUp} className="va-field">
              <label htmlFor="reg-pass">Password</label>
              <div className="va-input-wrap">
                <i className="bi bi-lock" />
                <input
                  id="reg-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                />
              </div>
            </motion.div>

            {error && (
              <p role="alert" style={{ color: "#c0392b", fontSize: "13.5px", margin: "0 0 12px" }}>
                <i className="bi bi-exclamation-circle" /> {error}
              </p>
            )}

            <motion.button
              variants={itemSlideUp}
              whileHover={{ scale: 1.015, y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="submit"
              className="va-submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <i className="bi bi-check-circle-fill" /> Creating your space...
                </>
              ) : (
                <>
                  {role === "shopper" ? "Create Shopper Account" : "Launch My Store"}{" "}
                  <i className="bi bi-arrow-right" />
                </>
              )}
            </motion.button>
          </form>

          <motion.p variants={itemSlideUp} className="va-switch-text">
            Already have a Vendra account? <Link to="/login">Sign in</Link>
          </motion.p>
        </motion.div>
      </motion.div>
    </div>
  );
}