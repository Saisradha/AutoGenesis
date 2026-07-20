"use client";

import { useEffect, useRef } from "react";

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  glowColor: string;
  phase: number;
  pulseSpeed: number;
  baseAlpha: number;
}

const COLORS = [
  { main: "#22C55E", glow: "rgba(34, 197, 94, 0.8)" },   // Emerald Green
  { main: "#10B981", glow: "rgba(16, 185, 129, 0.8)" },  // Mint Green
  { main: "#06B6D4", glow: "rgba(6, 182, 212, 0.75)" },  // Teal Cyan
  { main: "#8B5CF6", glow: "rgba(139, 92, 246, 0.75)" }, // Vivid Violet
];

export default function NetworkBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef<{ x: number; y: number }>({ x: -1000, y: -1000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Handle Resize
    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    // Track Mouse position for subtle attraction/parallax
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("mousemove", handleMouseMove);

    // Generate 60 nodes
    const nodeCount = 60;
    const nodes: Node[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const colorScheme = COLORS[Math.floor(Math.random() * COLORS.length)];
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
        radius: 2 + Math.random() * 2,
        color: colorScheme.main,
        glowColor: colorScheme.glow,
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.02 + Math.random() * 0.025,
        baseAlpha: 0.5 + Math.random() * 0.4,
      });
    }

    const maxDistance = 180;

    const drawFrame = () => {
      let time = Date.now() * 0.001;

      // 1. Rich multi-stop gradient canvas background with subtle animated color shift
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, "#030A07");
      bgGrad.addColorStop(0.35, "#06140D");
      bgGrad.addColorStop(0.7, "#091724");
      bgGrad.addColorStop(1, "#040912");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft Ambient Dynamic Moving Aurora Light Blobs
      const blob1X = width * (0.3 + 0.15 * Math.sin(time * 0.5));
      const blob1Y = height * (0.3 + 0.15 * Math.cos(time * 0.4));
      const g1 = ctx.createRadialGradient(blob1X, blob1Y, 20, blob1X, blob1Y, width * 0.55);
      g1.addColorStop(0, "rgba(34, 197, 94, 0.22)");
      g1.addColorStop(0.5, "rgba(6, 182, 212, 0.12)");
      g1.addColorStop(1, "rgba(34, 197, 94, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const blob2X = width * (0.75 - 0.18 * Math.cos(time * 0.6));
      const blob2Y = height * (0.7 + 0.15 * Math.sin(time * 0.5));
      const g2 = ctx.createRadialGradient(blob2X, blob2Y, 20, blob2X, blob2Y, width * 0.5);
      g2.addColorStop(0, "rgba(139, 92, 246, 0.18)");
      g2.addColorStop(0.5, "rgba(244, 63, 94, 0.10)");
      g2.addColorStop(1, "rgba(139, 92, 246, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // 3. Update & Draw Nodes
      for (let i = 0; i < nodeCount; i++) {
        const node = nodes[i];

        if (!isReducedMotion) {
          // Velocity perturbation (drift)
          node.vx += (Math.random() - 0.5) * 0.05;
          node.vy += (Math.random() - 0.5) * 0.05;

          // Cap speed
          const speed = Math.hypot(node.vx, node.vy);
          if (speed > 0.8) {
            node.vx = (node.vx / speed) * 0.8;
            node.vy = (node.vy / speed) * 0.8;
          }

          // Position update
          node.x += node.vx;
          node.y += node.vy;

          // Mouse parallax drift
          const dxMouse = mouseRef.current.x - node.x;
          const dyMouse = mouseRef.current.y - node.y;
          const distMouse = Math.hypot(dxMouse, dyMouse);
          if (distMouse < 220) {
            const factor = (1 - distMouse / 220) * 0.02;
            node.x += dxMouse * factor;
            node.y += dyMouse * factor;
          }

          // Gentle edge bouncing
          if (node.x < 10) { node.x = 10; node.vx *= -1; }
          if (node.x > width - 10) { node.x = width - 10; node.vx *= -1; }
          if (node.y < 10) { node.y = 10; node.vy *= -1; }
          if (node.y > height - 10) { node.y = height - 10; node.vy *= -1; }

          node.phase += node.pulseSpeed;
        }

        const alphaMult = 0.65 + 0.35 * Math.sin(node.phase);
        const currentAlpha = Math.min(1, node.baseAlpha * alphaMult);
        const currentRadius = node.radius * (0.85 + 0.3 * Math.sin(node.phase));

        // Node Soft Glow
        ctx.save();
        ctx.shadowColor = node.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = node.color;
        ctx.globalAlpha = currentAlpha;
        ctx.beginPath();
        ctx.arc(node.x, node.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Draw Constellation Network Connections
      ctx.lineWidth = 1.0;
      for (let i = 0; i < nodeCount; i++) {
        for (let j = i + 1; j < nodeCount; j++) {
          const n1 = nodes[i];
          const n2 = nodes[j];
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const dist = Math.hypot(dx, dy);

          if (dist < maxDistance) {
            const opacity = (1 - dist / maxDistance) * 0.38;
            ctx.save();
            ctx.globalAlpha = opacity;
            ctx.strokeStyle = n1.color;
            ctx.beginPath();
            ctx.moveTo(n1.x, n1.y);
            ctx.lineTo(n2.x, n2.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      if (!isReducedMotion && !document.hidden) {
        animId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    // Pause animation when tab is inactive
    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(animId);
      } else if (!isReducedMotion) {
        animId = requestAnimationFrame(drawFrame);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50 w-full h-full mix-blend-screen"
      style={{ opacity: 0.95 }}
    />
  );
}
