/**
 * Partículas e confetes em <canvas>, nas cores permitidas da marca.
 * Coordenadas relativas ao próprio canvas (que cobre a área visível do player),
 * para funcionar igual em tela cheia, no preview em moldura de celular e no pacote exportado.
 */
import { CONFETTI_COLORS } from "@/brand/saipos";

interface Particle {
  x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number;
  c: string; circle: boolean; t: number; life: number; g: number;
}

export interface BurstOptions {
  spread?: number;
  colors?: readonly string[];
  size?: number;
  gravity?: number;
  life?: number;
  circlesOnly?: boolean;
}

export class Confetti {
  private parts: Particle[] = [];
  private raf = 0;
  private ctx: CanvasRenderingContext2D | null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d");
  }

  private fit() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(r.width * dpr);
    const h = Math.round(r.height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { w: r.width, h: r.height, dpr };
  }

  burst(x: number, y: number, n: number, o: BurstOptions = {}) {
    const { spread = 6, colors = CONFETTI_COLORS, size = 8, gravity = 0.18, life = 70, circlesOnly = false } = o;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random()) * spread;
      this.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spread * 0.6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        s: size * (0.6 + Math.random() * 0.8), c: colors[(Math.random() * colors.length) | 0], circle: circlesOnly || Math.random() < 0.4,
        t: 0, life: life * (0.7 + Math.random() * 0.6), g: gravity,
      });
    }
    this.start();
  }

  rain(n: number) {
    const { w } = this.fit();
    for (let i = 0; i < n; i++) this.burst(Math.random() * w, -20 - Math.random() * 200, 1, { spread: 1.5, gravity: 0.08, life: 220, size: 10 });
  }

  private start() {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h, dpr } = this.fit();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.parts = this.parts.filter((p) => p.t < p.life && p.y < h + 40);
    for (const p of this.parts) {
      p.t++; p.vy += p.g; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.c;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      if (p.circle) {
        ctx.beginPath();
        ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    this.raf = this.parts.length ? requestAnimationFrame(this.tick) : 0;
    if (!this.raf) ctx.clearRect(0, 0, w, h);
  };

  destroy() {
    cancelAnimationFrame(this.raf);
    this.parts = [];
  }
}
