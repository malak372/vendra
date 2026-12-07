import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export default function PaymentCard3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 340;
    const height = container.clientHeight || 240;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const orangeGlow = new THREE.PointLight(0xf28c28, 3, 10);
    orangeGlow.position.set(-2, 1.5, 3);
    scene.add(orangeGlow);

    // Build Luxury 3D Credit Card
    const cardGroup = new THREE.Group();
    scene.add(cardGroup);

    // Canvas Texture for Front of Card (Emerald + Tangerine + White)
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 1024, 640);
    grad.addColorStop(0, "#06291e");
    grad.addColorStop(0.55, "#0F5C45");
    grad.addColorStop(1, "#1e8263");
    ctx.fillStyle = grad;
    ctx.roundRect(0, 0, 1024, 640, 48);
    ctx.fill();

    // Tangerine accent wave
    ctx.fillStyle = "rgba(242, 140, 40, 0.25)";
    ctx.beginPath();
    ctx.arc(860, 140, 260, 0, Math.PI * 2);
    ctx.fill();

    // Brand Name
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText("VENDRA PAY", 64, 96);

    ctx.fillStyle = "#F28C28";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("MULTI-STORE PASS", 64, 134);

    // Card Number
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 40px monospace";
    ctx.fillText("4921  ••••  ••••  8842", 64, 430);

    // Card Holder & Expiry
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "22px sans-serif";
    ctx.fillText("UNIFIED CHECKOUT", 64, 535);
    ctx.fillText("VALID THRU 11/29", 720, 535);

    const frontTex = new THREE.CanvasTexture(canvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;

    const cardBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.0, 0.08),
      [
        new THREE.MeshStandardMaterial({ color: 0xf28c28, metalness: 0.85, roughness: 0.2 }),
        new THREE.MeshStandardMaterial({ color: 0xf28c28, metalness: 0.85, roughness: 0.2 }),
        new THREE.MeshStandardMaterial({ color: 0xf28c28, metalness: 0.85, roughness: 0.2 }),
        new THREE.MeshStandardMaterial({ color: 0xf28c28, metalness: 0.85, roughness: 0.2 }),
        new THREE.MeshStandardMaterial({ map: frontTex, metalness: 0.35, roughness: 0.25 }),
        new THREE.MeshStandardMaterial({ color: 0x072d21, metalness: 0.5, roughness: 0.3 }),
      ]
    );
    cardGroup.add(cardBody);

    // Metallic Tangerine EMV Chip
    const chip = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.36, 0.095),
      new THREE.MeshStandardMaterial({ color: 0xffb35c, metalness: 0.92, roughness: 0.18 })
    );
    chip.position.set(-1.05, 0.12, 0.005);
    cardGroup.add(chip);

    // Contactless Wave Rings
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.018, 10, 24, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf28c28, emissiveIntensity: 0.4 })
    );
    ring.position.set(1.15, 0.55, 0.05);
    ring.rotation.z = -0.6;
    cardGroup.add(ring);

    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth 3D floating & showcase rotation in place
      cardGroup.position.y = Math.sin(t * 2) * 0.09;
      cardGroup.rotation.y = Math.sin(t * 1.1) * 0.42;
      cardGroup.rotation.x = Math.cos(t * 1.3) * 0.12;
      cardGroup.rotation.z = Math.sin(t * 0.9) * 0.05;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        width: "100%",
        height: "250px",
        display: "grid",
        placeItems: "center",
      }}
    />
  );
}