import React, { useEffect, useRef, useState } from "react";
import { ImpactPreview } from "./MotionPreviewCanvas";

const VERIFIED_WEBP_MAP: Record<string, string> = {
  "combo.p3a.07": "tech.card_cascade",
  "combo.p2s.15": "tech.cam_dolly_push",
  "combo.p2s.04": "tech.stripe_wipe",
  "combo.p3a.18": "tech.number_count_up",
  "combo.p2s.10": "tech.light_duotone_cross",
  "combo.p3a.04": "tech.panel_expand",
  "combo.p3a.10": "tech.overshoot_pop_in",
  "combo.b1.01": "tech.line_draw",
  "combo.b1.04": "tech.snap_slide",
  "combo.p3a.11": "tech.iris_wipe",
  "combo.p3a.05": "tech.zoom_match_cut",
  "combo.b1.02": "tech.line_boil",
  "combo.b1.03": "tech.glitch_hit",
  "combo.b1.06": "tech.char_stagger",
  "combo.b1.05": "tech.beat_pulse",
  "combo.p2s.01": "tech.light_sweep",
  "combo.p2s.02": "tech.whip_pan",
  "combo.p3a.19": "tech.vortex_ring",
  "combo.p3a.13": "tech.cam_orbit_arc",
  "combo.p2s.06": "tech.space_3d_card_flip",
};

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeInOut = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawComboFrame(ctx: CanvasRenderingContext2D, id: string, p: number) {
  const W = 320;
  const H = 180;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  // Subtle base background
  ctx.fillStyle = "#0e131d";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 45; gy < H; gy += 45) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  switch (id) {
    case "combo.b1.01": {
      // 罫の到着から見出しを開く: Trim rule -> mask rise -> tracking tighten
      const lineP = easeOut(p / 0.32);
      const txtP = easeOut((p - 0.24) / 0.34);
      const trkP = easeOut((p - 0.34) / 0.32);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(52, 108);
      ctx.lineTo(52 + 216 * lineP, 108);
      ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.rect(40, 56, 240, 50); ctx.clip();
      const letters = "CHAPTER".split("");
      const spread = 14 * (1 - trkP);
      const y = 98 + (1 - txtP) * 34;
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      letters.forEach((ch, i) => {
        const cx = 160 + (i - 3) * (20 + spread);
        ctx.fillText(ch, cx, y);
      });
      ctx.restore();
      break;
    }
    case "combo.b1.02": {
      // 輪郭だけを二コマで呼吸させる: 12fps stepped organic outline boil
      const step = Math.floor(p * 12);
      const jitter = (k: number) => Math.sin(step * 17.3 + k * 5.7) * 2.1;
      ctx.fillStyle = "#191c26";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(160, 92, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const rad = 45 + jitter(i);
        const x = 160 + Math.cos(a) * rad;
        const y = 92 + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.font = "900 18px system-ui"; ctx.textAlign = "center";
      ctx.fillText("12fps", 160, 98);
      break;
    }
    case "combo.b1.03": {
      // 切替をまたぐ局所信号ずれ: Whip pan + localized RGB glitch strip
      const cut = p > 0.5;
      const pan = p > 0.36 && p < 0.64 ? Math.sin(((p - 0.36) / 0.28) * Math.PI) : 0;
      ctx.fillStyle = cut ? "#1e1b4b" : "#172554";
      ctx.fillRect(0, 0, W, H);
      const shiftX = pan * (cut ? 46 : -46);
      ctx.fillStyle = cut ? "#38bdf8" : "#f43f5e";
      rrect(ctx, 84 + shiftX, 52, 152, 76, 12); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
      ctx.fillText(cut ? "SCENE B" : "SCENE A", 160 + shiftX, 98);
      if (pan > 0.15) {
        for (let i = 0; i < 4; i++) {
          const sy = 50 + i * 22;
          const off = (i % 2 === 0 ? 1 : -1) * pan * 26;
          ctx.fillStyle = i % 2 === 0 ? "rgba(244,63,94,0.75)" : "rgba(56,189,248,0.75)";
          ctx.fillRect(40 + off, sy, 240, 7);
        }
      }
      break;
    }
    case "combo.b1.04": {
      // 親パネルの後からカードを配る: Parent expand -> 3 cards cascade
      const panP = easeOut(p / 0.28);
      const pw = 252 * panP;
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      rrect(ctx, 160 - pw / 2, 26, pw, 128, 12);
      ctx.fill(); ctx.stroke();
      const colors = ["#fb7185", "#a78bfa", "#34d399"];
      for (let i = 0; i < 3; i++) {
        const cp = easeOut((p - 0.28 - i * 0.12) / 0.22);
        if (cp <= 0) continue;
        const cx = 52 + i * 76;
        const cy = 54 + (1 - cp) * 28;
        ctx.globalAlpha = cp;
        ctx.fillStyle = colors[i];
        rrect(ctx, cx, cy, 64, 82, 8); ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "900 18px system-ui"; ctx.textAlign = "center";
        ctx.fillText(`0${i + 1}`, cx + 32, cy + 48);
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.b1.05": {
      // 一拍だけ画面を押し込む: Beat pulse + single punch scale
      const hit = p > 0.35 && p < 0.62 ? Math.sin(((p - 0.35) / 0.27) * Math.PI) : 0;
      const sc = 1 + hit * 0.22;
      ctx.save();
      ctx.translate(160, 90); ctx.scale(sc, sc);
      ctx.strokeStyle = hit > 0.2 ? "#f43f5e" : "#334155";
      ctx.lineWidth = 3;
      rrect(ctx, -92, -46, 184, 92, 14); ctx.stroke();
      ctx.fillStyle = hit > 0.2 ? "#fb7185" : "#e2e8f0";
      ctx.font = "900 28px system-ui"; ctx.textAlign = "center";
      ctx.fillText("BEAT 01", 0, 10);
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const active = Math.floor(p * 4) === i;
        ctx.fillStyle = active ? "#f43f5e" : "#334155";
        ctx.beginPath(); ctx.arc(118 + i * 28, 154, active ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case "combo.b1.06": {
      // 帯の下で次の語を仕込む: Stripe wipe + staggered reveal underneath
      const wp = easeInOut((p - 0.15) / 0.45);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, W, H);
      for (let r = 0; r < 4; r++) {
        const rp = clamp((wp - r * 0.08) / 0.7);
        const bw = W * easeOut(rp);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(0, r * 45, bw, 45);
      }
      const word = "NEXT".split("");
      ctx.font = "900 32px system-ui"; ctx.textAlign = "center";
      word.forEach((ch, i) => {
        const cp = easeOut((p - 0.36 - i * 0.07) / 0.2);
        if (cp <= 0) return;
        ctx.fillStyle = "#0f172a";
        ctx.fillText(ch, 100 + i * 40, 102 + (1 - cp) * 18);
      });
      break;
    }
    case "combo.b2.01": {
      // 音を抜き、風切り音で切替を予告: Silence drop -> whoosh -> smash cut
      const smash = p >= 0.56;
      ctx.fillStyle = smash ? "#fef08a" : "#0b1120";
      ctx.fillRect(0, 0, W, H);
      if (!smash) {
        // Waveform dropping to silence then whoosh ramp
        ctx.strokeStyle = p < 0.36 ? "#38bdf8" : "#f43f5e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let x = 24; x < 296; x += 4) {
          const norm = (x - 24) / 272;
          const amp = norm < 0.4 ? 18 : norm < 0.72 ? 1.5 : (norm - 0.72) * 130;
          const y = 90 + Math.sin(x * 0.25 + p * 28) * amp * (p > norm * 0.56 ? 1 : 0.25);
          if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = "#94a3b8"; ctx.font = "700 11px monospace"; ctx.textAlign = "center";
        ctx.fillText(p < 0.36 ? "SILENCE DROP..." : "WHOOSH >>>", 160, 146);
      } else {
        const sc = 1 + (1 - easeOut((p - 0.56) / 0.18)) * 0.25;
        ctx.save(); ctx.translate(160, 90); ctx.scale(sc, sc);
        ctx.fillStyle = "#0f172a"; ctx.font = "900 34px system-ui"; ctx.textAlign = "center";
        ctx.fillText("IMPACT!", 0, 12);
        ctx.restore();
      }
      break;
    }
    case "combo.b2.02": {
      // 影を保ち発光部だけに粒子を重ねる: Hard shadow + localized neon glow + micro dust
      ctx.fillStyle = "#07090f"; ctx.fillRect(0, 0, W, H);
      const pulse = 0.75 + 0.25 * Math.sin(p * Math.PI * 2);
      const grad = ctx.createRadialGradient(160, 90, 8, 160, 90, 76);
      grad.addColorStop(0, `rgba(56,189,248,${0.55 * pulse})`);
      grad.addColorStop(0.5, `rgba(192,38,211,${0.25 * pulse})`);
      grad.addColorStop(1, "rgba(7,9,15,0)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#67e8f9"; ctx.lineWidth = 4;
      rrect(ctx, 114, 58, 92, 64, 10); ctx.stroke();
      // Hard dark shadow band kept clean
      ctx.fillStyle = "#03050a";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(92, 0); ctx.lineTo(54, H); ctx.lineTo(0, H); ctx.fill();
      // Micro dust particles ONLY near glow
      for (let i = 0; i < 14; i++) {
        const a = i * 1.9 + p * 2.4;
        const r = 18 + (i * 11) % 44;
        ctx.fillStyle = "rgba(186,230,253,0.75)";
        ctx.fillRect(160 + Math.cos(a) * r, 90 + Math.sin(a * 0.7) * (r * 0.6), 2, 2);
      }
      break;
    }
    case "combo.b2.03": {
      // 次の環境音を先に出して動作を渡す: L-cut audio bridge + match cut
      const cut = p >= 0.5;
      ctx.fillStyle = cut ? "#132a2e" : "#1e1b2e"; ctx.fillRect(0, 0, W, H);
      const bx = 46 + p * 228;
      ctx.fillStyle = cut ? "#34d399" : "#f472b6";
      ctx.beginPath(); ctx.arc(bx, 76, 16, 0, Math.PI * 2); ctx.fill();
      // Audio tracks at bottom showing J-cut early lead-in
      ctx.fillStyle = "#334155"; ctx.fillRect(24, 134, 272, 10);
      ctx.fillStyle = "#f472b6"; ctx.fillRect(24, 134, 136, 10);
      ctx.fillStyle = "#34d399"; ctx.fillRect(110, 148, 186, 10);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(24 + p * 272, 128, 2, 36);
      ctx.fillStyle = "#a7f3d0"; ctx.font = "700 10px monospace";
      ctx.fillText("AUDIO LEAD (J-CUT)", 114, 127);
      break;
    }
    case "combo.b2.04": {
      // 視点を寄せながら奥から手元へ合焦: Dolly in + rack focus far->near
      const dp = easeInOut(p);
      ctx.fillStyle = "#111827"; ctx.fillRect(0, 0, W, H);
      // Far object blurs as we dolly in
      ctx.save();
      ctx.filter = `blur(${(dp * 4.5).toFixed(1)}px)`;
      ctx.fillStyle = "#64748b";
      rrect(ctx, 180 - dp * 12, 40 - dp * 6, 84 * (1 + dp * 0.25), 54 * (1 + dp * 0.25), 8); ctx.fill();
      ctx.restore();
      // Near object sharpens
      ctx.save();
      ctx.filter = `blur(${((1 - dp) * 5).toFixed(1)}px)`;
      ctx.fillStyle = "#f59e0b";
      rrect(ctx, 62 - dp * 10, 74 - dp * 8, 96 * (1 + dp * 0.28), 64 * (1 + dp * 0.28), 10); ctx.fill();
      ctx.fillStyle = "#0f172a"; ctx.font = "900 15px system-ui"; ctx.textAlign = "center";
      ctx.fillText("FOCUS", 110 + dp * 4, 112);
      ctx.restore();
      break;
    }
    case "combo.b2.05": {
      // 寒暖の交代から縦組見出しを開く: Warm->Cool duotone + vertical Japanese title
      const shift = easeInOut((p - 0.15) / 0.35);
      const r = Math.round(217 * (1 - shift) + 14 * shift);
      const g = Math.round(119 * (1 - shift) + 116 * shift);
      const b = Math.round(6 * (1 - shift) + 144 * shift);
      ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(10,14,22,0.55)"; ctx.fillRect(0, 0, W, H);
      const vp = easeOut((p - 0.42) / 0.32);
      ctx.save(); ctx.beginPath(); ctx.rect(142, 24, 36, 132 * vp); ctx.clip();
      ctx.fillStyle = "#f8fafc"; ctx.font = "800 22px system-ui"; ctx.textAlign = "center";
      ["第", "一", "章", "扉"].forEach((ch, i) => ctx.fillText(ch, 160, 52 + i * 30));
      ctx.restore();
      break;
    }
    case "combo.b2.06": {
      // 影の収束を強拍の明転で切る: Converging shadows -> bright beat cut
      if (p < 0.55) {
        const sp = easeInOut(p / 0.55);
        ctx.fillStyle = "#334155"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#020617";
        ctx.fillRect(0, 0, 152 * sp, H);
        ctx.fillRect(W - 152 * sp, 0, 152 * sp, H);
      } else {
        const bp = easeOut((p - 0.55) / 0.2);
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#0f172a"; ctx.font = "900 26px system-ui"; ctx.textAlign = "center";
        ctx.globalAlpha = bp; ctx.fillText("BRIGHT CUT", 160, 98); ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.p2s.01": {
      // Goodbye Design: Fixed reflection band over rotating dial
      ctx.fillStyle = "#18181b"; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(160, 94); ctx.rotate(p * Math.PI * 2);
      ctx.fillStyle = "#27272a"; ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#71717a"; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = i === 0 ? "#ef4444" : "#facc15";
        ctx.beginPath(); ctx.arc(Math.cos(a) * 42, Math.sin(a) * 42, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // Fixed reflection band at top!
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.beginPath(); ctx.ellipse(160, 56, 42, 10, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "combo.p2s.02": {
      // TRIGUN: Single red vertical axis handing off to horizontal whip
      ctx.fillStyle = "#111111"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#262626"; ctx.fillRect(40, 28, 240, 124);
      if (p < 0.45) {
        const ax = 152 + Math.sin(p * 14) * 3;
        ctx.fillStyle = "#ef4444"; ctx.fillRect(ax, 18, 12, 144);
      } else {
        const wp = easeOut((p - 0.45) / 0.45);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(20 + wp * 60, 82, 260 * (1 - wp * 0.25), 14);
        ctx.fillStyle = "rgba(239,68,68,0.35)";
        ctx.fillRect(0, 74, W, 30);
      }
      break;
    }
    case "combo.p2s.03": {
      // RENDER: Neon wireframe terrain fades to dark leaving subtle ghost -> relight
      const dim = p < 0.45 ? 1 - p / 0.45 : (p - 0.45) / 0.55;
      const alpha = Math.max(0.16, easeInOut(dim));
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = `rgba(56,189,248,${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 6; r++) {
        ctx.beginPath();
        for (let x = 20; x <= 300; x += 20) {
          const y = 135 - r * 14 - Math.sin(x * 0.04 + r * 0.8) * 16;
          if (x === 20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case "combo.p2s.04": {
      // JR東日本 (LINE / LINK / LOOP): 3 text rows -> straight cut to 3 moving transit bands
      ctx.fillStyle = "#101d27"; ctx.fillRect(0, 0, W, H);
      const rows = [
        { txt: "LINE", y: 38, v: 42, col: "#fbe9c2" },
        { txt: "LINK", y: 82, v: 64, col: "#84d8d1" },
        { txt: "LOOP", y: 126, v: 86, col: "#ffad72" },
      ];
      const cut = p >= 0.42;
      const move = p < 0.25 ? 0 : easeOut((p - 0.25) / 0.55);
      rows.forEach((r, idx) => {
        const x = 44 + r.v * move;
        if (!cut) {
          ctx.fillStyle = r.col; ctx.font = "900 22px monospace"; ctx.textAlign = "left";
          ctx.fillText(r.txt, x, r.y + 18);
        } else {
          ctx.fillStyle = r.col;
          rrect(ctx, x, r.y - 4, 126, 26, 4); ctx.fill();
          ctx.fillStyle = "#101d27";
          for (let w = 0; w < 4 - idx; w++) {
            ctx.fillRect(x + 12 + w * 26, r.y + 4, idx === 1 ? 42 : 16, 10);
          }
        }
      });
      break;
    }
    case "combo.p2s.05": {
      // CAPAREZZA: Stepped falling cutout hidden at landing behind foreground wave
      const stepP = Math.floor(p * 12) / 12;
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, W, H);
      const fy = 26 + easeInOut(stepP) * 116;
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.arc(160, fy, 18, 0, Math.PI * 2); ctx.fill();
      // Foreground parallax wave hides contact point
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath(); ctx.moveTo(0, 180);
      for (let x = 0; x <= W; x += 16) {
        ctx.lineTo(x, 122 + Math.sin(x * 0.045 + stepP * 6) * 10);
      }
      ctx.lineTo(W, 180); ctx.closePath(); ctx.fill();
      break;
    }
    case "combo.p2s.06": {
      // Honda Paper: Page flip updating silhouette each flip
      const idx = Math.floor(p * 3);
      const local = (p * 3) % 1;
      const sx = Math.cos(local * Math.PI);
      ctx.fillStyle = "#1c1917"; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(160, 90); ctx.scale(Math.max(0.05, Math.abs(sx)), 1);
      ctx.fillStyle = "#fafaf9"; rrect(ctx, -68, -48, 136, 96, 8); ctx.fill();
      ctx.fillStyle = ["#ef4444", "#2563eb", "#10b981"][idx % 3];
      ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
      ctx.fillText(["CAR", "BIKE", "JET"][idx % 3], 0, 8);
      ctx.restore();
      break;
    }
    case "combo.p2s.07": {
      // magic number: Fixed vermilion frame + crisp B&W graphic inversion
      const inv = p > 0.35 && p < 0.72;
      ctx.fillStyle = inv ? "#0f172a" : "#f5f5f0"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 6;
      ctx.strokeRect(22, 18, W - 44, H - 36);
      ctx.strokeStyle = inv ? "#f5f5f0" : "#0f172a"; ctx.lineWidth = 5;
      for (let r = 20; r <= 50; r += 15) {
        ctx.beginPath(); ctx.arc(160, 90, r, 0, Math.PI * 1.45); ctx.stroke();
      }
      break;
    }
    case "combo.p2s.08": {
      // アルクアラウンド: Foreground peel + 1 sharp hero char in depth
      const peel = easeInOut(p);
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.filter = "blur(3px)"; ctx.fillStyle = "#64748b";
      ctx.font = "800 32px system-ui"; ctx.fillText("WALK", 66, 102); ctx.restore();
      ctx.fillStyle = "#f8fafc"; ctx.font = "900 44px system-ui"; ctx.textAlign = "center";
      ctx.fillText("歩", 206, 106);
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, 0, (1 - peel) * 230, H);
      break;
    }
    case "combo.p2s.09": {
      // Origami: Tiny flying anchor expanding into wide stage
      const open = easeInOut((p - 0.25) / 0.55);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, W, H);
      // Expanding stage frame
      const fw = 90 + open * 210, fh = 60 + open * 100;
      ctx.fillStyle = "#38bdf8"; ctx.globalAlpha = 0.22;
      rrect(ctx, 160 - fw / 2, 90 - fh / 2, fw, fh, 10); ctx.fill(); ctx.globalAlpha = 1;
      // Tiny origami dart at anchor
      const bx = 90 + p * 140;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.moveTo(bx + 14, 90); ctx.lineTo(bx - 10, 80); ctx.lineTo(bx - 4, 90); ctx.lineTo(bx - 10, 100); ctx.closePath(); ctx.fill();
      break;
    }
    case "combo.p2s.10": {
      // flower rhapsody: Duotone pastel flip while title position stays locked
      const flip = p >= 0.45;
      ctx.fillStyle = flip ? "#34d399" : "#f472b6"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = flip ? "#064e3b" : "#ffffff";
      ctx.font = "900 28px system-ui"; ctx.textAlign = "center";
      ctx.fillText("RHAPSODY", 160, 98);
      break;
    }
    case "combo.p2s.11": {
      // ホロライブ: Converging 3D light dots collapsing into pure white negative space
      const wp = easeInOut((p - 0.55) / 0.3);
      ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, W, H);
      const pull = easeInOut(Math.min(1, p / 0.6));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = (1 - pull) * 115 + 6;
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath(); ctx.arc(160 + Math.cos(a) * r, 90 + Math.sin(a) * r * 0.6, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (wp > 0) {
        ctx.fillStyle = `rgba(248,250,252,${wp.toFixed(2)})`; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#0f172a"; ctx.globalAlpha = wp;
        ctx.font = "800 13px monospace"; ctx.textAlign = "center";
        ctx.fillText("2026 COMING SOON", 160, 95); ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.p2s.12": {
      // Aglio e olio: Cool close-up -> warm sunset flash -> cool beat return
      const warm = p > 0.36 && p < 0.58;
      ctx.fillStyle = warm ? "#ea580c" : "#0c4a6e"; ctx.fillRect(0, 0, W, H);
      const hit = p >= 0.58 && p < 0.72 ? 1.12 : 1;
      ctx.save(); ctx.translate(160, 90); ctx.scale(hit, hit);
      ctx.fillStyle = warm ? "#fef08a" : "#7dd3fc";
      ctx.beginPath(); ctx.arc(0, 0, warm ? 38 : 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0f172a"; ctx.font = "900 13px monospace"; ctx.textAlign = "center";
      ctx.fillText(warm ? "WARM FLASH" : "COOL HIT", 0, 5);
      ctx.restore();
      break;
    }
    case "combo.p2s.13": {
      // Z会: Bright warm window morphing into thin dark water caustic reflections
      const mp = easeInOut((p - 0.2) / 0.5);
      ctx.fillStyle = "#09111a"; ctx.fillRect(0, 0, W, H);
      if (mp < 0.5) {
        const a = 1 - mp * 2;
        ctx.fillStyle = `rgba(254,240,138,${a.toFixed(2)})`;
        ctx.fillRect(104, 34, 112, 112);
      } else {
        const a = (mp - 0.5) * 2;
        ctx.strokeStyle = `rgba(186,230,253,${a.toFixed(2)})`; ctx.lineWidth = 2.5;
        for (let i = 0; i < 6; i++) {
          const y = 62 + i * 14;
          const w = 120 - i * 10;
          ctx.beginPath(); ctx.moveTo(160 - w / 2 + Math.sin(p * 12 + i) * 8, y); ctx.lineTo(160 + w / 2 + Math.sin(p * 12 + i) * 8, y); ctx.stroke();
        }
      }
      break;
    }
    case "combo.p2s.14": {
      // Aperture: Low-angle wide backlit levitating figure
      ctx.fillStyle = "#0b1324"; ctx.fillRect(0, 0, W, H);
      const grad = ctx.createRadialGradient(160, 145, 10, 160, 120, 140);
      grad.addColorStop(0, "rgba(253,224,71,0.55)"); grad.addColorStop(1, "rgba(11,19,36,0)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      const fy = 86 - Math.sin(p * Math.PI) * 22;
      ctx.fillStyle = "#090d16"; ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(160, fy, 16, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    case "combo.p2s.16": {
      // ポカリスエット: Orbiting pair crossed by dark foreground cloth wipe
      ctx.fillStyle = "#0c2d48"; ctx.fillRect(0, 0, W, H);
      const sep = 58 - easeInOut(p) * 32;
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath(); ctx.arc(160 - sep, 92, 18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(160 + sep, 92, 18, 0, Math.PI * 2); ctx.fill();
      // Foreground dark cloth sweep at mid-orbit
      const cx = -90 + p * 500;
      ctx.fillStyle = "#020617"; ctx.fillRect(cx, 0, 74, H);
      break;
    }
    case "combo.p3a.01": {
      // クリアアサヒ: Row of products receding to backlit vanishing point
      const push = easeInOut(p);
      ctx.fillStyle = "#1c1917"; ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(160, 74, 4, 160, 74, 90);
      g.addColorStop(0, "rgba(254,240,138,0.85)"); g.addColorStop(1, "rgba(28,25,23,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 3; i >= 0; i--) {
        const sc = 0.45 + (3 - i) * 0.2 + push * 0.18;
        const dx = (3 - i) * 28 * sc;
        ctx.fillStyle = "#f59e0b";
        rrect(ctx, 160 - dx - 10 * sc, 96 - 16 * sc, 20 * sc, 48 * sc, 4); ctx.fill();
        rrect(ctx, 160 + dx - 10 * sc, 96 - 16 * sc, 20 * sc, 48 * sc, 4); ctx.fill();
      }
      break;
    }
    case "combo.p3a.02": {
      // ザバス: Wide athlete motion interrupted by punchy hand close-up cut-in
      const cu = p > 0.36 && p < 0.64;
      ctx.fillStyle = cu ? "#991b1b" : "#111827"; ctx.fillRect(0, 0, W, H);
      if (!cu) {
        const x = 60 + p * 200;
        ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(x, 66, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - 6, 80, 12, 42);
      } else {
        ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(160, 90, 44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 14px monospace"; ctx.textAlign = "center";
        ctx.fillText("CLOSE-UP CUT-IN", 160, 95);
      }
      break;
    }
    case "combo.p3a.03": {
      // LOCUS: Echoing question word handing off to live cut
      if (p < 0.58) {
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
        const n = Math.min(4, Math.floor((p / 0.58) * 5));
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = i === n - 1 ? "#f8fafc" : "rgba(56,189,248,0.45)";
          ctx.font = "900 28px system-ui"; ctx.textAlign = "center";
          ctx.fillText("WHY?", 160, 52 + i * 28);
        }
      } else {
        ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#ffffff"; ctx.font = "900 20px system-ui"; ctx.textAlign = "center";
        ctx.fillText("LIVE WORKPLACE", 160, 96);
      }
      break;
    }
    case "combo.p3a.04": {
      // Astro: Fixed left sidebar + stacking replies on right
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1e293b"; rrect(ctx, 18, 18, 72, 144, 8); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i === 1 ? "#38bdf8" : "#475569";
        rrect(ctx, 28, 34 + i * 24, 52, 12, 4); ctx.fill();
      }
      for (let i = 0; i < 3; i++) {
        const rp = easeOut((p - 0.12 - i * 0.2) / 0.22);
        if (rp <= 0) continue;
        ctx.globalAlpha = rp;
        ctx.fillStyle = i === 2 ? "#0d9488" : "#334155";
        rrect(ctx, 106, 26 + i * 44 + (1 - rp) * 18, 194, 34, 8); ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.p3a.05": {
      // Netflix: Giant hero number docks into sentence
      const dp = easeInOut((p - 0.35) / 0.35);
      ctx.fillStyle = "#141414"; ctx.fillRect(0, 0, W, H);
      const sc = 1 - dp * 0.52;
      const nx = 160 - dp * 72;
      ctx.save(); ctx.translate(nx, 96); ctx.scale(sc, sc);
      ctx.fillStyle = "#e50914"; ctx.font = "900 44px system-ui"; ctx.textAlign = "center";
      ctx.fillText("100M+", 0, 12);
      ctx.restore();
      if (dp > 0.35) {
        ctx.globalAlpha = (dp - 0.35) / 0.65;
        ctx.fillStyle = "#f8fafc"; ctx.font = "800 18px system-ui"; ctx.textAlign = "left";
        ctx.fillText("USERS WORLDWIDE", 132, 102);
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.p3a.06": {
      // Spotify: Phone screen zooms & flips to full-screen video
      const zp = easeInOut((p - 0.2) / 0.55);
      ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, W, H);
      const w = 68 + zp * 252, h = 118 + zp * 62;
      ctx.fillStyle = "#1db954";
      rrect(ctx, 160 - w / 2, 90 - h / 2, w, h, Math.max(0, 14 * (1 - zp))); ctx.fill();
      ctx.fillStyle = "#090d16"; ctx.font = "900 20px system-ui"; ctx.textAlign = "center";
      ctx.fillText(zp > 0.6 ? "FULLSCREEN PLAY" : "APP", 160, 96);
      break;
    }
    case "combo.p3a.08": {
      // メルカリ: Speaker at desk + extruded 3D key-point typography
      const ep = easeOut((p - 0.15) / 0.4);
      ctx.fillStyle = "#171c26"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#334155"; ctx.fillRect(0, 122, W, 58); // desk
      ctx.fillStyle = "#475569"; ctx.beginPath(); ctx.arc(82, 82, 24, 0, Math.PI * 2); ctx.fill();
      // 3D extruded key point on desk
      ctx.globalAlpha = ep;
      ctx.fillStyle = "#0284c7"; ctx.font = "900 26px system-ui";
      ctx.fillText("10億人", 148 + 4, 114 + 4 - (1 - ep) * 14);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText("10億人", 148, 114 - (1 - ep) * 14);
      ctx.globalAlpha = 1;
      break;
    }
    case "combo.p3a.09": {
      // パナソニック: 3 top panels stay while bottom bar opens for announcement
      const bp = easeOut((p - 0.25) / 0.35);
      const topH = 148 - bp * 48;
      const cols = ["#0284c7", "#0d9488", "#4f46e5"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        rrect(ctx, 16 + i * 98, 16, 90, topH, 6); ctx.fill();
      }
      if (bp > 0) {
        ctx.fillStyle = "#f8fafc";
        rrect(ctx, 16, 16 + topH + 8, 288, 44 * bp, 6); ctx.fill();
        ctx.fillStyle = "#0f172a"; ctx.font = "900 14px system-ui"; ctx.textAlign = "center";
        ctx.fillText("NEW SERVICE LAUNCH 2026", 160, 16 + topH + 34);
      }
      break;
    }
    case "combo.p3a.10": {
      // AaaS: Small cause circle -> big result circle
      const c1 = easeOut(p / 0.3);
      const c2 = easeOut((p - 0.35) / 0.35);
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(92, 90, 22 * c1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(120, 90); ctx.lineTo(120 + 38 * c2, 90); ctx.stroke();
      ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(212, 90, 46 * c2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0f172a"; ctx.font = "900 13px system-ui"; ctx.textAlign = "center";
      if (c1 > 0.6) ctx.fillText("原因", 92, 94);
      if (c2 > 0.6) ctx.fillText("大きな結果", 212, 95);
      break;
    }
    case "combo.p3a.11": {
      // DNEG: Light beams sweep inward & collapse into crisp brand word
      const cp = easeInOut(p / 0.65);
      ctx.fillStyle = "#05070c"; ctx.fillRect(0, 0, W, H);
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = `rgba(250,204,21,${(1 - cp * 0.7).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(160 + i * 70 * (1 - cp), 16);
        ctx.lineTo(160 + i * 24 * (1 - cp), 164);
        ctx.stroke();
      }
      if (p > 0.5) {
        ctx.fillStyle = "#fef9c3"; ctx.font = "900 26px system-ui"; ctx.textAlign = "center";
        ctx.globalAlpha = easeOut((p - 0.5) / 0.25);
        ctx.fillText("BRAND", 160, 98); ctx.globalAlpha = 1;
      }
      break;
    }
    case "combo.p3a.12": {
      // Moe Shop: Long kinetic typo zipping alternately L/R behind silhouette
      ctx.fillStyle = "#1e1b4b"; ctx.fillRect(0, 0, W, H);
      const off = (p * 320) % 320;
      ctx.fillStyle = "#f472b6"; ctx.font = "900 22px system-ui";
      ctx.fillText("LOVE TASTE  LOVE TASTE", -160 + off, 66);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("KINETIC BEAT  KINETIC BEAT", 180 - off, 128);
      // Foreground cutout silhouette
      ctx.fillStyle = "#090d16";
      ctx.beginPath(); ctx.arc(160, 88, 30, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "combo.p3a.13": {
      // KMNZ: Rotating product showcase shifting iridescent front finish color
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
      const hue = Math.round(p * 360);
      const sx = Math.cos(p * Math.PI * 2);
      ctx.save(); ctx.translate(160, 90); ctx.scale(Math.max(0.18, Math.abs(sx)), 1);
      ctx.fillStyle = `hsl(${hue}, 82%, 62%)`;
      rrect(ctx, -44, -52, 88, 104, 14); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 10px monospace"; ctx.textAlign = "center";
      ctx.fillText(`COLOR FINISH ${hue}°`, 160, 162);
      break;
    }
    case "combo.p3a.14": {
      // THE TIME: Interwoven ribbon unfolding into 3-column comparison grid
      const up = easeInOut((p - 0.18) / 0.52);
      ctx.fillStyle = "#0c1424"; ctx.fillRect(0, 0, W, H);
      const cols = ["#38bdf8", "#a78bfa", "#34d399"];
      for (let i = 0; i < 3; i++) {
        const x = 128 * (1 - up) + (24 + i * 96) * up;
        const y = (64 + i * 16) * (1 - up) + 34 * up;
        const w = 64 * (1 - up) + 80 * up;
        const h = 24 * (1 - up) + 112 * up;
        ctx.fillStyle = cols[i]; rrect(ctx, x, y, w, h, 8); ctx.fill();
      }
      break;
    }
    case "combo.p3a.15": {
      // sissonne: Sketch guide lines intersection -> paper collage cascade
      const lp = easeOut(p / 0.35);
      ctx.fillStyle = "#faf5ec"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(40, 30); ctx.lineTo(40 + 240 * lp, 30 + 120 * lp); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(280, 30); ctx.lineTo(280 - 240 * lp, 30 + 120 * lp); ctx.stroke();
      ctx.setLineDash([]);
      const cols = ["#fb7185", "#fbbf24", "#34d399"];
      for (let i = 0; i < 3; i++) {
        const cp = easeOut((p - 0.32 - i * 0.14) / 0.22);
        if (cp <= 0) continue;
        ctx.save(); ctx.translate(160 + (i - 1) * 28, 90 + (i - 1) * 8); ctx.rotate((i - 1) * 0.14);
        ctx.fillStyle = cols[i]; rrect(ctx, -28 * cp, -20 * cp, 56 * cp, 40 * cp, 4); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "combo.p3a.16": {
      // モエチャッカファイア: Hue flip + glitch + horizontal anamorphic flare
      const inv = p > 0.45;
      ctx.fillStyle = inv ? "#4c0519" : "#082f49"; ctx.fillRect(0, 0, W, H);
      if (p > 0.38 && p < 0.56) {
        ctx.fillStyle = "rgba(56,189,248,0.85)"; ctx.fillRect(0, 86, W, 8);
      }
      ctx.fillStyle = inv ? "#fda4af" : "#7dd3fc";
      ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
      ctx.fillText(inv ? "MEMORY SHIFT" : "PRESENT", 160, 96);
      break;
    }
    case "combo.p3a.17": {
      // WOW AR: Floating 3D extruded route arrows lifting off perspective street
      const dp = easeInOut(p);
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(40, 175); ctx.lineTo(130, 62); ctx.moveTo(280, 175); ctx.lineTo(190, 62); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const t = (i / 3 + dp) % 1;
        const y = 152 - t * 84;
        const sc = 1.2 - t * 0.65;
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath(); ctx.moveTo(160, y - 14 * sc); ctx.lineTo(160 - 22 * sc, y + 8 * sc); ctx.lineTo(160 + 22 * sc, y + 8 * sc); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "combo.p3a.18": {
      // hama: Progress bar 0->100% -> wedge wipe into emerald done card
      if (p < 0.58) {
        const prog = easeInOut(p / 0.58);
        ctx.fillStyle = "#111827"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#1e293b"; rrect(ctx, 48, 86, 224, 18, 9); ctx.fill();
        ctx.fillStyle = "#38bdf8"; rrect(ctx, 48, 86, 224 * prog, 18, 9); ctx.fill();
        ctx.fillStyle = "#f8fafc"; ctx.font = "900 20px monospace"; ctx.textAlign = "center";
        ctx.fillText(`${Math.round(prog * 100)}%`, 160, 72);
      } else {
        const dp = easeOut((p - 0.58) / 0.25);
        ctx.fillStyle = "#059669";
        rrect(ctx, 160 - 110 * dp, 90 - 52 * dp, 220 * dp, 104 * dp, 14); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 24px system-ui"; ctx.textAlign = "center";
        if (dp > 0.5) ctx.fillText("✓ DONE", 160, 98);
      }
      break;
    }
    case "combo.p3a.19": {
      // NHK: Circular text ring spiraling into vortex -> iris close
      ctx.fillStyle = "#1e1b4b"; ctx.fillRect(0, 0, W, H);
      const shrink = 1 - easeInOut((p - 0.45) / 0.45) * 0.85;
      const chars = "JINGLE•AUDIO•".split("");
      ctx.fillStyle = "#fde047"; ctx.font = "900 13px monospace"; ctx.textAlign = "center";
      chars.forEach((ch, i) => {
        const a = (i / chars.length) * Math.PI * 2 + p * Math.PI * 3;
        const r = 56 * shrink;
        ctx.fillText(ch, 160 + Math.cos(a) * r, 94 + Math.sin(a) * r);
      });
      ctx.strokeStyle = "#f472b6"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(160, 90, 22 * shrink, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case "combo.p3a.20": {
      // WOW 20th: Giant anniversary number + central freeze silhouette punch
      const hit = p > 0.42;
      ctx.fillStyle = hit ? "#f8fafc" : "#090d16"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = hit ? "#ef4444" : "#38bdf8";
      ctx.font = "900 84px system-ui"; ctx.textAlign = "center";
      const gx = p > 0.34 && p < 0.48 ? Math.sin(p * 120) * 10 : 0;
      ctx.fillText("20", 160 + gx, 120);
      ctx.fillStyle = hit ? "#090d16" : "#f8fafc";
      ctx.beginPath(); ctx.arc(160, 74, 15, 0, Math.PI * 2); ctx.fill();
      rrect(ctx, 144, 92, 32, 46, 8); ctx.fill();
      break;
    }
    default: {
      // Fallback (should never hit since all 48 combos are explicitly mapped)
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(60 + p * 200, 90, 18, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export default function ComboPreviewCanvas({
  comboId,
  playing = true,
}: {
  comboId: string;
  playing?: boolean;
}) {
  const verifiedTech = VERIFIED_WEBP_MAP[comboId];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (verifiedTech) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: "120px", threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [verifiedTech]);

  useEffect(() => {
    if (verifiedTech) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!playing || !inView) {
      drawComboFrame(ctx, comboId, 0.55);
      return;
    }

    let raf = 0;
    const periodMs = 2400;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = ((now - t0) % periodMs) / periodMs;
      drawComboFrame(ctx, comboId, p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [comboId, playing, inView, verifiedTech]);

  if (verifiedTech) {
    return (
      <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black/50 border border-white/10">
        <ImpactPreview id={verifiedTech} playing={playing} />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0e131d] border border-white/10">
      <canvas ref={canvasRef} width={320} height={180} className="w-full h-full block" />
    </div>
  );
}
