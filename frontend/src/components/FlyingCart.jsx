import { useState } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useVelocity,
  useMotionValueEvent
} from "motion/react";

export default function FlyingCart({ products }) {
  const { scrollYProgress } = useScroll();
  const [count, setCount] = useState(0);

  // السلة تتنقل يمين/يسار حسب السكرول (بوحدة vw)
  const xRaw = useTransform(
    scrollYProgress,
    [0, 0.2, 0.4, 0.6, 0.8, 1],
    [38, -38, 38, -38, 38, 0]
  );
  const xSpring = useSpring(xRaw, { stiffness: 70, damping: 18 });
  const x = useTransform(xSpring, v => `${v}vw`);

  // ميلان خفيف حسب سرعة السكرول (إحساس حركة)
  const velocity = useVelocity(scrollYProgress);
  const rotateRaw = useTransform(velocity, [-2, 0, 2], [-14, 0, 14]);
  const rotate = useSpring(rotateRaw, { stiffness: 120, damping: 15 });

  // كل ما تنزل بالصفحة، منتج جديد بنزل بالسلة
  useMotionValueEvent(scrollYProgress, "change", v => {
    const next = Math.min(
      products.length,
      Math.floor(v * (products.length + 1))
    );
    setCount(c => (c === next ? c : next));
  });

  return (
    <motion.div
      aria-hidden="true"
      className="flying-cart"
      style={{ x, rotate }}
    >
      <div className="flying-cart-items">
        <AnimatePresence>
          {products.slice(0, count).map((p, i) => (
            <motion.img
              key={p.name}
              src={p.image}
              alt=""
              style={{ zIndex: i }}
              initial={{ y: -120, opacity: 0, scale: 1.6, rotate: -20 }}
              animate={{ y: 0, opacity: 1, scale: 1, rotate: (i - 1) * 8 }}
              exit={{ y: -60, opacity: 0, scale: 0.6 }}
              transition={{ type: "spring", stiffness: 180, damping: 14 }}
            />
          ))}
        </AnimatePresence>
      </div>

      <i className="bi bi-cart3" />

      <AnimatePresence mode="popLayout">
        {count > 0 && (
          <motion.span
            key={count}
            className="flying-cart-badge"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
          >
            {count}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}