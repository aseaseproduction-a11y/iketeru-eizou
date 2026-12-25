import React, { useEffect, useMemo, useRef, useState } from "react";
import { ShieldAlert, Bot, UserX, Copy, Check, Play, Pause, Sparkles } from "lucide-react";
import rawData from "./motion_anti_patterns.json";

export interface MotionAntiPatternItem {
  id: string;
  category: "ai_slop" | "amateur";
  severity: "P0" | "P1";
  title: string;
  short_tag: string;
  why_bad: string;
  symptom: string;
  pro_fix: string;
  threshold: string;
  related_techs: string[];
  study_proof: string;
  source: string;
  demo_kind: string;
}

export const MOTION_ANTI_PATTERNS: MotionAntiPatternItem[] =
  (rawData as { items: MotionAntiPatternItem[] }).items;

export function buildAntiPatternPromptBlock(relatedTechIds?: string[]): string {
  const p0 = MOTION_ANTI_PATTERNS.filter((i) => i.severity === "P0");
  const matched = relatedTechIds?.length
    ? MOTION_ANTI_PATTERNS.filter(
        (i) => i.severity !== "P0" && i.related_techs.some((t) => relatedTechIds.includes(t))
      )
    : MOTION_ANTI_PATTERNS.filter((i) => i.severity !== "P0");
  const selected = [...p0, ...matched];
  const lastId = MOTION_ANTI_PATTERNS[MOTION_ANTI_PATTERNS.length - 1]?.id ?? "MAP-045";
  const lines = [
    `### 絶対禁止モーション・アンチパターン（AI臭・素人NG ガード：MAP-001〜${lastId}）`,
    "※以下は『素人っぽさ』『AI生成臭』の主因となるため絶対に実行しないこと：",
  ];
  for (const item of selected) {
    const cat = item.category === "ai_slop" ? "AI臭NG" : "素人NG";
    lines.push(
      `- **[${item.id}][${item.severity}/${cat}] ${item.title}** — 禁止: ${item.threshold} ／ 正解: ${item.pro_fix}`
    );
  }
  return lines.join("\n");
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}
function easeOutExpo(t: number) {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}
function easeOutCubic(t: number) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}
function easeInExpo(t: number) {
  const x = clamp01(t);
  return x <= 0 ? 0 : Math.pow(2, 10 * x - 10);
}
function bounceOut(t: number) {
  const x = clamp01(t);
  if (x < 1 / 2.75) return 7.5625 * x * x;
  if (x < 2 / 2.75) { const y = x - 1.5 / 2.75; return 7.5625 * y * y + 0.75; }
  if (x < 2.5 / 2.75) { const y = x - 2.25 / 2.75; return 7.5625 * y * y + 0.9375; }
  const y = x - 2.625 / 2.75; return 7.5625 * y * y + 0.984375;
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  kind: string,
  isPro: boolean,
  u: number,
  w: number,
  h: number
) {
  // Base deep navy canvas
  ctx.fillStyle = "#102337";
  ctx.fillRect(0, 0, w, h);

  const gold = "#FFD477";
  const cream = "#E8E1CD";
  const mint = "#94E2CE";
  const teal = "#09383D";
  const danger = "#F87171";

  const drawCard = (x: number, y: number, cw: number, ch: number, fill = "#1A324B", accent = gold) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, cw, ch);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 4, ch);
  };

  switch (kind) {
    case "linear_vs_snap": {
      const p = clamp01(u / 0.55);
      const t = isPro ? easeOutExpo(p) : p;
      const x = 14 + t * (w - 86);
      drawCard(x, h * 0.36, 68, 28, "#1D3854", isPro ? mint : danger);
      ctx.fillStyle = cream;
      ctx.fillRect(x + 12, h * 0.36 + 11, 38, 6);
      // velocity trail dots
      ctx.fillStyle = isPro ? "rgba(148,226,206,0.35)" : "rgba(248,113,113,0.35)";
      for (let i = 0; i < 6; i++) {
        const ti = isPro ? easeOutExpo(i / 5) : i / 5;
        ctx.beginPath();
        ctx.arc(14 + ti * (w - 86) + 34, h * 0.78, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "idle_wobble": {
      const enter = easeOutExpo(u / 0.25);
      const dy = !isPro && u > 0.25 ? Math.sin((u - 0.25) * Math.PI * 6) * 7 : 0;
      const sc = !isPro && u > 0.25 ? 1 + Math.sin((u - 0.25) * Math.PI * 6) * 0.05 : 1;
      ctx.save();
      ctx.translate(w / 2, h / 2 + dy + (1 - enter) * 24);
      ctx.scale(sc, sc);
      drawCard(-48, -16, 96, 32, "#1C3550", isPro ? gold : danger);
      ctx.fillStyle = cream;
      ctx.fillRect(-34, -3, 68, 6);
      ctx.restore();
      break;
    }
    case "rubber_bounce": {
      const p = clamp01(u / 0.55);
      const sc = isPro
        ? (p < 0.75 ? easeOutCubic(p / 0.75) * 1.04 : 1.04 - easeOutCubic((p - 0.75) / 0.25) * 0.04)
        : bounceOut(p) * 1.0;
      const yOff = isPro ? (1 - easeOutExpo(p)) * 22 : (1 - bounceOut(p)) * 46;
      ctx.save();
      ctx.translate(w / 2, h / 2 + yOff);
      ctx.scale(Math.max(0.05, sc), Math.max(0.05, isPro ? sc : 1 + (1 - bounceOut(p)) * 0.35));
      ctx.fillStyle = isPro ? gold : danger;
      ctx.fillRect(-42, -16, 84, 32);
      ctx.fillStyle = "#102337";
      ctx.fillRect(-26, -3, 52, 6);
      ctx.restore();
      break;
    }
    case "simultaneous_burst": {
      for (let i = 0; i < 3; i++) {
        const start = isPro ? i * 0.1 : 0;
        const t = easeOutExpo((u - start) / 0.32);
        const x = 18 + t * (w - 110);
        const y = 20 + i * 24;
        if (u >= start) {
          drawCard(x, y, 76, 17, "#1C3550", isPro ? gold : danger);
          ctx.fillStyle = cream;
          ctx.fillRect(x + 12, y + 6, 44, 5);
        }
      }
      break;
    }
    case "muddy_crossfade": {
      if (!isPro) {
        const a = clamp01((u - 0.3) / 0.4);
        ctx.fillStyle = "#17324F";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1 - a;
        ctx.fillStyle = gold;
        ctx.fillRect(w * 0.22, h * 0.28, 48, 44);
        ctx.globalAlpha = a;
        ctx.fillStyle = teal;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = mint;
        ctx.beginPath();
        ctx.arc(w * 0.62, h * 0.5, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        if (u < 0.46) {
          const p = easeInExpo((u - 0.22) / 0.24);
          ctx.fillStyle = gold;
          ctx.fillRect(w * 0.34 - p * w * 0.9, h * 0.28, 48, 44);
        } else {
          ctx.fillStyle = teal;
          ctx.fillRect(0, 0, w, h);
          const p = easeOutExpo((u - 0.46) / 0.28);
          ctx.fillStyle = mint;
          ctx.beginPath();
          ctx.arc(w * 1.15 - p * (w * 0.65), h * 0.5, 22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "broken_momentum": {
      if (!isPro) {
        if (u < 0.48) {
          // shrinks then stops dead
          const sc = 1 - easeOutCubic(clamp01(u / 0.32)) * 0.45;
          ctx.fillStyle = gold;
          ctx.fillRect(w / 2 - 28 * sc, h / 2 - 22 * sc, 56 * sc, 44 * sc);
        } else {
          // wrong reversed sign: grows from small!
          ctx.fillStyle = teal;
          ctx.fillRect(0, 0, w, h);
          const sc = 0.25 + easeOutCubic(clamp01((u - 0.48) / 0.35)) * 0.75;
          ctx.fillStyle = danger;
          ctx.fillRect(w / 2 - 28 * sc, h / 2 - 22 * sc, 56 * sc, 44 * sc);
        }
      } else {
        const sc = 1.1 - clamp01((u - 0.15) / 0.5) * 0.55;
        if (u >= 0.44) {
          ctx.fillStyle = teal;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.fillStyle = gold;
        ctx.fillRect(w / 2 - 28 * sc, h / 2 - 22 * sc, 56 * sc, 44 * sc);
      }
      break;
    }
    case "over_bloom": {
      const cx = w / 2;
      const cy = h / 2;
      if (!isPro) {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 62);
        g.addColorStop(0, "rgba(255,255,255,0.98)");
        g.addColorStop(0.45, "rgba(110,235,255,0.72)");
        g.addColorStop(1, "rgba(16,35,55,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else {
        for (const dx of [-16, 16]) {
          const g = ctx.createRadialGradient(cx + dx, cy, 2, cx + dx, cy, 14);
          g.addColorStop(0, "rgba(148,226,206,0.95)");
          g.addColorStop(0.55, "rgba(148,226,206,0.28)");
          g.addColorStop(1, "rgba(16,35,55,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx + dx, cy, 14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = isPro ? "#E8FFF9" : "#FFFFFF";
      ctx.fillRect(cx - 22, cy - 12, 12, 24);
      ctx.fillRect(cx + 10, cy - 12, 12, 24);
      break;
    }
    case "random_noise": {
      if (!isPro) {
        for (let i = 0; i < 18; i++) {
          const px = ((i * 37 + Math.floor(u * 120)) % (w - 10)) + 5;
          const py = ((i * 23 + Math.floor(u * 70)) % (h - 10)) + 5;
          ctx.fillStyle = i % 2 ? "rgba(248,113,113,0.45)" : "rgba(56,189,248,0.45)";
          ctx.fillRect(px, py, 4, 4);
        }
        const j = Math.sin(u * 90) * 5;
        ctx.fillStyle = "rgba(248,113,113,0.7)";
        ctx.fillRect(w / 2 - 40 + j, h / 2 - 12, 80, 24);
        ctx.fillStyle = "rgba(56,189,248,0.7)";
        ctx.fillRect(w / 2 - 40 - j, h / 2 - 12, 80, 24);
        ctx.fillStyle = cream;
        ctx.fillRect(w / 2 - 40, h / 2 - 12, 80, 24);
      } else {
        const hit = u > 0.44 && u < 0.5;
        const shift = hit ? (u < 0.47 ? 8 : -8) : 0;
        ctx.fillStyle = u >= 0.47 ? mint : gold;
        ctx.fillRect(w / 2 - 40, h / 2 - 18, 80, 12);
        ctx.fillRect(w / 2 - 40 + shift, h / 2 - 6, 80, 12);
        ctx.fillRect(w / 2 - 40, h / 2 + 6, 80, 12);
      }
      break;
    }
    case "floating_headline": {
      const p = clamp01(u / 0.65);
      // receding corridor rings
      ctx.strokeStyle = "rgba(186,203,222,0.28)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const s = 1 - ((p + i * 0.33) % 1) * 0.65;
        ctx.strokeRect(w / 2 - 68 * s, h / 2 - 36 * s, 136 * s, 72 * s);
      }
      const sc = isPro ? 1 : 1 - easeOutCubic(p) * 0.42;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(sc, sc);
      ctx.fillStyle = isPro ? gold : danger;
      ctx.fillRect(-38, -8, 76, 16);
      ctx.restore();
      break;
    }
    case "buzzing_vs_twos": {
      const f = Math.floor(u * 48);
      const step = isPro ? Math.floor(f / 2) : f;
      const jit = f < 34 ? (((step * 17) % 5) - 2) * (isPro ? 1.4 : 2.2) : 0;
      ctx.strokeStyle = isPro ? gold : danger;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 34 + jit, h / 2 - 22 - jit * 0.7, 68, 44, 10);
      ctx.stroke();
      ctx.fillStyle = mint;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 24, h / 2 - 14, 48, 28, 6);
      ctx.fill();
      break;
    }
    case "broken_still": {
      if (!isPro) {
        ctx.fillStyle = "#334155";
        ctx.fillRect(4, 6, 90, 22);
        ctx.fillStyle = "#64748B";
        ctx.fillRect(10, 14, 70, 6);
        ctx.fillStyle = danger;
        ctx.fillRect(w - 50, h - 22, 46, 18);
      } else {
        ctx.fillStyle = gold;
        ctx.fillRect(24, h * 0.34, 28, 4);
        ctx.fillStyle = cream;
        ctx.fillRect(24, h * 0.46, 98, 12);
        ctx.fillStyle = "rgba(232,225,205,0.55)";
        ctx.fillRect(24, h * 0.66, 68, 6);
      }
      break;
    }
    case "flat_parallax": {
      const p = clamp01(u / 0.75);
      const t = easeOutCubic(p);
      // far, mid, near bars
      const x1 = 16 + t * (isPro ? 18 : 68);
      const x2 = 24 + t * (isPro ? 44 : 68);
      const x3 = 32 + t * (isPro ? 82 : 68);
      ctx.fillStyle = "rgba(186,203,222,0.35)";
      ctx.fillRect(x1, 18, 44, 16);
      ctx.fillStyle = mint;
      ctx.fillRect(x2, 42, 48, 18);
      ctx.fillStyle = isPro ? gold : danger;
      ctx.fillRect(x3, 68, 52, 20);
      break;
    }
    case "drunk_camera": {
      const p = clamp01(u / 0.7);
      const x = isPro ? w * 0.2 + easeOutExpo(p) * (w * 0.6) : w * 0.2 + p * (w * 0.6) + Math.sin(p * Math.PI * 3) * 14;
      const y = isPro ? h * 0.5 : h * 0.5 + Math.sin(p * Math.PI * 2.5) * 18;
      ctx.strokeStyle = isPro ? "rgba(148,226,206,0.35)" : "rgba(248,113,113,0.4)";
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const s = i / 20;
        const px = isPro ? w * 0.2 + easeOutExpo(s) * (w * 0.6) : w * 0.2 + s * (w * 0.6) + Math.sin(s * Math.PI * 3) * 14;
        const py = isPro ? h * 0.5 : h * 0.5 + Math.sin(s * Math.PI * 2.5) * 18;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = isPro ? mint : danger;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "white_clip": {
      ctx.fillStyle = isPro ? "#E8E1CD" : "#FFFFFF";
      ctx.fillRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = isPro ? "#102337" : "#CBD5E1";
      ctx.fillRect(30, h / 2 - 9, w - 60, 18);
      if (!isPro) {
        ctx.strokeStyle = danger;
        ctx.lineWidth = 2;
        ctx.strokeRect(14, 14, w - 28, h - 28);
      }
      break;
    }
    case "cramped_collision": {
      const p = easeOutExpo(clamp01(u / 0.55));
      if (!isPro) {
        ctx.fillStyle = danger;
        ctx.fillRect(w / 2 - 44 + p * 22, h / 2 - 14 + p * 8, 46, 20);
        ctx.fillStyle = cream;
        ctx.fillRect(w / 2 - 6 - p * 22, h / 2 + 2 - p * 8, 56, 20);
      } else {
        const hStep = easeOutCubic(clamp01(u / 0.3));
        const vStep = easeOutCubic(clamp01((u - 0.25) / 0.3));
        ctx.fillStyle = gold;
        ctx.fillRect(w / 2 - 18 - hStep * 36, h / 2 - 22 + vStep * 12, 30, 20);
        ctx.fillStyle = cream;
        ctx.fillRect(w / 2 - 26 + hStep * 18, h / 2 + 12 - vStep * 22, 62, 20);
      }
      break;
    }
    case "wobbling_chrome": {
      const p = easeOutExpo(clamp01(u / 0.55));
      const navShift = isPro ? 0 : Math.sin(p * Math.PI) * 14;
      ctx.fillStyle = "#1D3550";
      ctx.fillRect(14, 14 + navShift, 34, h - 28);
      ctx.fillStyle = isPro ? mint : danger;
      ctx.fillRect(20, 24 + navShift, 22, 5);
      ctx.fillRect(20, 36 + navShift, 18, 5);
      // right content card
      ctx.fillStyle = "#243F5E";
      ctx.fillRect(58, 18 + (1 - p) * 28, w - 72, 24);
      ctx.fillStyle = gold;
      ctx.fillRect(58, 50 + (1 - p) * 20, w - 72, 24);
      break;
    }
    case "clipped_bounds": {
      const p = easeOutExpo(clamp01(u / 0.5));
      if (!isPro) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(w / 2 - 32, h / 2 - 20, 64, 40);
        ctx.clip();
        const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 44);
        g.addColorStop(0, "rgba(255,212,119,0.95)");
        g.addColorStop(1, "rgba(255,212,119,0.2)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        ctx.strokeStyle = danger;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(w / 2 - 32, h / 2 - 20, 64, 40);
        ctx.setLineDash([]);
      } else {
        const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 34 * (0.7 + 0.3 * p));
        g.addColorStop(0, "rgba(255,212,119,0.9)");
        g.addColorStop(1, "rgba(16,35,55,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 36, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "inconsistent_look": {
      const cut = u > 0.5;
      if (!isPro) {
        ctx.fillStyle = cut ? "#4C1D95" : "#0F291E";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = cut ? "#F43F5E" : "#FACC15";
        ctx.fillRect(24, 24, 56, 48);
        ctx.fillStyle = cut ? "#38BDF8" : "#A3E635";
        ctx.fillRect(92, 36, 44, 24);
      } else {
        ctx.fillStyle = cut ? teal : "#102337";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = gold;
        ctx.fillRect(28, 28, 48, 40);
        ctx.fillStyle = cream;
        ctx.fillRect(86, 38, 52, 20);
      }
      break;
    }
    case "audio_desync": {
      const visHit = u >= 0.35;
      const audHit = isPro ? u >= 0.35 && u < 0.52 : u >= 0.5 && u < 0.67;
      if (visHit) {
        ctx.fillStyle = gold;
        ctx.fillRect(w / 2 - 36, 20, 72, 28);
      }
      // sound wave bar at bottom
      ctx.fillStyle = audHit ? (isPro ? mint : danger) : "rgba(255,255,255,0.18)";
      for (let i = 0; i < 9; i++) {
        const bh = audHit ? 8 + ((i * 7) % 14) : 4;
        ctx.fillRect(w / 2 - 40 + i * 10, h - 14 - bh, 5, bh);
      }
      break;
    }
    default: {
      // loop_hitch
      const p = !isPro && u > 0.85 ? 0.85 : u;
      const angle = p * Math.PI * 2;
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isPro ? mint : u > 0.85 ? danger : gold;
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(angle) * 24, h / 2 + Math.sin(angle) * 24, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

function AntiPatternCanvas({ kind, playing }: { kind: string; playing: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const inViewRef = useRef<boolean>(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inViewRef.current = Boolean(entries[0]?.isIntersecting);
            },
            { rootMargin: "100px" }
          )
        : null;
    io?.observe(el);
    if (!io) inViewRef.current = true;

    const ctx = el.getContext("2d");
    if (!ctx) return;
    const W = 320;
    const H = 104;
    const HALF = 158;
    const t0 = performance.now();

    const render = (now: number) => {
      const u = playing ? ((now - t0) % 2400) / 2400 : 0.42;
      ctx.clearRect(0, 0, W, H);
      // Left: NG
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, HALF, H);
      ctx.clip();
      drawHalf(ctx, kind, false, u, HALF, H);
      ctx.restore();
      // Right: PRO
      ctx.save();
      ctx.translate(HALF + 4, 0);
      ctx.beginPath();
      ctx.rect(0, 0, HALF, H);
      ctx.clip();
      drawHalf(ctx, kind, true, u, HALF, H);
      ctx.restore();
      // Center divider
      ctx.fillStyle = "#080D14";
      ctx.fillRect(HALF, 0, 4, H);
      // Corner labels
      ctx.font = "bold 9px Consolas, monospace";
      ctx.fillStyle = "rgba(239,68,68,0.9)";
      ctx.fillRect(4, 4, 34, 14);
      ctx.fillStyle = "#FFF";
      ctx.fillText("× NG", 8, 14);
      ctx.fillStyle = "rgba(16,185,129,0.92)";
      ctx.fillRect(HALF + 8, 4, 40, 14);
      ctx.fillStyle = "#041A12";
      ctx.fillText("✓ PRO", HALF + 12, 14);
    };

    render(t0);
    const loop = (now: number) => {
      if (inViewRef.current && playing) {
        render(now);
      }
      raf = requestAnimationFrame(loop);
    };
    if (playing) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [kind, playing]);

  return (
    <canvas
      ref={ref}
      width={320}
      height={104}
      className="w-full h-auto rounded-lg border border-white/10 block bg-[#102337]"
    />
  );
}

export default function MotionAntiPatterns({
  query,
  openTech,
  techName,
}: {
  query?: string;
  openTech: (techId: string) => void;
  techName: (techId: string) => string;
}) {
  const [cat, setCat] = useState<"all" | "ai_slop" | "amateur" | "p0">("all");
  const [playing, setPlaying] = useState(true);
  const [copiedAll, setCopiedAll] = useState(false);

  const items = useMemo(() => {
    const q = (query || "").trim().toLowerCase();
    return MOTION_ANTI_PATTERNS.filter((item) => {
      if (cat === "ai_slop" && item.category !== "ai_slop") return false;
      if (cat === "amateur" && item.category !== "amateur") return false;
      if (cat === "p0" && item.severity !== "P0") return false;
      if (!q) return true;
      const hay = `${item.id} ${item.title} ${item.short_tag} ${item.why_bad} ${item.symptom} ${item.pro_fix} ${item.study_proof} ${item.related_techs.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [cat, query]);

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(buildAntiPatternPromptBlock());
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const aiSlopCount = useMemo(() => MOTION_ANTI_PATTERNS.filter((i) => i.category === "ai_slop").length, []);
  const amateurCount = useMemo(() => MOTION_ANTI_PATTERNS.filter((i) => i.category === "amateur").length, []);
  const p0Count = useMemo(() => MOTION_ANTI_PATTERNS.filter((i) => i.severity === "P0").length, []);
  const lastMapId = MOTION_ANTI_PATTERNS[MOTION_ANTI_PATTERNS.length - 1]?.id ?? "MAP-045";

  return (
    <section
      id="motion-anti-patterns"
      data-anti-patterns=""
      className="mt-10 rounded-2xl border border-rose-500/30 bg-[oklch(0.11_0.012_18/0.85)] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold tracking-wider uppercase">
              <ShieldAlert className="w-3 h-3" /> ANTI-PATTERNS v2.0
            </span>
            <span className="text-[11px] font-mono tabular-nums text-rose-200/80">
              MAP-001〜{lastMapId}（AI臭 {aiSlopCount} ＋ 素人NG {amateurCount}）
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white">
            モーション図鑑アンチパターン集（素人っぽさ・AIっぽさを防ぐ {MOTION_ANTI_PATTERNS.length} か条）
          </h2>
          <p className="text-xs text-white/75 max-w-3xl leading-relaxed">
            「動きの安っぽさ」「AIデモ臭」を生む典型 NG を <strong>× NG 対 ✓ PRO のライブ比較</strong> で可視化しました。レシピトレイから AI 用プロンプト／JSON を出力する際にも自動注入されます。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? "比較アニメ停止" : "比較アニメ再生"}
          </button>
          <button
            type="button"
            data-copy-map=""
            onClick={() => void handleCopyAll()}
            className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 shadow"
          >
            {copiedAll ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedAll ? `${MOTION_ANTI_PATTERNS.length}か条をコピー完了` : "AI禁止ルール一括コピー"}
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
        {[
          { id: "all" as const, label: `すべて (${MOTION_ANTI_PATTERNS.length})`, icon: <ShieldAlert className="w-3.5 h-3.5" /> },
          { id: "ai_slop" as const, label: `AIっぽくなる NG (${aiSlopCount})`, icon: <Bot className="w-3.5 h-3.5" /> },
          { id: "amateur" as const, label: `素人っぽくなる NG (${amateurCount})`, icon: <UserX className="w-3.5 h-3.5" /> },
          { id: "p0" as const, label: `P0 絶対禁止 (${p0Count})`, icon: <ShieldAlert className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-map-tab={tab.id}
            onClick={() => setCat(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
              cat === tab.id
                ? "bg-white text-black border-white"
                : "bg-white/5 text-white/80 border-white/10 hover:bg-white/15"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {items.map((item) => (
          <article
            key={item.id}
            data-map-card={item.id}
            className="rounded-xl border border-white/10 bg-black/40 p-3.5 space-y-2.5 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-rose-300">{item.id}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      item.severity === "P0"
                        ? "bg-rose-500/25 text-rose-200 border border-rose-400/40"
                        : "bg-amber-500/20 text-amber-200 border border-amber-400/35"
                    }`}
                  >
                    {item.severity} {item.severity === "P0" ? "絶対禁止" : "厳重回避"}
                  </span>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    item.category === "ai_slop"
                      ? "bg-violet-500/20 text-violet-200 border border-violet-400/30"
                      : "bg-sky-500/20 text-sky-200 border border-sky-400/30"
                  }`}
                >
                  {item.category === "ai_slop" ? "🤖 AI臭NG" : "🔰 素人NG"}
                </span>
              </div>

              <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>

              <AntiPatternCanvas kind={item.demo_kind} playing={playing} />

              <div className="space-y-1.5 text-[11px] leading-relaxed">
                <p className="text-rose-200/90">
                  <strong className="text-rose-300">× なぜダメか：</strong>
                  {item.why_bad}
                </p>
                <p className="text-emerald-200/90">
                  <strong className="text-emerald-300">✓ プロの正解：</strong>
                  {item.pro_fix}
                </p>
                <p className="text-amber-200/85 bg-amber-500/10 border border-amber-400/20 rounded px-2 py-1">
                  <strong>禁止基準：</strong>
                  {item.threshold}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {item.related_techs.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => openTech(tid)}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-teal-400/20 text-teal-200 text-[10px] font-semibold transition-colors"
                  >
                    {techName(tid)} ↗
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-white/50">
                根拠：{item.study_proof}（{item.source}）
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
