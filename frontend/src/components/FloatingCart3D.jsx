import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const CART_ITEMS = [
  { name: "Wireless Headphones", price: 79 },
  { name: "Classic Women Watch", price: 129 },
  { name: "Running Sneakers", price: 95 },
  { name: "Floral Perfume", price: 58 },
];

export default function FloatingCart3D() {
  const mountRef = useRef(null);
  const [collectedCount, setCollectedCount] = useState(0);
  const [totalPrice, setTotalPrice] = useState(0);
  const [isDockedAtPayment, setIsDockedAtPayment] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      35,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 1.35, 9.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(5, 8, 6);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xf28c28, 1.3);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // 3D Chrome Shopping Cart
    const cartGroup = new THREE.Group();
    scene.add(cartGroup);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.92,
      roughness: 0.12,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x0f5c45,
      metalness: 0.25,
      roughness: 0.35,
    });
    const tangerineMat = new THREE.MeshStandardMaterial({
      color: 0xf28c28,
      metalness: 0.2,
      roughness: 0.28,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x12201a,
      roughness: 0.75,
    });

    const basket = new THREE.Group();
    const wireH = new THREE.CylinderGeometry(0.018, 0.018, 1.48, 10);
    const wireD = new THREE.CylinderGeometry(0.018, 0.018, 0.98, 10);
    const wireV = new THREE.CylinderGeometry(0.018, 0.018, 0.82, 10);

    [-0.34, -0.04, 0.24, 0.46].forEach((y, idx) => {
      const s = 1 + idx * 0.06;
      const f = new THREE.Mesh(wireH, chromeMat);
      f.rotation.z = Math.PI / 2;
      f.scale.y = s;
      f.position.set(0, y, 0.47 + idx * 0.03);
      basket.add(f);

      const b = f.clone();
      b.position.z = -0.47 - idx * 0.02;
      basket.add(b);

      const l = new THREE.Mesh(wireD, chromeMat);
      l.rotation.x = Math.PI / 2;
      l.position.set(-0.74 * s, y, 0);
      basket.add(l);

      const r = l.clone();
      r.position.x = 0.74 * s;
      basket.add(r);
    });

    for (let x = -0.7; x <= 0.7; x += 0.23) {
      const vf = new THREE.Mesh(wireV, chromeMat);
      vf.position.set(x, 0.06, 0.5);
      vf.rotation.x = 0.09;
      basket.add(vf);

      const vb = vf.clone();
      vb.position.z = -0.49;
      vb.rotation.x = -0.06;
      basket.add(vb);
    }

    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.03, 0.9),
      emeraldMat
    );
    basePlate.position.y = -0.35;
    basket.add(basePlate);

    const rimFront = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 1.7, 12),
      tangerineMat
    );
    rimFront.rotation.z = Math.PI / 2;
    rimFront.position.set(0, 0.47, 0.55);
    basket.add(rimFront);

    const armL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.5, 12),
      chromeMat
    );
    armL.position.set(-0.76, 0.6, -0.6);
    armL.rotation.x = -0.55;
    basket.add(armL);

    const armR = armL.clone();
    armR.position.x = 0.76;
    basket.add(armR);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 1.6, 16),
      tangerineMat
    );
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.8, -0.74);
    basket.add(handle);

    cartGroup.add(basket);

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.04, 0.84),
      chromeMat
    );
    chassis.position.y = -0.55;
    cartGroup.add(chassis);

    const wheels = [];
    [
      [-0.56, -0.68, 0.36],
      [0.56, -0.68, 0.36],
      [-0.56, -0.68, -0.36],
      [0.56, -0.68, -0.36],
    ].forEach(([wx, wy, wz]) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.038, 12, 24),
        rubberMat
      );
      tire.rotation.y = Math.PI / 2;
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16),
        tangerineMat
      );
      hub.rotation.z = Math.PI / 2;
      wg.add(tire, hub);
      wg.position.set(wx, wy, wz);
      cartGroup.add(wg);
      wheels.push(wg);
    });

    // 4 Realistic 3D Products inside Cart
    const productMeshes = [];

    // 1. Headphones
    const hp = new THREE.Group();
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 14, 32, Math.PI),
      emeraldMat
    );
    const cupL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20),
      tangerineMat
    );
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.24, -0.02, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.24;
    hp.add(band, cupL, cupR);
    cartGroup.add(hp);
    productMeshes.push({
      mesh: hp,
      targetPos: new THREE.Vector3(-0.35, -0.04, 0.12),
      targetRot: new THREE.Euler(0.25, 0.4, -0.2),
      progress: 0,
    });

    // 2. Watch
    const watch = new THREE.Group();
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.035, 12, 28),
      emeraldMat
    );
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24),
      tangerineMat
    );
    dial.position.set(0, 0.17, 0);
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.045, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    face.position.set(0, 0.17, 0);
    watch.add(strap, dial, face);
    cartGroup.add(watch);
    productMeshes.push({
      mesh: watch,
      targetPos: new THREE.Vector3(0.32, -0.08, 0.16),
      targetRot: new THREE.Euler(0.4, -0.3, 0.25),
      progress: 0,
    });

    // 3. Sneakers
    const shoe = new THREE.Group();
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.14, 0.18),
      tangerineMat
    );
    upper.position.set(-0.04, 0.09, 0);
    shoe.add(sole, upper);
    cartGroup.add(shoe);
    productMeshes.push({
      mesh: shoe,
      targetPos: new THREE.Vector3(-0.22, 0.08, -0.14),
      targetRot: new THREE.Euler(-0.2, 0.5, 0.35),
      progress: 0,
    });

    // 4. Perfume
    const perfume = new THREE.Group();
    const bottle = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.3, 0.16),
      new THREE.MeshPhysicalMaterial({
        color: 0xffd6a5,
        transmission: 0.75,
        roughness: 0.08,
        ior: 1.5,
      })
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16),
      tangerineMat
    );
    cap.position.y = 0.2;
    perfume.add(bottle, cap);
    cartGroup.add(perfume);
    productMeshes.push({
      mesh: perfume,
      targetPos: new THREE.Vector3(0.28, 0.06, -0.12),
      targetRot: new THREE.Euler(0.15, -0.4, -0.18),
      progress: 0,
    });

    // Helper: Convert DOM element screen center to Three.js world coordinates
    function screenToWorld(clientX, clientY) {
      const ndcX = (clientX / window.innerWidth) * 2 - 1;
      const ndcY = -(clientY / window.innerHeight) * 2 + 1;
      const vec = new THREE.Vector3(ndcX, ndcY, 0.5);
      vec.unproject(camera);
      const dir = vec.sub(camera.position).normalize();
      const distance = -camera.position.z / dir.z;
      return camera.position.clone().add(dir.multiplyScalar(distance));
    }

    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Find all docking bays in the DOM (Hero + 4 Stores + Payment Dock)
      const docks = Array.from(document.querySelectorAll("[data-cart-dock]"));
      const viewportCenter = window.innerHeight * 0.52;

      let activeDock = docks[0] || null;
      let activeIndex = 0;
      let minDistance = Infinity;

      docks.forEach((el, idx) => {
        const rect = el.getBoundingClientRect();
        const elCenter = rect.top + rect.height / 2;
        const dist = Math.abs(elCenter - viewportCenter);
        if (dist < minDistance) {
          minDistance = dist;
          activeDock = el;
          activeIndex = idx;
        }
      });

      let targetWorld = new THREE.Vector3(2.2, 0, 0);
      let targetOpacity = 1;

      if (activeDock) {
        const rect = activeDock.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        // Clamp Y so when user scrolls past Payment Dock into Catalog/Footer, cart stays parked cleanly!
        const clampedCenterY = Math.min(
          rect.top + rect.height * 0.54,
          window.innerHeight * 0.65
        );
        targetWorld = screenToWorld(centerX, clampedCenterY);

        // If user scrolled way past the Payment Dock (into Catalog / Footer), fade & park cleanly
        if (activeIndex === docks.length - 1 && rect.bottom < 120) {
          targetOpacity = 0;
        }
      }

      const isPayment = activeIndex === docks.length - 1 && docks.length > 1;
      setIsDockedAtPayment((prev) => (prev !== isPayment ? isPayment : prev));

      // Smooth spring movement toward exact dock center
      const dx = targetWorld.x - cartGroup.position.x;
      const dy = targetWorld.y - cartGroup.position.y;
      const hopLift = Math.min(Math.hypot(dx, dy) * 0.25, 0.65);
      const idleFloat = Math.sin(t * 2.4) * 0.035;

      cartGroup.position.x += dx * 0.085;
      cartGroup.position.y += (dy + hopLift + idleFloat) * 0.1;

      // Scale smoothly (slightly larger on desktop, compact on mobile)
      const baseScale = window.innerWidth < 768 ? 0.62 : 0.88;
      const finalScale = baseScale * targetOpacity;
      cartGroup.scale.lerp(new THREE.Vector3(finalScale, finalScale, finalScale), 0.12);

      // Face left or right naturally depending on dock position
      const desiredYaw = targetWorld.x >= 0 ? -0.38 : 0.38;
      cartGroup.rotation.y += (desiredYaw + Math.sin(t * 1.2) * 0.06 - cartGroup.rotation.y) * 0.08;
      cartGroup.rotation.z = -dx * 0.22;
      cartGroup.rotation.x = hopLift * 0.2;

      wheels.forEach((w) => {
        w.rotation.z -= dx * 0.75 + 0.012;
      });

      // Trigger products smoothly as cart reaches each store (indices 1, 2, 3, 4)
      let count = 0;
      let total = 0;

      productMeshes.forEach((item, idx) => {
        const shouldCollect = activeIndex >= idx + 1;
        const targetP = shouldCollect ? 1 : 0;
        item.progress += (targetP - item.progress) * 0.08;

        if (item.progress < 0.02) {
          item.mesh.visible = false;
        } else {
          item.mesh.visible = true;
          const ease = 1 - Math.pow(1 - item.progress, 3);
          const startPos = new THREE.Vector3(idx % 2 === 0 ? -1.8 : 1.8, 1.7, 0.5);
          item.mesh.position.lerpVectors(startPos, item.targetPos, ease);
          item.mesh.position.y += Math.sin(ease * Math.PI) * 0.55;
          item.mesh.rotation.x = item.targetRot.x * ease + (1 - ease) * 1.6;
          item.mesh.rotation.y = item.targetRot.y * ease + t * 0.4 * (1 - ease);
          item.mesh.rotation.z = item.targetRot.z * ease;
          item.mesh.scale.setScalar(0.65 + 0.35 * ease);

          if (item.progress > 0.55) {
            count += 1;
            total += CART_ITEMS[idx].price;
          }
        }
      });

      setCollectedCount((prev) => (prev !== count ? count : prev));
      setTotalPrice((prev) => (prev !== total ? total : prev));

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <>
      <div ref={mountRef} aria-hidden="true" className="vc-canvas-layer" />

      <Link to="/cart" className="vc-hud" style={{ textDecoration: "none" }}>
        <span className="vc-hud-count">{collectedCount}</span>
        <span>
          {isDockedAtPayment
            ? `Ready to Pay · $${totalPrice}`
            : collectedCount === 0
            ? "Scroll to visit stores"
            : `${collectedCount}/4 Stores · $${totalPrice}`}
        </span>
        <i className="bi bi-arrow-right" style={{ color: "#F28C28" }} />
      </Link>
    </>
  );
}