import React, { useEffect, useRef } from "react";
import type { MotionDomainId, MotionLabParams } from "@/lib/motionDictionary";
import { PREVIEW_TOTAL_FRAMES } from "./MotionPreviewCanvas";

interface OverheadSchematicCanvasProps {
  techniqueId: string;
  domain: MotionDomainId;
  frame: number;
  labParams?: MotionLabParams;
}

function kelvinToRgb(k: number): [number, number, number] {
  const t = Math.max(2000, Math.min(10000, k)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = Math.max(0, Math.min(255, 99.47 * Math.log(t) - 161.12));
    b = t <= 19 ? 0 : Math.max(0, Math.min(255, 138.52 * Math.log(t - 10) - 305.04));
  } else {
    r = Math.max(0, Math.min(255, 329.7 * Math.pow(t - 60, -0.1332)));
    g = Math.max(0, Math.min(255, 288.12 * Math.pow(t - 60, -0.0755)));
    b = 255;
  }
  return [Math.round(r), Math.round(g), Math.round(b)];
}

function easeInOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function drawBlueprintGrid(ctx: CanvasRenderingContext2D, W: number, H: number, title: string, badge: string) {
  ctx.fillStyle = "#080c14";
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid (1m scale)
  ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
  ctx.lineWidth = 1;
  const step = 28;
  for (let x = (W / 2) % step; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = (H / 2) % step; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Center crosshair
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 26);
  ctx.lineTo(W / 2, H - 14);
  ctx.moveTo(14, H / 2);
  ctx.lineTo(W - 14, H / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Header badge
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(10, 8, 220, 20);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.strokeRect(10, 8, 220, 20);
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 9.5px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(title, 16, 21);

  // Right status pill
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  const bw = Math.max(76, badge.length * 6.5 + 14);
  ctx.fillRect(W - bw - 10, 8, bw, 20);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
  ctx.strokeRect(W - bw - 10, 8, bw, 20);
  ctx.fillStyle = "#fbbf24";
  ctx.textAlign = "right";
  ctx.fillText(badge, W - 16, 21);
  ctx.textAlign = "left";
}

function drawSubjectTop(ctx: CanvasRenderingContext2D, x: number, y: number, label = "SUBJECT", facingRad = Math.PI / 2) {
  ctx.save();
  ctx.translate(x, y);
  // Outer aura ring
  ctx.strokeStyle = "rgba(248, 250, 252, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();

  // Body circle
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  // Facing nose indicator
  ctx.rotate(facingRad);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(9, -4.5);
  ctx.lineTo(9, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(248, 250, 252, 0.82)";
  ctx.font = "bold 8.5px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + 30);
  ctx.textAlign = "left";
}

function drawCameraTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aimX: number,
  aimY: number,
  fovDeg: number,
  coneLen: number,
  label = "CAM"
) {
  const angle = Math.atan2(aimY - y, aimX - x);
  const halfFov = ((Math.max(15, Math.min(95, fovDeg)) * Math.PI) / 180) / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // FOV Frustum cone
  const grad = ctx.createLinearGradient(0, 0, coneLen, 0);
  grad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
  grad.addColorStop(1, "rgba(56, 189, 248, 0.02)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(coneLen * Math.cos(-halfFov), coneLen * Math.sin(-halfFov));
  ctx.lineTo(coneLen * Math.cos(halfFov), coneLen * Math.sin(halfFov));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(coneLen * Math.cos(-halfFov), coneLen * Math.sin(-halfFov));
  ctx.moveTo(0, 0);
  ctx.lineTo(coneLen * Math.cos(halfFov), coneLen * Math.sin(halfFov));
  ctx.stroke();

  // Camera body
  ctx.fillStyle = "#0ea5e9";
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 1.2;
  ctx.fillRect(-10, -7, 15, 14);
  ctx.strokeRect(-10, -7, 15, 14);
  // Lens barrel
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(5, -4, 5, 8);
  ctx.restore();

  ctx.fillStyle = "#7dd3fc";
  ctx.font = "bold 8.5px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + 20);
  ctx.textAlign = "left";
}

function drawLightFixtureTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aimX: number,
  aimY: number,
  rgb: [number, number, number],
  spreadDeg: number,
  beamLen: number,
  label: string,
  power = 1.0,
  softbox = true
) {
  const angle = Math.atan2(aimY - y, aimX - x);
  const half = ((spreadDeg * Math.PI) / 180) / 2;
  const [r, g, b] = rgb;
  const alpha = Math.max(0.12, Math.min(0.65, 0.34 * power));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Light beam cone
  const grad = ctx.createLinearGradient(0, 0, beamLen, 0);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  grad.addColorStop(0.7, `rgba(${r},${g},${b},${alpha * 0.35})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(beamLen * Math.cos(-half), beamLen * Math.sin(-half));
  ctx.lineTo(beamLen * Math.cos(half), beamLen * Math.sin(half));
  ctx.closePath();
  ctx.fill();

  // Softbox bar or Fresnel housing
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  if (softbox) {
    ctx.fillRect(-5, -13, 8, 26);
    ctx.strokeRect(-5, -13, 8, 26);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = `rgb(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 40)})`;
  ctx.font = "bold 8.5px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y - 16);
  ctx.textAlign = "left";
}

function drawShadowThrow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  lx: number,
  ly: number,
  len = 72
) {
  const ang = Math.atan2(sy - ly, sx - lx);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ang);
  const grad = ctx.createLinearGradient(11, 0, len, 0);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(8, -11);
  ctx.lineTo(len, -22);
  ctx.lineTo(len, 22);
  ctx.lineTo(8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderColorPipelineSchematic(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  techniqueId: string,
  p: number,
  lab: MotionLabParams
) {
  drawBlueprintGrid(ctx, W, H, "COLOR SCOPE & 8-NODE FLOW", `${lab.kelvin}K · ${lab.intensity}%`);

  // Left: Vectorscope circle
  const vx = W * 0.27;
  const vy = H * 0.56;
  const vr = Math.min(W, H) * 0.31;

  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(vx, vy, vr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(vx, vy, vr * 0.55, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(148,163,184,0.18)";
  ctx.stroke();

  // Skin-tone I-Line (top-left warm-orange ~ -57deg in vectorscope standard)
  const skinAng = -Math.PI * 0.68;
  ctx.strokeStyle = "rgba(251, 146, 60, 0.65)";
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(vx, vy);
  ctx.lineTo(vx + Math.cos(skinAng) * vr, vy + Math.sin(skinAng) * vr);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#fdba74";
  ctx.font = "8px ui-monospace, monospace";
  ctx.fillText("SKIN I-LINE", vx + Math.cos(skinAng) * (vr + 4) - 24, vy + Math.sin(skinAng) * (vr + 4));

  // Target hue labels around wheel
  const hues: Array<[string, number, string]> = [
    ["R", -Math.PI * 0.58, "#f87171"],
    ["YL", -Math.PI * 0.85, "#facc15"],
    ["G", Math.PI * 0.72, "#4ade80"],
    ["CY", Math.PI * 0.42, "#22d3ee"],
    ["B", Math.PI * 0.08, "#60a5fa"],
    ["MG", -Math.PI * 0.25, "#e879f9"],
  ];
  for (const [lbl, a, col] of hues) {
    ctx.fillStyle = col;
    ctx.font = "bold 8px ui-monospace, monospace";
    ctx.fillText(lbl, vx + Math.cos(a) * (vr + 9) - 4, vy + Math.sin(a) * (vr + 9) + 3);
  }

  // Animated color shift cloud
  const kShift = (lab.kelvin - 5600) / 4000;
  const amp = (0.55 + 0.35 * Math.sin(p * Math.PI * 2)) * (lab.intensity / 100);
  const drawBlob = (ang: number, dist: number, col: string, rad: number, tag: string) => {
    const bx = vx + Math.cos(ang) * vr * dist;
    const by = vy + Math.sin(ang) * vr * dist;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 8px ui-monospace, monospace";
    ctx.fillText(tag, bx - 10, by + 3);
  };

  if (techniqueId === "tech.color_teal_orange_cinema") {
    drawBlob(Math.PI * 0.38, 0.58 * amp, "rgba(34,211,238,0.85)", 22, "SHAD");
    drawBlob(-Math.PI * 0.68 - kShift * 0.2, 0.62 * amp, "rgba(251,146,60,0.9)", 24, "HIGH");
  } else if (techniqueId === "tech.color_kodak2383_film_print") {
    drawBlob(Math.PI * 0.45, 0.42 * amp, "rgba(45,212,191,0.75)", 20, "TOE");
    drawBlob(-Math.PI * 0.78, 0.55 * amp, "rgba(250,204,21,0.85)", 22, "2383");
  } else if (techniqueId === "tech.color_bleach_bypass_gritty") {
    drawBlob(Math.PI * 0.2, 0.22 * amp, "rgba(148,163,184,0.85)", 24, "DESAT");
  } else if (techniqueId === "tech.color_pastel_highkey_clean") {
    drawBlob(-Math.PI * 0.35, 0.34 * amp, "rgba(244,114,182,0.7)", 22, "SOFT");
    drawBlob(Math.PI * 0.35, 0.32 * amp, "rgba(125,211,252,0.7)", 20, "AIR");
  } else if (techniqueId === "tech.color_skin_isolation_qualifier") {
    drawBlob(skinAng, 0.55, "rgba(251,146,60,0.95)", 18, "SKIN");
    drawBlob(Math.PI * 0.28, 0.62 * amp, "rgba(56,189,248,0.78)", 22, "BG");
  } else {
    // part_color_monochrome
    drawBlob(-Math.PI * 0.58, 0.72 * amp, "rgba(239,68,68,0.95)", 20, "HERO");
    drawBlob(0, 0.08, "rgba(203,213,225,0.65)", 18, "MONO");
  }

  // Right: DaVinci Resolve 8-Node Tree schematic
  const nx0 = W * 0.54;
  const ny0 = 56;
  const nodes = [
    "01 CST In",
    "02 Primary",
    "03 Contrast",
    "04 Split/Look",
    "05 Qualifier",
    "06 Window",
    "07 Grain",
    "08 Rec.709",
  ];
  const activeIdx = Math.floor(p * 8) % 8;
  ctx.fillStyle = "rgba(148,163,184,0.85)";
  ctx.font = "bold 9px ui-monospace, monospace";
  ctx.fillText("RESOLVE 8-NODE SIGNAL FLOW", nx0, ny0 - 10);

  nodes.forEach((lbl, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = nx0 + col * 92;
    const y = ny0 + row * 38;
    const isActive = i === activeIdx || i === 3 || i === 4;
    ctx.fillStyle = i === activeIdx ? "rgba(251,191,36,0.28)" : isActive ? "rgba(56,189,248,0.16)" : "rgba(30,41,59,0.85)";
    ctx.strokeStyle = i === activeIdx ? "#fbbf24" : isActive ? "#38bdf8" : "rgba(148,163,184,0.3)";
    ctx.lineWidth = i === activeIdx ? 1.6 : 1;
    ctx.fillRect(x, y, 80, 24);
    ctx.strokeRect(x, y, 80, 24);
    ctx.fillStyle = i === activeIdx ? "#fef08a" : "#e2e8f0";
    ctx.font = "bold 8.5px ui-monospace, monospace";
    ctx.fillText(lbl, x + 6, y + 15);
    if (col === 0) {
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.beginPath();
      ctx.moveTo(x + 80, y + 12);
      ctx.lineTo(x + 92, y + 12);
      ctx.stroke();
    }
  });
}

function renderLightOverhead(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  techniqueId: string,
  p: number,
  lab: MotionLabParams
) {
  if (techniqueId.startsWith("tech.color_")) {
    renderColorPipelineSchematic(ctx, W, H, techniqueId, p, lab);
    return;
  }

  const power = lab.intensity / 100;
  const keyRgb = kelvinToRgb(lab.kelvin);
  const spread = 24 + (lab.roughness / 100) * 46;
  const sx = W * 0.5;
  const sy = H * 0.48;
  const camX = W * 0.5;
  const camY = H * 0.84;
  const sweep = Math.sin(p * Math.PI * 2);

  drawBlueprintGrid(ctx, W, H, "TOP VIEW · 照明スタジオ俯瞰図", `${lab.kelvin}K · ${lab.intensity}%`);

  // Studio cyclorama backdrop arc
  ctx.strokeStyle = "rgba(148,163,184,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.16, H * 0.2);
  ctx.quadraticCurveTo(W * 0.5, H * 0.12, W * 0.84, H * 0.2);
  ctx.stroke();

  if (techniqueId === "tech.light_three_point_studio") {
    const kx = sx + 108 + sweep * 14;
    const ky = sy + 64;
    drawShadowThrow(ctx, sx, sy, kx, ky, 82);
    drawLightFixtureTop(ctx, kx, ky, sx, sy, keyRgb, spread, 155, "KEY 1.0EV", power, true);
    drawLightFixtureTop(ctx, sx - 114, sy + 56, sx, sy, [186, 230, 253], spread + 18, 145, "FILL -2EV", power * 0.45, true);
    drawLightFixtureTop(ctx, sx - 58, sy - 72, sx, sy, [254, 240, 138], 28, 115, "BACK +0.5EV", power * 0.75, false);
  } else if (techniqueId === "tech.light_cinematic_rim") {
    const rx = sx + 68 * Math.cos(-Math.PI * 0.35 + sweep * 0.28);
    const ry = sy - 76;
    drawShadowThrow(ctx, sx, sy, rx, ry, 75);
    drawLightFixtureTop(ctx, rx, ry, sx, sy, keyRgb, 28, 145, "RIM +1.5EV", power * 1.2, false);
    drawLightFixtureTop(ctx, sx - 120, sy + 45, sx, sy, [56, 189, 248], 65, 110, "AMBIENT -3EV", 0.25, true);
    // Rim glow arc on subject rear
    ctx.strokeStyle = `rgb(${keyRgb[0]},${keyRgb[1]},${keyRgb[2]})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 13, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  } else if (techniqueId === "tech.light_volumetric_godrays") {
    const gx = sx - 135;
    const gy = sy - 62 + sweep * 18;
    // Haze box
    ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
    ctx.fillRect(W * 0.15, H * 0.22, W * 0.7, H * 0.5);
    ctx.fillStyle = "rgba(148,163,184,0.55)";
    ctx.font = "8px ui-monospace, monospace";
    ctx.fillText("HAZE / VOLUMETRIC FOG", W * 0.17, H * 0.26);
    drawLightFixtureTop(ctx, gx, gy, sx + 70, sy + 28, keyRgb, 24, 260, "SUN / BEAM", power * 1.25, false);
    // Slit gobo blocker
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx + 46, gy - 14);
    ctx.lineTo(gx + 38, gy + 4);
    ctx.moveTo(gx + 34, gy + 18);
    ctx.lineTo(gx + 26, gy + 36);
    ctx.stroke();
  } else if (techniqueId === "tech.light_golden_backlight") {
    const bx = sx + sweep * 26;
    const by = sy - 86;
    drawShadowThrow(ctx, sx, sy, bx, by, 72);
    drawLightFixtureTop(ctx, bx, by, camX, camY, [255, 180, 70], 34, 210, "SUN 3000K (逆光)", power * 1.3, false);
    // Flare axis to lens
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(camX, camY);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (techniqueId === "tech.light_neon_cyber_bloom") {
    drawLightFixtureTop(ctx, sx - 122, sy - 10 + sweep * 14, sx, sy, [236, 72, 153], 58, 155, "NEON MAGENTA", power, true);
    drawLightFixtureTop(ctx, sx + 122, sy + 10 - sweep * 14, sx, sy, [34, 211, 238], 58, 155, "NEON CYAN", power, true);
  } else if (techniqueId === "tech.light_duotone_cross") {
    drawLightFixtureTop(ctx, sx + 115, sy + 52, sx, sy, [251, 146, 60], spread, 155, "WARM 3200K", power, true);
    drawLightFixtureTop(ctx, sx - 108, sy - 62, sx, sy, [34, 211, 238], spread, 155, "TEAL 7800K", power, true);
  } else if (techniqueId === "tech.light_noir_hard_shadow") {
    const lx = sx - 128;
    const ly = sy + 28 + sweep * 16;
    drawShadowThrow(ctx, sx, sy, lx, ly, 92);
    drawLightFixtureTop(ctx, lx, ly, sx, sy, [241, 245, 249], 22, 200, "HARD FRESNEL", power * 1.2, false);
    // Venetian blind slats between lamp and subject
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(sx - 66, sy + i * 9 - 4);
      ctx.lineTo(sx - 60, sy + i * 9 + 4);
      ctx.stroke();
    }
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "8px ui-monospace, monospace";
    ctx.fillText("GOBO", sx - 76, sy - 26);
  } else if (techniqueId === "tech.light_glass_caustics") {
    const lx = sx - 125;
    const ly = sy - 38 + sweep * 24;
    drawLightFixtureTop(ctx, lx, ly, sx, sy, keyRgb, 20, 145, "POINT SOURCE", power, false);
    // Refracted rainbow caustic rays emerging behind glass sphere
    const colors = ["#f87171", "#facc15", "#4ade80", "#38bdf8", "#c084fc"];
    const baseAng = Math.atan2(sy - ly, sx - lx);
    colors.forEach((c, idx) => {
      const a = baseAng + (idx - 2) * 0.14;
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 12, sy + Math.sin(a) * 12);
      ctx.lineTo(sx + Math.cos(a) * 95, sy + Math.sin(a) * 95);
      ctx.stroke();
    });
  } else if (techniqueId === "tech.light_anamorphic_flare") {
    const lx = sx + sweep * 75;
    const ly = sy - 68;
    drawLightFixtureTop(ctx, lx, ly, camX, camY, [56, 189, 248], 26, 190, "FLARE SOURCE", power * 1.2, false);
    // Horizontal anamorphic streak across camera lens
    const streak = ctx.createLinearGradient(camX - 110, camY, camX + 110, camY);
    streak.addColorStop(0, "rgba(56,189,248,0)");
    streak.addColorStop(0.5, "rgba(125,211,252,0.95)");
    streak.addColorStop(1, "rgba(56,189,248,0)");
    ctx.strokeStyle = streak;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(camX - 110, camY - 12);
    ctx.lineTo(camX + 110, camY - 12);
    ctx.stroke();
  } else {
    // halation / iridescent / soft_caustic_pool
    const ang = -Math.PI * 0.75 + p * Math.PI * 0.5;
    const lx = sx + Math.cos(ang) * 105;
    const ly = sy + Math.sin(ang) * 78;
    drawShadowThrow(ctx, sx, sy, lx, ly, 76);
    drawLightFixtureTop(ctx, lx, ly, sx, sy, keyRgb, spread + 10, 155, "SWEEP KEY", power, true);
    if (techniqueId === "tech.light_soft_caustic_pool") {
      ctx.strokeStyle = `rgba(${keyRgb[0]},${keyRgb[1]},${keyRgb[2]},${0.35 + 0.25 * Math.sin(p * Math.PI * 2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 34 + 8 * Math.sin(p * Math.PI * 2), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawCameraTop(ctx, camX, camY, sx, sy, lab.fovDeg, 125, `CAM ${lab.fovDeg}°`);
  drawSubjectTop(ctx, sx, sy, "HERO");
}

function render3DCameraOverhead(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  techniqueId: string,
  p: number,
  lab: MotionLabParams
) {
  const e = easeInOut(p);
  const cx = W * 0.5;
  const heroY = H * 0.44;
  const farY = H * 0.22;
  const fgY = H * 0.61;
  const intensityScale = lab.intensity / 100;

  drawBlueprintGrid(ctx, W, H, "TOP VIEW · 3D カメラ軌道俯瞰図", `FOV ${lab.fovDeg}°`);

  // Depth Layer Planes: Far Backdrop & Foreground Pillars
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 115, farY);
  ctx.lineTo(cx + 115, farY);
  ctx.stroke();
  ctx.fillStyle = "#38bdf8";
  ctx.font = "8px ui-monospace, monospace";
  ctx.fillText("FAR WALL (Z=+700)", cx - 44, farY - 6);

  // Foreground pillars (left & right)
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(cx - 88, fgY - 6, 14, 12);
  ctx.fillRect(cx + 74, fgY - 6, 14, 12);
  ctx.fillStyle = "#fcd34d";
  ctx.fillText("FG Z=-420", cx - 102, fgY + 18);

  let camX = cx;
  let camY = H * 0.85;
  let aimX = cx;
  let aimY = heroY;
  let fov = lab.fovDeg;

  if (techniqueId === "tech.cam_dolly_push") {
    // Dotted dolly rail
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, H * 0.88);
    ctx.lineTo(cx, H * 0.64);
    ctx.stroke();
    ctx.setLineDash([]);
    camY = H * (0.88 - 0.24 * e * Math.min(1.3, intensityScale));
  } else if (techniqueId === "tech.cam_orbit_arc") {
    const r = 108;
    const startA = Math.PI * 0.82;
    const endA = Math.PI * 0.18;
    ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, heroY, r, endA, startA);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = startA + (endA - startA) * e;
    camX = cx + Math.cos(ang) * r;
    camY = heroY + Math.sin(ang) * r;
  } else if (techniqueId === "tech.cam_dolly_zoom") {
    const osc = Math.sin(p * Math.PI);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, H * 0.66);
    ctx.lineTo(cx, H * 0.9);
    ctx.stroke();
    ctx.setLineDash([]);
    // Pull back while narrowing FOV!
    camY = H * (0.68 + 0.21 * osc);
    fov = Math.max(18, Math.min(82, lab.fovDeg * (1.35 - 0.72 * osc)));
    ctx.fillStyle = "#fda4af";
    ctx.font = "bold 8.5px ui-monospace, monospace";
    ctx.fillText(`DOLLY BACK + ZOOM IN (${Math.round(fov)}°)`, 14, H - 12);
  } else if (techniqueId === "tech.cam_crane_pedestal") {
    camY = H * (0.84 - 0.14 * e);
    // Side elevation height bar on right
    const bx = W - 34;
    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.strokeRect(bx, 42, 16, H - 64);
    const hy = 52 + (H - 84) * e;
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(bx + 2, hy - 4, 12, 8);
    ctx.fillStyle = "#fde68a";
    ctx.font = "8px ui-monospace, monospace";
    ctx.fillText("Y高度", bx - 6, 38);
  } else if (techniqueId === "tech.cam_whip_z_pass") {
    ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, H * 0.9);
    ctx.lineTo(cx, H * 0.25);
    ctx.stroke();
    ctx.setLineDash([]);
    camY = H * (0.9 - 0.62 * e);
    aimY = camY - 80;
  } else if (techniqueId === "tech.cam_rack_focus_dof") {
    camY = H * 0.86;
    // Animated Focus Plane Band sliding from FG to Far
    const focusY = fgY + (farY - fgY) * (0.5 - 0.5 * Math.cos(p * Math.PI * 2));
    ctx.fillStyle = "rgba(52, 211, 153, 0.24)";
    ctx.fillRect(cx - 105, focusY - 9, 210, 18);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 105, focusY);
    ctx.lineTo(cx + 105, focusY);
    ctx.stroke();
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "bold 8.5px ui-monospace, monospace";
    ctx.fillText("FOCUS PLANE (ピント面)", cx + 12, focusY - 12);
  } else if (techniqueId === "tech.space_3d_depth_carousel") {
    // 6 cards orbiting hero center
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + p * Math.PI * 2;
      const rx = cx + Math.cos(a) * 62;
      const ry = heroY + Math.sin(a) * 32;
      ctx.fillStyle = i === 0 ? "#ef4444" : "#94a3b8";
      ctx.fillRect(rx - 8, ry - 4, 16, 8);
    }
  } else {
    // bank / flip / stack / extrude / ribbon
    const ang = (p - 0.5) * 0.7;
    camX = cx + Math.sin(ang) * 58;
    camY = H * 0.84 - Math.abs(Math.cos(ang)) * 18;
  }

  drawSubjectTop(ctx, cx, heroY, "HERO (Z=0)");
  drawCameraTop(ctx, camX, camY, aimX, aimY, fov, 135, `CAM ${Math.round(fov)}°`);
}

function renderLiveActionOverhead(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  techniqueId: string,
  p: number,
  lab: MotionLabParams
) {
  const isEditing =
    techniqueId === "tech.live_speed_ramp" ||
    techniqueId === "tech.live_action_match_cut" ||
    techniqueId === "tech.live_j_l_cut_audio_bridge" ||
    techniqueId === "tech.live_smash_cut_contrast" ||
    techniqueId === "tech.live_jump_cut_rhythm" ||
    techniqueId === "tech.live_freeze_frame_callout";

  if (isEditing) {
    drawBlueprintGrid(ctx, W, H, "TIMELINE · 編集構造図式（V1 / A1）", `${Math.round(p * 100)}%`);
    const tx = 26;
    const tw = W - 52;
    const vY = 66;
    const aY = 122;
    const headX = tx + tw * p;

    // V1 track
    ctx.fillStyle = "rgba(148,163,184,0.8)";
    ctx.font = "bold 9px ui-monospace, monospace";
    ctx.fillText("V1 映像", tx, vY - 6);
    ctx.fillText("A1 音声 / SE", tx, aY - 6);

    if (techniqueId === "tech.live_j_l_cut_audio_bridge") {
      // Video cut at 50%, Audio enters early at 35% (J-Cut)
      ctx.fillStyle = "rgba(56,189,248,0.35)";
      ctx.fillRect(tx, vY, tw * 0.5, 26);
      ctx.fillStyle = "rgba(239,68,68,0.45)";
      ctx.fillRect(tx + tw * 0.5 + 2, vY, tw * 0.5 - 2, 26);

      ctx.fillStyle = "rgba(56,189,248,0.25)";
      ctx.fillRect(tx, aY, tw * 0.35, 26);
      ctx.fillStyle = "rgba(251,191,36,0.55)";
      ctx.fillRect(tx + tw * 0.35 + 2, aY, tw * 0.65 - 2, 26);

      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 8.5px ui-monospace, monospace";
      ctx.fillText("← 音声が先行侵入 (J-CUT)", tx + tw * 0.36, aY + 17);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText("CUT A", tx + 8, vY + 17);
      ctx.fillText("CUT B", tx + tw * 0.54, vY + 17);
    } else if (techniqueId === "tech.live_speed_ramp") {
      ctx.fillStyle = "rgba(56,189,248,0.4)";
      ctx.fillRect(tx, vY, tw * 0.3, 26);
      ctx.fillStyle = "rgba(251,191,36,0.45)";
      ctx.fillRect(tx + tw * 0.3, vY, tw * 0.4, 26);
      ctx.fillStyle = "rgba(56,189,248,0.4)";
      ctx.fillRect(tx + tw * 0.7, vY, tw * 0.3, 26);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 8.5px ui-monospace, monospace";
      ctx.fillText("FAST 380%", tx + 8, vY + 17);
      ctx.fillText("SLOW 30% (主題強調)", tx + tw * 0.35, vY + 17);
      ctx.fillText("FAST 380%", tx + tw * 0.74, vY + 17);

      // Speed curve below
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx, aY + 6);
      ctx.lineTo(tx + tw * 0.25, aY + 6);
      ctx.bezierCurveTo(tx + tw * 0.32, aY + 6, tx + tw * 0.32, aY + 34, tx + tw * 0.4, aY + 34);
      ctx.lineTo(tx + tw * 0.6, aY + 34);
      ctx.bezierCurveTo(tx + tw * 0.68, aY + 34, tx + tw * 0.68, aY + 6, tx + tw * 0.75, aY + 6);
      ctx.lineTo(tx + tw, aY + 6);
      ctx.stroke();
    } else {
      // Match / Smash / Jump / Freeze cuts
      const segs = techniqueId === "tech.live_jump_cut_rhythm" ? 5 : 2;
      for (let i = 0; i < segs; i++) {
        const sw = tw / segs - 3;
        ctx.fillStyle = i % 2 === 0 ? "rgba(56,189,248,0.4)" : "rgba(244,63,94,0.48)";
        ctx.fillRect(tx + i * (sw + 3), vY, sw, 26);
        ctx.fillStyle = "rgba(52,211,153,0.35)";
        ctx.fillRect(tx + i * (sw + 3), aY, sw, 22);
      }
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 8.5px ui-monospace, monospace";
      ctx.fillText(
        techniqueId === "tech.live_freeze_frame_callout"
          ? "LIVE MOTION  →  [ FREEZE HOLD + CALLOUT ]"
          : "CUT BOUNDARY SYNC (映像・音声タイミング)",
        tx + 8,
        vY + 17
      );
    }

    // Playhead
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX, 46);
    ctx.lineTo(headX, H - 18);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(headX, 46, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Live-action camera blocking Top-Down Floor Plan
  const cx = W * 0.5;
  const sy = H * 0.46;
  const e = easeInOut(p);
  drawBlueprintGrid(ctx, W, H, "TOP VIEW · 実写撮影ブロッキング図", `FOV ${lab.fovDeg}°`);

  let camX = cx;
  let camY = H * 0.84;
  let aimX = cx;
  let aimY = sy;

  if (techniqueId === "tech.live_gimbal_orbit_follow") {
    const subX = cx + (e - 0.5) * 90;
    const a = Math.PI * 0.85 - e * Math.PI * 0.7;
    camX = subX + Math.cos(a) * 86;
    camY = sy + Math.sin(a) * 76;
    aimX = subX;
    ctx.strokeStyle = "rgba(52,211,153,0.55)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - 50, sy);
    ctx.lineTo(cx + 50, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    drawSubjectTop(ctx, subX, sy, "TALENT (歩行)", 0);
  } else if (techniqueId === "tech.live_foreground_wipe_reveal") {
    const obsX = cx - 95 + e * 190;
    const obsY = H * 0.67;
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(obsX - 18, obsY - 8, 36, 16);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 8px ui-monospace, monospace";
    ctx.fillText("遮蔽物 (柱/壁)", obsX - 28, obsY - 12);
    camX = cx + (e - 0.5) * 80;
    drawSubjectTop(ctx, cx, sy, "SUBJECT");
  } else if (techniqueId === "tech.live_whip_incamera_transition") {
    const pan = -Math.PI * 0.35 + e * Math.PI * 0.7;
    aimX = camX + Math.sin(pan) * 140;
    aimY = camY - Math.cos(pan) * 140;
    drawSubjectTop(ctx, cx - 80, sy, "SHOT A");
    drawSubjectTop(ctx, cx + 80, sy, "SHOT B");
  } else if (techniqueId === "tech.live_shallow_dof_isolation") {
    // Narrow shallow DOF slice right around subject
    ctx.fillStyle = "rgba(52,211,153,0.22)";
    ctx.fillRect(cx - 110, sy - 10, 220, 20);
    ctx.strokeStyle = "#34d399";
    ctx.strokeRect(cx - 110, sy - 10, 220, 20);
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "bold 8px ui-monospace, monospace";
    ctx.fillText("浅い被写界深度 (F1.4 ピント帯)", cx + 22, sy - 15);
    // Foreground bokeh element
    ctx.fillStyle = "rgba(251,191,36,0.45)";
    ctx.beginPath();
    ctx.arc(cx - 56, H * 0.66, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.fillText("前ボケ", cx - 72, H * 0.66 + 22);
    drawSubjectTop(ctx, cx, sy, "HERO");
  } else {
    // handheld_energy / low_angle_hero
    const jitterX = techniqueId === "tech.live_handheld_energy" ? Math.sin(p * Math.PI * 10) * 9 : 0;
    const jitterY = techniqueId === "tech.live_handheld_energy" ? Math.cos(p * Math.PI * 8) * 6 : -18 * e;
    camX = cx + jitterX;
    camY = H * 0.84 + jitterY;
    drawSubjectTop(ctx, cx, sy, "HERO");
    if (techniqueId === "tech.live_low_angle_hero") {
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 8.5px ui-monospace, monospace";
      ctx.fillText("LOW ANGLE +25° 煽り (広角 20-24mm)", 14, H - 12);
    }
  }

  drawCameraTop(ctx, camX, camY, aimX, aimY, lab.fovDeg, 135, `CAM ${lab.fovDeg}°`);
}

export default function OverheadSchematicCanvas({
  techniqueId,
  domain,
  frame,
  labParams = { intensity: 100, kelvin: 5600, roughness: 30, fovDeg: 40 },
}: OverheadSchematicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 400;
    const H = 225;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);

    const p = ((frame % PREVIEW_TOTAL_FRAMES) + PREVIEW_TOTAL_FRAMES) % PREVIEW_TOTAL_FRAMES / PREVIEW_TOTAL_FRAMES;

    if (domain === "light_look") {
      renderLightOverhead(ctx, W, H, techniqueId, p, labParams);
    } else if (domain === "3d_camera") {
      render3DCameraOverhead(ctx, W, H, techniqueId, p, labParams);
    } else {
      renderLiveActionOverhead(ctx, W, H, techniqueId, p, labParams);
    }
    ctx.restore();
  }, [techniqueId, domain, frame, labParams]);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full aspect-video rounded-xl border border-sky-400/25 bg-[#080c14]"
    />
  );
}
