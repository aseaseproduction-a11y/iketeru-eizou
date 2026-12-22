import {BATCH_BY_TECH, BATCH_BY_PRIMARY} from "./BatchStudyPanel";
import {countStudy, countDeck} from "./CountPanel";
import {levelStudy, levelDeck} from "./LevelPanel";
import {relayStudy, relayDeck} from "./RelayPanel";
import {mimiStudy, mimiDeck} from "./MimiPanel";
import {playersStudy, playersDeck} from "./PlayersPanel";
import {lumaStudy, lumaDeck} from "./LumaPanel";
import {queueStudy, queueDeck} from "./QueuePanel";
import {formStudy, formDeck} from "./FormPanel";
import {inoutStudy, inoutDeck} from "./InOutPanel";
import {threadStudy, threadDeck} from "./ThreadPanel";
import {flipStudy, flipDeck} from "./FlipSidePanel";
import {doneStudy, doneDeck} from "./DonePanel";
import {transit, transitDeck} from "./TransitPanel";
import {echo, echoDeck} from "./EchoPanel";
import {converge, convergeDeck} from "./ConvergePanel";
import {dart, dartDeck} from "./DartPanel";
import {press, pressDeck} from "./PressPanel";
import {drift, driftDeck} from "./DriftPanel";
import {silk, silkDeck} from "./SilkPanel";
import {orchard, orchardDeck} from "./OrchardPanel";
import {deck,vault} from "./VaultPanel";
import { expose } from "./letterEngine.js";
type Letter = "forma" | "rush" | "punch" | "shake" | "harbor" | "T204" | "S423" | "Y278" | "A757" | "D766" | "B430" | "B934" | "Z514" | "F794" | "M676" | "C575" | "C517" | "T520" | "X729" | "V945" | "A338" | "E590" | "R320" | "J345" | "F223" | "H545" | "B954" | "K478" | "W723" | "N468" | "U783" | "J911" | "J796" | "Z484" | "E337" | "X497" | (string & {});
const sheets: Partial<Record<Letter, HTMLImageElement>> = {};
function sheet(id: Letter) {
  if (!sheets[id]) {
    const im = new Image();
    im.src = "/passage/" + id + ".webp";
    sheets[id] = im;
  }
  return sheets[id]!;
}
import React, { useEffect, useRef } from "react";

export const PREVIEW_FPS = 30;
export const PREVIEW_TOTAL_FRAMES = 60; // 2.0s cycle at 30fps

export interface CustomPreviewAsset {
  text?: string;
  image?: HTMLImageElement | null;
  accentHex?: string;
}

interface MotionPreviewCanvasProps {
  letter?: Letter;
  adjustment?: number;
  original?: boolean;
  /** Single technique mode */
  techniqueId?: string;
  /** Playground mode: combine multiple technique IDs on one stage */
  combinedTechniqueIds?: string[];
  /** Whether animation advances automatically */
  playing: boolean;
  /** Playback speed multiplier (1.0, 0.5, 0.25) */
  playbackRate?: number;
  /** If set, locks preview to this exact 0-based frame (for scrubbing / 1-frame step) */
  manualFrame?: number | null;
  /** Callback when frame advances internally */
  onFrameChange?: (frame: number) => void;
  /** Optional user-supplied text / logo image / accent color (BYO Asset Studio) */
  customAsset?: CustomPreviewAsset;
  /** Visual size class */
  className?: string;
  /** Show compact frame HUD badge inside canvas */
  showFrameHud?: boolean;
}

const W = 320;
const H = 180;

const C_BG = "#0c0f17";
const C_GRID = "rgba(255,255,255,0.045)";
const C_SURFACE = "#171d2c";
const C_BORDER = "rgba(255,255,255,0.16)";
const C_WHITE = "#f4f6fa";
const C_MUTED = "rgba(244,246,250,0.45)";
const C_RED = "#e53935";
const C_AMBER = "#f59e0b";
const C_CYAN = "#38bdf8";

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

function easeOutBack(t: number, overshoot = 1.9): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function drawGrid(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = C_BG;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C_GRID;
  ctx.lineWidth = 1;
  for (let x = 20; x < W; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 20; y < H; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawSceneBadge(ctx: CanvasRenderingContext2D, label: string, color: string, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = "700 10px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
  ctx.restore();
}

/** Deterministic pseudo-random for frame-accurate glitch & boil */
function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function renderSingleTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  custom?: CustomPreviewAsset
) {
  drawGrid(ctx);
  const f = frame % PREVIEW_TOTAL_FRAMES;
  const word = (custom?.text || "MOTION").trim().slice(0, 12) || "MOTION";
  const accent = custom?.accentHex || C_RED;
  const logoImg = custom?.image || null;

  const drawLogoCentered = (maxSize: number) => {
    if (!logoImg || !logoImg.width || !logoImg.height) return false;
    const scale = Math.min(maxSize / logoImg.width, maxSize / logoImg.height);
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(logoImg, -dw / 2, -dh / 2, dw, dh);
    return true;
  };

  switch (id) {
    case "tech.overshoot_pop_in": {
      // 14f pop-in with clear overshoot ring reference
      const t = clamp01((f - 6) / 14);
      const scale = f < 6 ? 0 : easeOutBack(t, 2.5);
      // Target outline ring
      ctx.strokeStyle = "rgba(245,158,11,0.38)";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Animated circle or user's uploaded logo / custom text
      if (scale > 0.01) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(scale, scale);
        if (!drawLogoCentered(74)) {
          if (custom?.text && custom.text.trim() && custom.text.trim() !== "MOTION") {
            ctx.fillStyle = accent;
            ctx.font = "800 32px 'Space Grotesk', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(word, 0, 0);
          } else {
            ctx.fillStyle = C_WHITE;
            ctx.beginPath();
            ctx.arc(0, 0, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      break;
    }

    case "tech.snap_slide": {
      const t = clamp01((f - 6) / 12);
      const p = easeOutExpo(t);
      const x = -90 + (W / 2 - 48 - -90) * p;
      // Guide line
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.moveTo(W / 2 - 48, 36);
      ctx.lineTo(W / 2 - 48, H - 36);
      ctx.stroke();
      // Motion streak during fast phase
      const vel = f >= 6 && f <= 12 ? (1 - t) * 42 : 0;
      if (vel > 2) {
        ctx.fillStyle = "rgba(229,57,53,0.22)";
        drawRoundedRect(ctx, x - vel, H / 2 - 22, 96 + vel, 44, 10);
        ctx.fill();
      }
      ctx.fillStyle = C_WHITE;
      drawRoundedRect(ctx, x, H / 2 - 22, 96, 44, 10);
      ctx.fill();
      ctx.fillStyle = C_RED;
      ctx.fillRect(x + 12, H / 2 - 5, 22, 10);
      break;
    }

    case "tech.panel_expand": {
      const t = clamp01((f - 6) / 15);
      const p = easeOutExpo(t);
      const w = 64 + 148 * p;
      const h = 28 + 78 * p;
      const x = W / 2 - w / 2;
      const y = H / 2 - h / 2;
      ctx.save();
      drawRoundedRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = C_SURFACE;
      ctx.fill();
      ctx.strokeStyle = C_WHITE;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.clip();
      // Header pill
      ctx.fillStyle = C_RED;
      drawRoundedRect(ctx, x + 12, y + 10, 40, 8, 4);
      ctx.fill();
      // Inner rows revealed as panel grows
      ctx.globalAlpha = clamp01((p - 0.25) / 0.55);
      ctx.fillStyle = C_WHITE;
      drawRoundedRect(ctx, x + 12, y + 32, 118, 10, 4);
      ctx.fill();
      ctx.fillStyle = C_MUTED;
      drawRoundedRect(ctx, x + 12, y + 50, 168, 7, 3);
      ctx.fill();
      drawRoundedRect(ctx, x + 12, y + 64, 140, 7, 3);
      ctx.fill();
      ctx.fillStyle = C_AMBER;
      drawRoundedRect(ctx, x + 12, y + 80, 62, 14, 5);
      ctx.fill();
      ctx.restore();
      break;
    }

    case "tech.card_cascade": {
      const cardW = 68;
      const cardH = 88;
      const gap = 14;
      const startX = W / 2 - (cardW * 3 + gap * 2) / 2;
      for (let i = 0; i < 3; i++) {
        const local = clamp01((f - (5 + i * 5)) / 12);
        const p = easeOutBack(local, 1.2);
        const yOff = (1 - p) * 44;
        const alpha = clamp01(local * 2.2);
        ctx.save();
        ctx.globalAlpha = alpha;
        const cx = startX + i * (cardW + gap);
        const cy = H / 2 - cardH / 2 + yOff;
        drawRoundedRect(ctx, cx, cy, cardW, cardH, 8);
        ctx.fillStyle = C_SURFACE;
        ctx.fill();
        ctx.strokeStyle = i === 1 ? C_RED : C_BORDER;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = i === 1 ? C_RED : C_WHITE;
        drawRoundedRect(ctx, cx + 10, cy + 12, 24, 24, 5);
        ctx.fill();
        ctx.fillStyle = C_MUTED;
        ctx.fillRect(cx + 10, cy + 48, 46, 5);
        ctx.fillRect(cx + 10, cy + 59, 34, 5);
        ctx.restore();
      }
      break;
    }

    case "tech.line_draw": {
      const t = clamp01((f - 6) / 20);
      const p = easeInOutQuart(t);
      // Faint guide path
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const pts: Array<[number, number]> = [
        [78, 108],
        [118, 108],
        [146, 134],
        [204, 62],
        [242, 62],
      ];
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Compute total length and trim
      const segs: number[] = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segs.push(d);
        totalLen += d;
      }
      let rem = totalLen * p;
      ctx.strokeStyle = C_WHITE;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      let tipX = pts[0][0];
      let tipY = pts[0][1];
      for (let i = 0; i < segs.length; i++) {
        if (rem <= 0) break;
        const frac = Math.min(1, rem / segs[i]);
        tipX = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * frac;
        tipY = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * frac;
        ctx.lineTo(tipX, tipY);
        rem -= segs[i];
      }
      ctx.stroke();
      // Active pen head dot
      if (p > 0.01) {
        ctx.fillStyle = C_RED;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case "tech.text_mask_slide": {
      const t = clamp01((f - 6) / 14);
      const p = easeOutExpo(t);
      const baseY = 108;
      // Baseline divider
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(54, baseY);
      ctx.lineTo(W - 54, baseY);
      ctx.stroke();
      // Clipped reveal box above baseline
      ctx.save();
      ctx.beginPath();
      ctx.rect(30, 38, W - 60, baseY - 38);
      ctx.clip();
      ctx.fillStyle = C_WHITE;
      ctx.font = `800 ${word.length > 7 ? 30 : 42}px 'Space Grotesk', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(word, W / 2, baseY - 4 + (1 - p) * 52);
      ctx.restore();
      break;
    }

    case "tech.char_stagger": {
      const spacing = Math.min(34, 210 / Math.max(1, word.length));
      const startX = W / 2 - ((word.length - 1) * spacing) / 2;
      ctx.font = `800 ${word.length > 7 ? 28 : 38}px 'Space Grotesk', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < word.length; i++) {
        const local = clamp01((f - (4 + i * 3)) / 12);
        const p = easeOutBack(local, 1.5);
        ctx.save();
        ctx.globalAlpha = clamp01(local * 2.5);
        ctx.fillStyle = i === 0 ? accent : C_WHITE;
        ctx.fillText(word[i], startX + i * spacing, H / 2 + (1 - p) * 34);
        ctx.restore();
      }
      break;
    }

    case "tech.tracking_spread": {
      const t = clamp01((f - 4) / 28);
      const p = easeOutCubic(t);
      const spacing = Math.min(22, 140 / Math.max(1, word.length)) + 15 * p;
      const startX = W / 2 - ((word.length - 1) * spacing) / 2;
      ctx.font = `800 ${word.length > 7 ? 24 : 32}px 'Space Grotesk', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = C_WHITE;
      for (let i = 0; i < word.length; i++) {
        ctx.fillText(word[i], startX + i * spacing, H / 2);
      }
      // Subtle width indicator bar
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(startX - 10, H / 2 + 28);
      ctx.lineTo(startX + (word.length - 1) * spacing + 10, H / 2 + 28);
      ctx.stroke();
      break;
    }

    case "tech.number_count_up": {
      const t = clamp01((f - 5) / 26);
      const p = easeOutExpo(t);
      const val = Math.round(p * 100);
      const label = String(val).padStart(3, "0");
      ctx.font = "800 54px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = C_WHITE;
      ctx.fillText(label, W / 2 - 14, H / 2 - 4);
      ctx.font = "700 22px 'Space Grotesk', sans-serif";
      ctx.fillStyle = C_AMBER;
      ctx.fillText("%", W / 2 + 54, H / 2 + 4);
      // Progress bar
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fillRect(68, H / 2 + 34, 184, 5);
      ctx.fillStyle = C_RED;
      ctx.fillRect(68, H / 2 + 34, 184 * p, 5);
      break;
    }

    case "tech.text_echo": {
      const word = "MOTION";
      ctx.font = "800 40px 'Space Grotesk', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const layers = [
        { delay: 8, color: "rgba(56,189,248,0.45)", ox: -14, oy: 8 },
        { delay: 4, color: "rgba(229,57,53,0.65)", ox: -7, oy: 4 },
        { delay: 0, color: C_WHITE, ox: 0, oy: 0 },
      ];
      for (const l of layers) {
        const local = clamp01((f - (4 + l.delay)) / 14);
        const p = easeOutExpo(local);
        const x = W / 2 - 90 * (1 - p) + l.ox * (1 - clamp01((f - 26) / 14));
        ctx.save();
        ctx.globalAlpha = clamp01(local * 3);
        ctx.fillStyle = l.color;
        ctx.fillText(word, x, H / 2 + l.oy);
        ctx.restore();
      }
      break;
    }

    case "tech.stripe_wipe": {
      // Scene A background
      ctx.fillStyle = "#161b29";
      ctx.fillRect(0, 0, W, H);
      drawSceneBadge(ctx, "SCENE A", C_MUTED, 22, 24);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 2;
      ctx.strokeRect(118, 56, 84, 68);

      // 4 vertical stripes sweeping Scene B in
      const bands = 4;
      const bw = W / bands;
      const stripeColors = [accent, accent, accent, "#f59e0b"];
      for (let i = 0; i < bands; i++) {
        const local = clamp01((f - (10 + i * 3)) / 12);
        const p = easeOutExpo(local);
        const hCover = H * p;
        // Scene B inside band
        ctx.save();
        ctx.beginPath();
        ctx.rect(i * bw, H - hCover, bw + 1, hCover);
        ctx.clip();
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0, 0, W, H);
        drawSceneBadge(ctx, "SCENE B", C_AMBER, 22, 24);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        if (!drawLogoCentered(68)) {
          ctx.fillStyle = C_WHITE;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
        // Leading colored stripe edge during sweep
        if (local > 0 && local < 0.96) {
          ctx.fillStyle = stripeColors[i];
          ctx.fillRect(i * bw, H - hCover, bw, Math.max(8, (1 - p) * 44));
        }
      }
      break;
    }

    case "tech.whip_pan": {
      const t = clamp01((f - 14) / 14);
      const p = easeInOutQuart(t);
      const blurStrength = Math.sin(p * Math.PI);
      const shift = -W * p;
      // Draw Scene A & Scene B side-by-side
      const drawPanel = (offsetX: number, label: string, accent: string, isCircle: boolean) => {
        ctx.save();
        ctx.translate(offsetX, 0);
        ctx.fillStyle = isCircle ? "#1b2438" : "#151925";
        ctx.fillRect(0, 0, W, H);
        drawSceneBadge(ctx, label, accent, 20, 22);
        ctx.fillStyle = accent;
        if (isCircle) {
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, 32, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawRoundedRect(ctx, W / 2 - 36, H / 2 - 28, 72, 56, 10);
          ctx.fill();
        }
        ctx.restore();
      };
      // Simulated horizontal directional motion blur via multi-sample ghosting
      const samples = blurStrength > 0.08 ? 6 : 1;
      for (let s = 0; s < samples; s++) {
        const smear = (s - (samples - 1) / 2) * blurStrength * 14;
        ctx.save();
        ctx.globalAlpha = 1 / samples;
        drawPanel(shift + smear, "SHOT A", C_WHITE, false);
        drawPanel(shift + W + smear, "SHOT B", C_RED, true);
        ctx.restore();
      }
      break;
    }

    case "tech.wedge_wipe": {
      ctx.fillStyle = "#161b29";
      ctx.fillRect(0, 0, W, H);
      drawSceneBadge(ctx, "SCENE A", C_MUTED, 20, 22);
      const t = clamp01((f - 10) / 16);
      const p = easeOutExpo(t);
      const xLead = -80 + (W + 160) * p;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(xLead, 0);
      ctx.lineTo(xLead - 72, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(0, 0, W, H);
      drawSceneBadge(ctx, "SCENE B", C_AMBER, 20, 22);
      ctx.fillStyle = C_WHITE;
      drawRoundedRect(ctx, W / 2 - 44, H / 2 - 22, 88, 44, 8);
      ctx.fill();
      ctx.restore();
      // Diagonal accent edge
      ctx.strokeStyle = C_RED;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(xLead, 0);
      ctx.lineTo(xLead - 72, H);
      ctx.stroke();
      break;
    }

    case "tech.iris_wipe": {
      ctx.fillStyle = "#151925";
      ctx.fillRect(0, 0, W, H);
      drawSceneBadge(ctx, "SCENE A", C_MUTED, 20, 22);
      const t = clamp01((f - 10) / 18);
      const p = easeInOutQuart(t);
      const r = p * 210;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(0, 0, W, H);
      drawSceneBadge(ctx, "SCENE B", C_AMBER, 20, 22);
      ctx.fillStyle = C_WHITE;
      ctx.font = "800 32px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NEXT", W / 2, H / 2);
      ctx.restore();
      if (r > 2 && r < 205) {
        ctx.strokeStyle = C_RED;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case "tech.zoom_match_cut": {
      const half = 24;
      const inA = f < half;
      if (inA) {
        const t = clamp01((f - 6) / (half - 6));
        const sc = 1 + Math.pow(t, 3) * 3.4;
        ctx.fillStyle = "#141824";
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(sc, sc);
        ctx.strokeStyle = C_WHITE;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawSceneBadge(ctx, "SHOT A →", C_MUTED, 18, 22);
      } else {
        const t = clamp01((f - half) / 14);
        const sc = 0.45 + easeOutExpo(t) * 0.55;
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(sc, sc);
        ctx.fillStyle = C_RED;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C_WHITE;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawSceneBadge(ctx, "→ SHOT B", C_AMBER, 18, 22);
      }
      break;
    }

    case "tech.beat_pulse": {
      // 120 BPM = 15 frames per beat at 30fps
      const beatPhase = (f % 15) / 15;
      const pulse = Math.exp(-beatPhase * 6.5);
      const scale = 1 + pulse * 0.32;
      // Beat timeline ticks at bottom
      for (let b = 0; b < 4; b++) {
        const bx = 76 + b * 56;
        const active = Math.floor(f / 15) === b;
        ctx.fillStyle = active ? C_RED : "rgba(255,255,255,0.2)";
        ctx.beginPath();
        ctx.arc(bx, H - 20, active ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Expanding shock ring
      ctx.strokeStyle = `rgba(229,57,53,${(1 - beatPhase) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 - 6, 30 + beatPhase * 34, 0, Math.PI * 2);
      ctx.stroke();
      // Main circle
      ctx.save();
      ctx.translate(W / 2, H / 2 - 6);
      ctx.scale(scale, scale);
      ctx.fillStyle = C_WHITE;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case "tech.impact_punch": {
      const hitF = f - 16;
      const decay = hitF >= 0 ? Math.exp(-hitF * 0.28) : 0;
      const sc = 1 + decay * 0.26;
      const rot = decay * 0.08 * (hitF % 2 === 0 ? 1 : -0.6);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(sc, sc);
      ctx.rotate(rot);
      // 3x3 reference grid
      ctx.strokeStyle = decay > 0.2 ? C_AMBER : C_WHITE;
      ctx.lineWidth = 1.6;
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          ctx.strokeRect(c * 42 - 16, r * 32 - 12, 32, 24);
        }
      }
      ctx.fillStyle = C_RED;
      ctx.fillRect(-16, -12, 32, 24);
      ctx.restore();
      break;
    }

    case "tech.radial_burst": {
      const t = clamp01((f - 8) / 18);
      const n = 12;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const rStart = 12 + easeOutCubic(t) * 52;
        const rEnd = 12 + easeOutExpo(t) * 68;
        if (rEnd > rStart + 0.5 && t < 0.98) {
          ctx.strokeStyle = i % 2 === 0 ? C_WHITE : C_AMBER;
          ctx.lineWidth = 3 * (1 - t * 0.6);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * rStart, Math.sin(ang) * rStart);
          ctx.lineTo(Math.cos(ang) * rEnd, Math.sin(ang) * rEnd);
          ctx.stroke();
        }
      }
      ctx.fillStyle = C_RED;
      ctx.beginPath();
      ctx.arc(0, 0, 7 * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case "tech.vortex_ring": {
      const t = clamp01((f - 6) / 26);
      const p = easeOutExpo(t);
      const arcs = 5;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(p * Math.PI * 1.4);
      for (let i = 0; i < arcs; i++) {
        const a0 = (i / arcs) * Math.PI * 2;
        const sweep = (Math.PI * 2) / arcs * 0.68 * Math.sin(p * Math.PI * 0.85 + 0.15);
        ctx.strokeStyle = i % 2 === 0 ? C_WHITE : C_RED;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 14 + p * 36, a0, a0 + sweep);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case "tech.layer_parallax": {
      const p = f / PREVIEW_TOTAL_FRAMES;
      // Far hills (slow)
      ctx.fillStyle = "rgba(56,189,248,0.18)";
      for (let i = -1; i < 4; i++) {
        const x = ((i * 120 - p * 40) % 480 + 480) % 480 - 120;
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.lineTo(x + 60, 88);
        ctx.lineTo(x + 120, H);
        ctx.closePath();
        ctx.fill();
      }
      // Mid blocks (medium)
      ctx.fillStyle = "rgba(244,246,250,0.45)";
      for (let i = 0; i < 4; i++) {
        const x = ((i * 110 - p * 110) % 440 + 440) % 440 - 60;
        drawRoundedRect(ctx, x, 92, 46, 52, 6);
        ctx.fill();
      }
      // Foreground pillars (fast)
      ctx.fillStyle = C_RED;
      for (let i = 0; i < 3; i++) {
        const x = ((i * 160 - p * 240) % 480 + 480) % 480 - 60;
        drawRoundedRect(ctx, x, 118, 22, 62, 4);
        ctx.fill();
      }
      break;
    }

    case "tech.shake_hit": {
      const hitF = f - 14;
      const decay = hitF >= 0 ? Math.exp(-hitF * 0.22) : 0;
      const sx = decay * (hash1(f * 3.1) - 0.5) * 26;
      const sy = decay * (hash1(f * 7.3) - 0.5) * 20;
      const rot = decay * (hash1(f * 5.7) - 0.5) * 0.14;
      ctx.save();
      ctx.translate(W / 2 + sx, H / 2 + sy);
      ctx.rotate(rot);
      ctx.strokeStyle = C_WHITE;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -64, -36, 128, 72, 10);
      ctx.stroke();
      ctx.fillStyle = decay > 0.2 ? C_RED : C_WHITE;
      ctx.font = "800 22px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HIT!", 0, 0);
      ctx.restore();
      break;
    }

    case "tech.light_sweep": {
      const t = clamp01((f - 10) / 22);
      const p = easeInOutQuart(t);
      // Base badge clipped
      ctx.save();
      drawRoundedRect(ctx, 62, 58, 196, 64, 12);
      ctx.fillStyle = "#1d2436";
      ctx.fill();
      ctx.strokeStyle = C_BORDER;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = C_WHITE;
      ctx.font = "800 32px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("LOGO", W / 2, H / 2);
      // Diagonal glowing sweep band
      const sx = 20 + p * 290;
      const grad = ctx.createLinearGradient(sx - 34, 0, sx + 34, 0);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, "rgba(255,248,220,0.85)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.transform(1, 0, -0.35, 1, 24, 0);
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 36, 40, 72, 100);
      ctx.restore();
      ctx.restore();
      break;
    }

    case "tech.glitch_hit": {
      const active = f >= 16 && f <= 26;
      const baseText = () => {
        ctx.font = "800 38px 'Space Grotesk', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C_WHITE;
        ctx.fillText("GLITCH", W / 2, H / 2);
      };
      if (!active) {
        baseText();
      } else {
        // RGB split + horizontal slice offsets
        const slices = 5;
        for (let s = 0; s < slices; s++) {
          const sy = 52 + s * 16;
          const dx = (hash1(f * 13 + s * 7) - 0.5) * 34;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, sy, W, 16);
          ctx.clip();
          ctx.translate(dx, 0);
          ctx.font = "800 38px 'Space Grotesk', sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "rgba(56,189,248,0.85)";
          ctx.fillText("GLITCH", W / 2 - 4, H / 2);
          ctx.fillStyle = "rgba(229,57,53,0.85)";
          ctx.fillText("GLITCH", W / 2 + 4, H / 2);
          ctx.fillStyle = C_WHITE;
          ctx.fillText("GLITCH", W / 2, H / 2);
          ctx.restore();
        }
      }
      break;
    }

    case "tech.line_boil": {
      // Hold contour noise every 4 frames (7.5fps boil)
      const step = Math.floor(f / 4);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.strokeStyle = C_WHITE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = (hash1(step * 41 + (i % segs) * 19) - 0.5) * 7.5;
        const r = 42 + wobble;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = C_AMBER;
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("BOIL 7.5fps", 0, 68);
      ctx.restore();
      break;
    }

    case "tech.stepped_motion": {
      // Top: smooth 30fps, Bottom: stepped 6fps (hold 5 frames)
      const smoothP = (Math.sin((f / PREVIEW_TOTAL_FRAMES) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const fStepped = Math.floor(f / 5) * 5;
      const steppedP = (Math.sin((fStepped / PREVIEW_TOTAL_FRAMES) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      // Rails
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(56, 62);
      ctx.lineTo(W - 56, 62);
      ctx.moveTo(56, 122);
      ctx.lineTo(W - 56, 122);
      ctx.stroke();
      drawSceneBadge(ctx, "30fps SMOOTH", C_MUTED, 56, 40);
      drawSceneBadge(ctx, "6fps STEPPED", C_AMBER, 56, 100);
      ctx.fillStyle = "rgba(244,246,250,0.55)";
      ctx.beginPath();
      ctx.arc(56 + smoothP * (W - 112), 62, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C_RED;
      ctx.beginPath();
      ctx.arc(56 + steppedP * (W - 112), 122, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default: {
      ctx.fillStyle = C_WHITE;
      ctx.font = "700 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(id, W / 2, H / 2);
    }
  }
}

/** Playground compositor: combines active tray techniques on a unified "MOTION" stage */
function renderCombinedStage(ctx: CanvasRenderingContext2D, ids: string[], rawFrame: number) {
  const hasStepped = ids.includes("tech.stepped_motion");
  const f = hasStepped ? Math.floor((rawFrame % PREVIEW_TOTAL_FRAMES) / 4) * 4 : rawFrame % PREVIEW_TOTAL_FRAMES;

  drawGrid(ctx);
  if (ids.length === 0) {
    ctx.fillStyle = C_MUTED;
    ctx.font = "600 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("トレイに技法を追加すると組み合わせ再生されます", W / 2, H / 2);
    return;
  }

  const word = "MOTION";
  const hasPop = ids.includes("tech.overshoot_pop_in");
  const hasSlide = ids.includes("tech.snap_slide");
  const hasMask = ids.includes("tech.text_mask_slide");
  const hasStagger = ids.includes("tech.char_stagger");
  const hasTracking = ids.includes("tech.tracking_spread");
  const hasBeat = ids.includes("tech.beat_pulse");
  const hasPunch = ids.includes("tech.impact_punch");
  const hasShake = ids.includes("tech.shake_hit");
  const hasBurst = ids.includes("tech.radial_burst");
  const hasGlitch = ids.includes("tech.glitch_hit");
  const hasBoil = ids.includes("tech.line_boil");
  const hasWhip = ids.includes("tech.whip_pan");
  const hasStripe = ids.includes("tech.stripe_wipe");

  // Camera / global transforms (Punch + Beat + Shake + Whip Out)
  let globalScale = 1;
  let globalRot = 0;
  let globalX = 0;
  let globalY = 0;

  if (hasBeat) {
    const bp = (f % 15) / 15;
    globalScale *= 1 + Math.exp(-bp * 6.5) * 0.12;
  }
  if (hasPunch && f >= 24) {
    const d = Math.exp(-(f - 24) * 0.3);
    globalScale *= 1 + d * 0.22;
    globalRot += d * 0.06;
  }
  if (hasShake && f >= 24) {
    const d = Math.exp(-(f - 24) * 0.24);
    globalX += d * (hash1(f * 3.1) - 0.5) * 18;
    globalY += d * (hash1(f * 7.3) - 0.5) * 14;
  }
  if (hasWhip && f >= 46) {
    const t = clamp01((f - 46) / 10);
    globalX -= easeInOutQuart(t) * W;
  }
  if (hasSlide) {
    const t = clamp01((f - 2) / 12);
    globalX += (1 - easeOutExpo(t)) * -120;
  }

  ctx.save();
  ctx.translate(W / 2 + globalX, H / 2 + globalY);
  ctx.scale(globalScale, globalScale);
  ctx.rotate(globalRot);

  // Optional radial burst behind text
  if (hasBurst) {
    const t = clamp01((f - 8) / 16);
    if (t > 0 && t < 0.98) {
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const r0 = 18 + easeOutCubic(t) * 44;
        const r1 = 18 + easeOutExpo(t) * 60;
        ctx.strokeStyle = i % 2 === 0 ? C_AMBER : C_RED;
        ctx.lineWidth = 2.5 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.stroke();
      }
    }
  }

  // Optional line boil frame around text
  if (hasBoil) {
    const step = Math.floor(f / 4);
    ctx.strokeStyle = "rgba(245,158,11,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const ox = (hash1(step * 17) - 0.5) * 4;
    const oy = (hash1(step * 29) - 0.5) * 4;
    ctx.rect(-108 + ox, -34 + oy, 216, 68);
    ctx.stroke();
  }

  // Optional mask baseline
  if (hasMask) {
    ctx.strokeStyle = C_RED;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-110, 22);
    ctx.lineTo(110, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-130, -48, 260, 70);
    ctx.clip();
  }

  const trackP = hasTracking ? easeOutCubic(clamp01((f - 8) / 28)) : 0;
  const spacing = 26 + trackP * 11;
  const startX = -((word.length - 1) * spacing) / 2;

  ctx.font = "800 34px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < word.length; i++) {
    const delay = hasStagger ? 3 + i * 2.5 : 4;
    const local = clamp01((f - delay) / 13);
    const scaleChar = hasPop ? (f < delay ? 0 : easeOutBack(local, 2.0)) : 1;
    const yOff = hasMask || hasStagger ? (1 - easeOutExpo(local)) * 42 : 0;
    const glitchDx = hasGlitch && f >= 24 && f <= 30 ? (hash1(f * 11 + i * 5) - 0.5) * 14 : 0;

    ctx.save();
    ctx.translate(startX + i * spacing + glitchDx, yOff);
    ctx.scale(scaleChar, scaleChar);
    ctx.globalAlpha = hasStagger || hasPop || hasMask ? clamp01(local * 2.5) : 1;
    if (hasGlitch && f >= 24 && f <= 30) {
      ctx.fillStyle = "rgba(56,189,248,0.8)";
      ctx.fillText(word[i], -3, 0);
      ctx.fillStyle = "rgba(229,57,53,0.8)";
      ctx.fillText(word[i], 3, 0);
    }
    ctx.fillStyle = i === 0 ? C_RED : C_WHITE;
    ctx.fillText(word[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Optional stripe wipe OUT at tail
  if (hasStripe && f >= 44) {
    const bands = 4;
    const bw = W / bands;
    for (let i = 0; i < bands; i++) {
      const local = clamp01((f - (44 + i * 2)) / 10);
      const hCover = H * easeOutExpo(local);
      ctx.fillStyle = i % 2 === 0 ? "#181e2c" : "#1f2738";
      ctx.fillRect(i * bw, H - hCover, bw + 1, hCover);
    }
  }
}

export default function MotionPreviewCanvas({
  letter, adjustment, original,
  techniqueId,
  combinedTechniqueIds,
  playing,
  playbackRate = 1,
  manualFrame = null,
  onFrameChange,
  customAsset,
  className = "",
  showFrameHud = false,
}: MotionPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number>(manualFrame ?? (letter ? 0 : 18));

  React.useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const atlas = letter && !original ? sheet(letter) : undefined;
    const draw = (f: number) => {
      if (letter && atlas) {
        const n = Math.floor(f);
        const first = letter === "forma";
        if ((letter === "forma" || letter === "rush") && adjustment !== undefined && adjustment !== (first ? 18.5 : 3)) {
          expose(ctx, first ? 0 : 1, n, first ? { travel: adjustment } : { delay: adjustment }, first ? 5 : 9);
          return;
        }
        if (atlas.naturalWidth) {
          ctx.drawImage(atlas, n % (BATCH_BY_PRIMARY.get(letter)?.deck.cols ?? (letter==="H545"?countDeck.cols:letter==="F223"?levelDeck.cols:letter==="J345"?relayDeck.cols:letter==="R320"?mimiDeck.cols:letter==="E590"?playersDeck.cols:letter==="A338"?lumaDeck.cols:letter==="V945"?queueDeck.cols:letter==="X729"?formDeck.cols:letter==="T520"?inoutDeck.cols:letter==="C517"?threadDeck.cols:letter==="C575"?flipDeck.cols:letter==="M676"?doneDeck.cols:letter==="F794"?transitDeck.cols:letter==="Z514"?echoDeck.cols:letter==="B934"?convergeDeck.cols:letter==="B430"?dartDeck.cols:letter==="D766"?pressDeck.cols:letter==="A757"?driftDeck.cols:letter==="Y278"?silkDeck.cols:letter==="S423"?orchardDeck.cols:letter==="T204"?deck.cols:10)) * 320, Math.floor(n / (BATCH_BY_PRIMARY.get(letter)?.deck.cols ?? (letter==="H545"?countDeck.cols:letter==="F223"?levelDeck.cols:letter==="J345"?relayDeck.cols:letter==="R320"?mimiDeck.cols:letter==="E590"?playersDeck.cols:letter==="A338"?lumaDeck.cols:letter==="V945"?queueDeck.cols:letter==="X729"?formDeck.cols:letter==="T520"?inoutDeck.cols:letter==="C517"?threadDeck.cols:letter==="C575"?flipDeck.cols:letter==="M676"?doneDeck.cols:letter==="F794"?transitDeck.cols:letter==="Z514"?echoDeck.cols:letter==="B934"?convergeDeck.cols:letter==="B430"?dartDeck.cols:letter==="D766"?pressDeck.cols:letter==="A757"?driftDeck.cols:letter==="Y278"?silkDeck.cols:letter==="S423"?orchardDeck.cols:letter==="T204"?deck.cols:10))) * 180, 320, 180, 0, 0, 320, 180);
        } else ctx.clearRect(0,0,320,180);
        return;
      }
      if (combinedTechniqueIds) {
        renderCombinedStage(ctx, combinedTechniqueIds, f);
      } else if (techniqueId) {
        renderSingleTechnique(ctx, techniqueId, f, customAsset);
      }
      if (showFrameHud) {
        ctx.fillStyle = "rgba(10,12,18,0.72)";
        ctx.fillRect(W - 68, H - 20, 62, 15);
        ctx.fillStyle = "rgba(244,246,250,0.75)";
        ctx.font = "600 9px 'JetBrains Mono', monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(`f:${String(Math.floor(f)).padStart(2, "0")}/${PREVIEW_TOTAL_FRAMES}`, W - 10, H - 12);
      }
    };

    const repaint = () => draw(frameRef.current);
    if (atlas && !atlas.complete) atlas.addEventListener("load", repaint);
    const detach = () => atlas?.removeEventListener("load", repaint);
    if (manualFrame !== null) {
      const _bm=BATCH_BY_PRIMARY.get(letter??"");const clamped = _bm?Math.min(_bm.deck.count-1,Math.max(0,manualFrame)):letter==="H545"?Math.min(countDeck.count-1,Math.max(0,manualFrame)):letter==="F223"?Math.min(levelDeck.count-1,Math.max(0,manualFrame)):letter==="J345"?Math.min(relayDeck.count-1,Math.max(0,manualFrame)):letter==="R320"?Math.min(mimiDeck.count-1,Math.max(0,manualFrame)):letter==="E590"?Math.min(playersDeck.count-1,Math.max(0,manualFrame)):letter==="A338"?Math.min(lumaDeck.count-1,Math.max(0,manualFrame)):letter==="V945"?Math.min(queueDeck.count-1,Math.max(0,manualFrame)):letter==="X729"?Math.min(formDeck.count-1,Math.max(0,manualFrame)):letter==="T520"?Math.min(inoutDeck.count-1,Math.max(0,manualFrame)):letter==="C517"?Math.min(threadDeck.count-1,Math.max(0,manualFrame)):letter==="C575"?Math.min(flipDeck.count-1,Math.max(0,manualFrame)):letter==="M676"?Math.min(doneDeck.count-1,Math.max(0,manualFrame)):letter==="F794"?Math.min(transitDeck.count-1,Math.max(0,manualFrame)):letter==="Z514"?Math.min(echoDeck.count-1,Math.max(0,manualFrame)):letter==="B934"?Math.min(convergeDeck.count-1,Math.max(0,manualFrame)):((manualFrame % PREVIEW_TOTAL_FRAMES) + PREVIEW_TOTAL_FRAMES) % PREVIEW_TOTAL_FRAMES;
      frameRef.current = clamped;
      draw(clamped);
      return detach;
    }

    if (!playing) {
      // Static crisp representative pose (frame 16 shows mid-motion clarity)
      draw(frameRef.current);
      return detach;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dtSec = Math.max(0, Math.min(0.1, (now - lastTs) / 1000));
      lastTs = now;
      frameRef.current = (frameRef.current + dtSec * PREVIEW_FPS * playbackRate) % PREVIEW_TOTAL_FRAMES;
      const intFrame = Math.floor(frameRef.current);
      draw(intFrame);
      if (onFrameChange) onFrameChange(intFrame);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => { detach(); cancelAnimationFrame(rafId); };
  }, [techniqueId, combinedTechniqueIds, playing, playbackRate, manualFrame, onFrameChange, customAsset, showFrameHud, letter, adjustment, original]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      className={`block w-full aspect-video rounded-lg bg-[#0c0f17] ${className}`}
    />
  );
}

export function useImpactReady(active: boolean, harbor=false, isVault=false, isOrchard=false, isSilk=false, isDrift=false, isPress=false, isDart=false, isConverge=false, isEcho=false, isTransit=false, isDone=false, isFlip=false, isThread=false, isInOut=false, isForm=false, isQueue=false, isLuma=false, isPlayers=false, isMimi=false, isRelay=false, isLevel=false, isCount=false, batchPrimary?: string) {
  const [state,setState]=React.useState("loading");
  useEffect(()=>{
    if (!active) return;
    let alive=true;
    Promise.all(batchPrimary ? [sheet(batchPrimary as Letter).decode()] : isCount ? [sheet("H545").decode()] : isLevel ? [sheet("F223").decode()] : isRelay ? [sheet("J345").decode()] : isMimi ? [sheet("R320").decode()] : isPlayers ? [sheet("E590").decode()] : isLuma ? [sheet("A338").decode()] : isQueue ? [sheet("V945").decode()] : isForm ? [sheet("X729").decode()] : isInOut ? [sheet("T520").decode()] : isThread ? [sheet("C517").decode()] : isFlip ? [sheet("C575").decode()] : isDone ? [sheet("M676").decode()] : isTransit ? [sheet("F794").decode()] : isEcho ? [sheet("Z514").decode()] : isConverge ? [sheet("B934").decode()] : isDart ? [sheet("B430").decode()] : isPress ? [sheet("D766").decode()] : isDrift ? [sheet("A757").decode()] : isSilk ? [sheet("Y278").decode()] : isOrchard ? [sheet("S423").decode()] : isVault ? [sheet("T204").decode()] : harbor ? [sheet("harbor").decode()] : [sheet("punch").decode(),sheet("shake").decode()])
      .then(()=>{if(alive)setState("ready")})
      .catch(()=>{if(alive)setState("failed")});
    return ()=>{alive=false;};
  },[active,harbor,isVault,isOrchard,isSilk,isDrift,isPress,isDart,isConverge,isEcho,isTransit,isDone,isFlip,isThread,isInOut,isForm,isQueue,isLuma,isPlayers,isMimi,isRelay,isLevel,isCount,batchPrimary]);
  return state;
}

export function ImpactPreview({id,playing}:{id:string;playing:boolean}) {
  const harbor=id==="tech.cam_rack_focus_dof"; const isVault=id===vault.tech;const batchMeta=BATCH_BY_TECH.get(id);const isCount=id===countStudy.tech;const isLevel=id===levelStudy.tech;const isRelay=id===relayStudy.tech;const isMimi=id===mimiStudy.tech;const isPlayers=id===playersStudy.tech;const isLuma=id===lumaStudy.tech;const isQueue=id===queueStudy.tech;const isForm=id===formStudy.tech;const isInOut=id===inoutStudy.tech;const isThread=id===threadStudy.tech;const isFlip=id===flipStudy.tech;const isDone=id===doneStudy.tech;const isTransit=id===transit.tech;const isEcho=id===echo.tech;const isConverge=id===converge.tech;const isDart=id===dart.tech; const isPress=id===press.tech; const isDrift=id===drift.tech; const isSilk=id===silk.tech; const isOrchard=id===orchard.tech;const ready=useImpactReady(true,harbor,isVault,isOrchard,isSilk,isDrift,isPress,isDart,isConverge,isEcho,isTransit,isDone,isFlip,isThread,isInOut,isForm,isQueue,isLuma,isPlayers,isMimi,isRelay,isLevel,isCount,batchMeta?.primary); const last=batchMeta?batchMeta.deck.count-1:isCount?countDeck.count-1:isLevel?levelDeck.count-1:isRelay?relayDeck.count-1:isMimi?mimiDeck.count-1:isPlayers?playersDeck.count-1:isLuma?lumaDeck.count-1:isQueue?queueDeck.count-1:isForm?formDeck.count-1:isInOut?inoutDeck.count-1:isThread?threadDeck.count-1:isFlip?flipDeck.count-1:isDone?doneDeck.count-1:isTransit?transitDeck.count-1:isEcho?echoDeck.count-1:isConverge?convergeDeck.count-1:isDart?dartDeck.count-1:isPress?pressDeck.count-1:isDrift?driftDeck.count-1:isSilk?silkDeck.count-1:isOrchard?orchardDeck.count-1:isVault?deck.count-1:59;
  const [frame,seek]=React.useState(17);
  useEffect(()=>{
    if (ready!=="ready") return;
    if (!playing) {seek(batchMeta?batchMeta.heroFrame:isCount?9:isLevel?42:isRelay?25:isMimi?24:isPlayers?26:isLuma?18:isQueue?30:isForm?50:isInOut?38:isThread?36:isFlip?30:isDone?45:isTransit?30:isEcho?35:isConverge?25:isDart?25:isPress?12:isDrift?21:isSilk?35:isOrchard?26:isVault?22:harbor?36:17);return;}
    const start=performance.now();
    let token=0;
    const draw=(now:number)=>{
      const f=Math.max(0,Math.min(last,Math.floor((now-start)*(batchMeta?batchMeta.deck.fps:isCount?countDeck.fps:isLevel?levelDeck.fps:isRelay?relayDeck.fps:isMimi?mimiDeck.fps:isPlayers?playersDeck.fps:isLuma?lumaDeck.fps:isQueue?queueDeck.fps:isForm?formDeck.fps:isInOut?inoutDeck.fps:isThread?threadDeck.fps:isFlip?flipDeck.fps:isDone?doneDeck.fps:isTransit?transitDeck.fps:isEcho?echoDeck.fps:isConverge?convergeDeck.fps:isDart?dartDeck.fps:isPress?pressDeck.fps:isDrift?driftDeck.fps:isSilk?silkDeck.fps:isOrchard?orchardDeck.fps:isVault?deck.fps:30)/1000)));
      seek(f);
      if(f<last)token=requestAnimationFrame(draw);
    };
    token=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(token);
  },[ready,playing,harbor,isVault,isOrchard,isSilk,isDrift,isPress,isDart,isConverge,isEcho,isTransit,isDone,isFlip,isThread,isInOut,isForm,isQueue,isLuma,isPlayers,isMimi,isRelay,isLevel,isCount,batchMeta,last]);
  return <div className="relative">
    <MotionPreviewCanvas key={ready} letter={batchMeta?batchMeta.primary:isCount?"H545":isLevel?"F223":isRelay?"J345":isMimi?"R320":isPlayers?"E590":isLuma?"A338":isQueue?"V945":isForm?"X729":isInOut?"T520":isThread?"C517":isFlip?"C575":isDone?"M676":isTransit?"F794":isEcho?"Z514":isConverge?"B934":isDart?"B430":isPress?"D766":isDrift?"A757":isSilk?"Y278":isOrchard?"S423":isVault?"T204":harbor?"harbor":id==="tech.impact_punch"?"punch":"shake"} techniqueId={id} playing={false} manualFrame={frame}/>
    {frame===last && <span className="absolute bottom-1 right-1 rounded bg-black/75 text-[10px] px-2 py-1 text-white">単発終了</span>}
  </div>;
}
