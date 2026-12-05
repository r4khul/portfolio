"use client";

import { useEffect, useRef } from "react";

/*
 * A popper for a solved cube: a burst of tiny mirror tiles, each a chrome
 * square in a black frame like the cube's own, flashing as it tumbles, with a
 * soft ring of light going out from where the cube is. Drawn on one canvas,
 * gone in about three seconds.
 */

type Tile = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  spin: number;
  flip: number;
  flipRate: number;
  life: number;
};

export function Celebration({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const scale = Math.max(0.7, Math.min(1.3, Math.min(w, h) / 700));
    const tiles: Tile[] = Array.from({ length: 150 }, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.7;
      const speed = (380 + Math.random() * 720) * scale;
      const s = (5 + Math.random() * 8) * scale;
      return {
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 160 * scale,
        w: s,
        h: s * (0.7 + Math.random() * 0.6),
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 14,
        flip: Math.random() * Math.PI * 2,
        flipRate: 6 + Math.random() * 10,
        life: 2.2 + Math.random() * 1.1,
      };
    });

    let raf = 0;
    let last = performance.now();
    let t = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, w, h);

      // the ring of light
      if (t < 0.9) {
        const k = t / 0.9;
        ctx.beginPath();
        ctx.arc(x, y, 40 + k * Math.max(w, h) * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(230, 234, 240, ${0.45 * (1 - k) ** 2})`;
        ctx.lineWidth = 2 + (1 - k) * 10;
        ctx.stroke();
      }

      let alive = 0;
      for (const p of tiles) {
        if (t > p.life) continue;
        alive++;
        p.vx *= 0.986;
        p.vy = p.vy * 0.986 + 980 * scale * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.flip += p.flipRate * dt;

        const face = Math.cos(p.flip);
        const glint = Math.abs(face);
        const l = 34 + glint ** 3 * 62;
        const fade = Math.min(1, (p.life - t) / 0.5);

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(1, Math.max(0.08, glint));
        const fw = p.w;
        const fh = p.h;
        ctx.fillStyle = "#08090a";
        ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
        const g = ctx.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2);
        g.addColorStop(0, `hsl(214 9% ${Math.min(98, l + 10)}%)`);
        g.addColorStop(0.55, `hsl(214 6% ${Math.max(10, l - 8)}%)`);
        g.addColorStop(1, `hsl(214 9% ${Math.min(98, l + 4)}%)`);
        ctx.fillStyle = g;
        const b = Math.max(1, fw * 0.14);
        ctx.fillRect(-fw / 2 + b, -fh / 2 + b, fw - b * 2, fh - b * 2);
        ctx.restore();
      }

      if (alive || t < 0.9) raf = requestAnimationFrame(tick);
      else done.current();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [x, y]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[70] size-full" aria-hidden />;
}
