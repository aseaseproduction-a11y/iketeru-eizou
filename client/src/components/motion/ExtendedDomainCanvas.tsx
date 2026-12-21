import React, { useEffect, useRef } from "react";
import type { MotionDomainId, MotionLabParams } from "@/lib/motionDictionary";

const W = 320;
const H = 180;
const TOTAL_F = 60;
const FPS = 30;

const passages: Record<string, [string, string]> = {
  "tech.live_whip_incamera_transition": ["arc","前景の柱で切り替える"],
  "tech.live_gimbal_orbit_follow": ["orbit","静物を中心に回り込む"],
  "tech.live_action_match_cut": ["match","白印の流れで回転を追う"],
};
const atlases = new Map<string, HTMLImageElement>();
function viewSheet(key: string) {
  let im = atlases.get(key);
  if(!im) {
    im = new Image();
    im.src = (location.protocol === "file:" ? "./" : "/") + "passage/" + key + ".webp";
    atlases.set(key,im);
  }
  return im;
}
function guidance(g:CanvasRenderingContext2D, scene:string,t:number, bits:number,label:string) {
  g.save();
  g.lineWidth=1.2;
  g.strokeStyle="#fff2b7";
  g.shadowColor="#000a";g.shadowBlur=3;
  if(bits&4) {
    g.beginPath();g.strokeStyle="#fffc";g.lineWidth=.6;
    for(let i=1;i<3;i++){g.moveTo(i*320/3,0);g.lineTo(i*320/3,180);g.moveTo(0,i*60);g.lineTo(320,i*60)}
    g.stroke();
  }
  if(bits&2) {
    g.strokeStyle="#fff5ac";g.fillStyle="#fff5ac";g.lineWidth=1.8;
    const arrow=(x:number,y:number,a:number)=>{
      g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,0);g.lineTo(-8,-4);g.lineTo(-8,4);g.closePath();g.fill();g.restore();
    };
    g.beginPath();
    if(scene==="match") {
      const x=160+Math.max(-58,Math.min(58,(t-30)*2.35));
      g.arc(x,96,60,-2.5,-.52);g.stroke();arrow(x+60*Math.cos(-.52),96+60*Math.sin(-.52),Math.PI*.5-.52);
    }else if(scene==="orbit"){
      g.ellipse(160,128,97,27,0,.22,2.93);g.stroke();arrow(65,134,-2.35);
    }else{
      g.moveTo(275,96);g.lineTo(46,96);g.stroke();arrow(46,96,Math.PI)
    }
  }
  if(bits&1){
    g.fillStyle="#08121bd9";g.fillRect(6,6,236,22);
    g.fillStyle="white";g.font="bold 11px Meiryo, sans-serif";g.textAlign="left";g.fillText(label,12,21);
    g.textAlign="right";g.fillText("F"+String(t).padStart(2,"0"),235,21)
  }
  g.restore();
}


interface ExtendedDomainCanvasProps {
  displayBits?: number;
  legacy?: boolean;
  techniqueId: string;
  domain: MotionDomainId;
  playing: boolean;
  playbackRate?: number;
  manualFrame?: number | null;
  onFrameChange?: (frame: number) => void;
  labParams: MotionLabParams;
  /** 3D domain only: show Takayu-style backstage orbit view with camera frustum & red path */
  backstageView?: boolean;
  /** Interactive drag yaw/pitch offset for 3D backstage view */
  backstageYaw?: number;
  backstagePitch?: number;
  showFrameHud?: boolean;
  className?: string;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

/** Convert color temperature (Kelvin 2500..9500) to RGB [0..255] via Tanner approximation */
function kelvinToRgb(kelvin: number): [number, number, number] {
  const temp = Math.max(1500, Math.min(12000, kelvin)) / 100;
  let r: number, g: number, b: number;
  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }
  return [
    Math.max(0, Math.min(255, Math.round(r))),
    Math.max(0, Math.min(255, Math.round(g))),
    Math.max(0, Math.min(255, Math.round(b))),
  ];
}

type Vec3 = [number, number, number];

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm3(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

function projectPoint(
  pt: Vec3,
  camPos: Vec3,
  lookAt: Vec3,
  fovDeg: number,
  rollRad = 0
): { x: number; y: number; z: number } | null {
  const fwd = norm3(sub3(lookAt, camPos));
  const worldUp: Vec3 = [0, 1, 0];
  let right = norm3(cross3(fwd, worldUp));
  let up = cross3(right, fwd);
  if (Math.abs(rollRad) > 0.0001) {
    const c = Math.cos(rollRad);
    const s = Math.sin(rollRad);
    const nr: Vec3 = [right[0] * c + up[0] * s, right[1] * c + up[1] * s, right[2] * c + up[2] * s];
    const nu: Vec3 = [up[0] * c - right[0] * s, up[1] * c - right[1] * s, up[2] * c - right[2] * s];
    right = nr;
    up = nu;
  }
  const rel = sub3(pt, camPos);
  const cx = dot3(rel, right);
  const cy = dot3(rel, up);
  const cz = dot3(rel, fwd);
  if (cz <= 0.15) return null;
  const f = (H / 2) / Math.tan((fovDeg * Math.PI) / 360);
  return {
    x: W / 2 + (cx / cz) * f,
    y: H / 2 - (cy / cz) * f,
    z: cz,
  };
}

function getCameraStateFor3D(
  id: string,
  p: number,
  intensityScale: number,
  baseFov: number
): { cam: Vec3; target: Vec3; fov: number; roll: number } {
  const s = intensityScale;
  switch (id) {
    case "tech.cam_dolly_push":
      return { cam: [0, 0.7, 6.4 - easeOutExpo(p) * 3.1 * s], target: [0, 0.4, 0], fov: baseFov, roll: 0 };
    case "tech.cam_orbit_arc": {
      const ang = -0.8 + easeInOutSine(p) * 1.9 * s;
      return { cam: [Math.sin(ang) * 5.2, 1.3, Math.cos(ang) * 5.2], target: [0, 0.3, 0], fov: baseFov, roll: 0 };
    }
    case "tech.cam_dolly_zoom": {
      const t = easeInOutSine(p);
      const dist = 3.2 + t * 4.4 * s;
      const fov = Math.max(18, Math.min(82, (baseFov * 4.6) / dist));
      return { cam: [0, 0.6, dist], target: [0, 0.4, 0], fov, roll: 0 };
    }
    case "tech.cam_crane_pedestal": {
      const t = easeOutExpo(p);
      return { cam: [0.6, 0.4 + t * 3.6 * s, 5.4 - t * 1.1], target: [0, 0.3, 0], fov: baseFov, roll: 0 };
    }
    case "tech.cam_whip_z_pass": {
      const t = Math.pow(clamp01(p), 2.2);
      return { cam: [0, 0.5, 6.2 - t * 8.0 * s], target: [0, 0.4, -3.5], fov: baseFov + t * 24, roll: 0 };
    }
    case "tech.cam_dutch_bank": {
      const t = easeOutExpo(p);
      return {
        cam: [1.8 * (1 - t), 0.7, 6.0 - t * 2.4 * s],
        target: [0, 0.4, 0],
        fov: baseFov,
        roll: (1 - t) * 0.42 * s,
      };
    }
    case "tech.cam_rack_focus_dof":
      return { cam: [0.9, 0.65, 5.2], target: [0, 0.35, -0.4], fov: baseFov, roll: 0 };
    case "tech.space_isometric_stack":
      return { cam: [4.2, 3.6, 4.2], target: [0, 0.5, 0], fov: 28, roll: 0 };
    default:
      return { cam: [0.4, 1.0, 5.2], target: [0, 0.35, 0], fov: baseFov, roll: 0 };
  }
}

function draw3DLine(
  ctx: CanvasRenderingContext2D,
  a: Vec3,
  b: Vec3,
  cam: Vec3,
  target: Vec3,
  fov: number,
  roll: number,
  color: string,
  width = 1
) {
  const pa = projectPoint(a, cam, target, fov, roll);
  const pb = projectPoint(b, cam, target, fov, roll);
  if (!pa || !pb) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.lineTo(pb.x, pb.y);
  ctx.stroke();
}

function draw3DQuad(
  ctx: CanvasRenderingContext2D,
  verts: [Vec3, Vec3, Vec3, Vec3],
  cam: Vec3,
  target: Vec3,
  fov: number,
  roll: number,
  fill: string,
  stroke: string
) {
  const pts = verts.map((v) => projectPoint(v, cam, target, fov, roll));
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p!.x, p!.y) : ctx.lineTo(p!.x, p!.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function render3DTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  lab: MotionLabParams,
  backstage: boolean,
  yawOff: number,
  pitchOff: number
) {
  // Deep studio stage gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#090d16");
  bg.addColorStop(1, "#111827");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const p = (frame % TOTAL_F) / TOTAL_F;
  const intScale = lab.intensity / 100;
  const liveCam = getCameraStateFor3D(id, p, intScale, lab.fovDeg || 40);

  // If backstage view is active, observe the whole stage from an elevated third-person camera
  const viewYaw = 0.68 + yawOff;
  const viewPitch = Math.max(0.15, Math.min(1.2, 0.45 + pitchOff));
  const viewDist = 11.5;
  const cam: Vec3 = backstage
    ? [
        Math.sin(viewYaw) * Math.cos(viewPitch) * viewDist,
        Math.sin(viewPitch) * viewDist + 1.0,
        Math.cos(viewYaw) * Math.cos(viewPitch) * viewDist,
      ]
    : liveCam.cam;
  const target: Vec3 = backstage ? [0, 0.5, 0.8] : liveCam.target;
  const fov = backstage ? 42 : liveCam.fov;
  const roll = backstage ? 0 : liveCam.roll;

  // Floor 3D grid
  for (let g = -4; g <= 4; g++) {
    draw3DLine(ctx, [g, -0.6, -4], [g, -0.6, 4], cam, target, fov, roll, "rgba(255,255,255,0.08)", 1);
    draw3DLine(ctx, [-4, -0.6, g], [4, -0.6, g], cam, target, fov, roll, "rgba(255,255,255,0.08)", 1);
  }

  // Scene objects tailored per technique
  if (id === "tech.space_3d_card_flip") {
    const ang = easeOutExpo(clamp01((p - 0.1) / 0.55)) * Math.PI;
    const hw = 1.25;
    const hh = 0.8;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const v: [Vec3, Vec3, Vec3, Vec3] = [
      [-hw * c, hh + 0.4, -hw * s],
      [hw * c, hh + 0.4, hw * s],
      [hw * c, -hh + 0.4, hw * s],
      [-hw * c, -hh + 0.4, -hw * s],
    ];
    const front = Math.cos(ang) >= 0;
    draw3DQuad(
      ctx,
      v,
      cam,
      target,
      fov,
      roll,
      front ? "rgba(244,246,250,0.92)" : "rgba(229,57,53,0.92)",
      front ? "#f59e0b" : "#ffffff"
    );
  } else if (id === "tech.space_isometric_stack") {
    for (let i = 0; i < 4; i++) {
      const local = easeOutExpo(clamp01((p - i * 0.08) / 0.35));
      const y = -0.3 + i * 0.52 * local * intScale;
      const hw = 1.25;
      draw3DQuad(
        ctx,
        [
          [-hw, y, -hw],
          [hw, y, -hw],
          [hw, y, hw],
          [-hw, y, hw],
        ],
        cam,
        target,
        fov,
        roll,
        i === 3 ? "rgba(229,57,53,0.85)" : `rgba(56,189,248,${0.18 + i * 0.14})`,
        "rgba(255,255,255,0.55)"
      );
    }
  } else if (id === "tech.space_3d_depth_carousel") {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + p * Math.PI * 2;
      const cx = Math.sin(ang) * 2.1;
      const cz = Math.cos(ang) * 2.1;
      const hw = 0.52;
      const hh = 0.62;
      draw3DQuad(
        ctx,
        [
          [cx - hw, hh + 0.35, cz],
          [cx + hw, hh + 0.35, cz],
          [cx + hw, -hh + 0.35, cz],
          [cx - hw, -hh + 0.35, cz],
        ],
        cam,
        target,
        fov,
        roll,
        i === 0 ? "rgba(229,57,53,0.9)" : "rgba(244,246,250,0.28)",
        "rgba(255,255,255,0.7)"
      );
    }
  } else if (id === "tech.space_ribbon_fold") {
    const fold = easeOutExpo(clamp01((p - 0.08) / 0.55));
    for (let i = 0; i < 4; i++) {
      const x0 = -2.0 + i * 1.0 * fold;
      const x1 = x0 + 0.96 * fold;
      const z0 = (i % 2 === 0 ? 0.35 : -0.35) * (1 - fold * 0.7);
      const z1 = (i % 2 === 0 ? -0.35 : 0.35) * (1 - fold * 0.7);
      draw3DQuad(
        ctx,
        [
          [x0, 1.1, z0],
          [x1, 1.1, z1],
          [x1, -0.3, z1],
          [x0, -0.3, z0],
        ],
        cam,
        target,
        fov,
        roll,
        i % 2 === 0 ? "rgba(244,246,250,0.85)" : "rgba(229,57,53,0.8)",
        "rgba(255,255,255,0.5)"
      );
    }
  } else {
    // Standard 3D Hero Monolith + Foreground & Background depth pillars
    const bgPillars: Vec3[] = [
      [-2.2, 0.5, -2.2],
      [2.2, 0.5, -2.2],
      [-1.7, 0.2, 1.8],
      [1.7, 0.2, 1.8],
    ];
    bgPillars.forEach(([px, py, pz], idx) => {
      const blurNear = id === "tech.cam_rack_focus_dof" && idx >= 2 && p > 0.45;
      const blurFar = id === "tech.cam_rack_focus_dof" && idx < 2 && p <= 0.45;
      const alpha = blurNear || blurFar ? 0.16 : 0.48;
      draw3DQuad(
        ctx,
        [
          [px - 0.3, py + 0.8, pz],
          [px + 0.3, py + 0.8, pz],
          [px + 0.3, -0.6, pz],
          [px - 0.3, -0.6, pz],
        ],
        cam,
        target,
        fov,
        roll,
        `rgba(56,189,248,${alpha})`,
        `rgba(125,211,252,${alpha + 0.2})`
      );
    });

    // Pass-through gate frame for Z-pass
    if (id === "tech.cam_whip_z_pass") {
      draw3DLine(ctx, [-1.2, 1.5, 1.5], [1.2, 1.5, 1.5], cam, target, fov, roll, "#f59e0b", 3);
      draw3DLine(ctx, [1.2, 1.5, 1.5], [1.2, -0.5, 1.5], cam, target, fov, roll, "#f59e0b", 3);
      draw3DLine(ctx, [1.2, -0.5, 1.5], [-1.2, -0.5, 1.5], cam, target, fov, roll, "#f59e0b", 3);
      draw3DLine(ctx, [-1.2, -0.5, 1.5], [-1.2, 1.5, 1.5], cam, target, fov, roll, "#f59e0b", 3);
    }

    // Center Hero Cube (or 3D Extrude Typo block)
    const rotY = id === "tech.space_3d_extrude_typo" ? (1 - easeOutExpo(p)) * 1.15 : 0.35;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const r = 0.72;
    const rotPt = (x: number, y: number, z: number): Vec3 => [x * c - z * s, y + 0.35, x * s + z * c];
    draw3DQuad(
      ctx,
      [rotPt(-r, r, r), rotPt(r, r, r), rotPt(r, -r, r), rotPt(-r, -r, r)],
      cam,
      target,
      fov,
      roll,
      "rgba(244,246,250,0.92)",
      "#ffffff"
    );
    draw3DQuad(
      ctx,
      [rotPt(r, r, r), rotPt(r, r, -r), rotPt(r, -r, -r), rotPt(r, -r, r)],
      cam,
      target,
      fov,
      roll,
      "rgba(229,57,53,0.85)",
      "#fca5a5"
    );
    draw3DQuad(
      ctx,
      [rotPt(-r, r, -r), rotPt(r, r, -r), rotPt(r, r, r), rotPt(-r, r, r)],
      cam,
      target,
      fov,
      roll,
      "rgba(245,158,11,0.8)",
      "#fde68a"
    );
  }

  // Backstage View overlay: Draw camera path curve + animated red camera frustum!
  if (backstage) {
    // Camera trajectory line (24 samples)
    for (let i = 0; i < 24; i++) {
      const c0 = getCameraStateFor3D(id, i / 24, intScale, lab.fovDeg || 40).cam;
      const c1 = getCameraStateFor3D(id, (i + 1) / 24, intScale, lab.fovDeg || 40).cam;
      draw3DLine(ctx, c0, c1, cam, target, fov, roll, "rgba(239,68,68,0.85)", 2);
    }
    // Live camera frustum pyramid
    const lc = liveCam.cam;
    const lt = liveCam.target;
    const fwd = norm3(sub3(lt, lc));
    const right = norm3(cross3(fwd, [0, 1, 0]));
    const up = cross3(right, fwd);
    const fl = 1.25;
    const fw = 0.65;
    const fh = 0.38;
    const centerF: Vec3 = [lc[0] + fwd[0] * fl, lc[1] + fwd[1] * fl, lc[2] + fwd[2] * fl];
    const corners: Vec3[] = [
      [centerF[0] - right[0] * fw + up[0] * fh, centerF[1] - right[1] * fw + up[1] * fh, centerF[2] - right[2] * fw + up[2] * fh],
      [centerF[0] + right[0] * fw + up[0] * fh, centerF[1] + right[1] * fw + up[1] * fh, centerF[2] + right[2] * fw + up[2] * fh],
      [centerF[0] + right[0] * fw - up[0] * fh, centerF[1] + right[1] * fw - up[1] * fh, centerF[2] + right[2] * fw - up[2] * fh],
      [centerF[0] - right[0] * fw - up[0] * fh, centerF[1] - right[1] * fw - up[1] * fh, centerF[2] - right[2] * fw - up[2] * fh],
    ];
    corners.forEach((cn, idx) => {
      draw3DLine(ctx, lc, cn, cam, target, fov, roll, "#f59e0b", 1.5);
      draw3DLine(ctx, cn, corners[(idx + 1) % 4], cam, target, fov, roll, "#f59e0b", 1.5);
    });
    const cp = projectPoint(lc, cam, target, fov, roll);
    if (cp) {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(245,158,11,0.9)";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText("BACKSTAGE CAM ORBIT (DRAG)", 10, 16);
  }
}

function renderLightTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  lab: MotionLabParams
) {
  const p = (frame % TOTAL_F) / TOTAL_F;
  const [kr, kg, kb] = kelvinToRgb(lab.kelvin);
  const inten = lab.intensity / 100;
  const rough = clamp01(lab.roughness / 100);

  // Dark optical studio backdrop
  ctx.fillStyle = "#080b12";
  ctx.fillRect(0, 0, W, H);

  // Ambient backdrop lighting
  const cx = W / 2;
  const cy = H / 2 + 4;
  const r = 46;
  const sweep = Math.sin(p * Math.PI * 2);

  if (id === "tech.light_volumetric_godrays") {
    // Diagonal volumetric shafts
    for (let i = 0; i < 5; i++) {
      const ox = 36 + i * 54 + sweep * 14;
      const grad = ctx.createLinearGradient(ox, 0, ox + 90, H);
      grad.addColorStop(0, `rgba(${kr},${kg},${kb},${0.34 * inten})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox, 0);
      ctx.lineTo(ox + 32, 0);
      ctx.lineTo(ox + 125, H);
      ctx.lineTo(ox + 78, H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === "tech.light_golden_backlight") {
    const sunGrad = ctx.createRadialGradient(cx + sweep * 28, cy - 22, 6, cx, cy, 170);
    sunGrad.addColorStop(0, `rgba(255,235,190,${0.95 * inten})`);
    sunGrad.addColorStop(0.35, `rgba(${kr},${kg},${kb},${0.55 * inten})`);
    sunGrad.addColorStop(1, "rgba(8,11,18,0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (id === "tech.light_soft_caustic_pool") {
    const g1 = ctx.createRadialGradient(90 + sweep * 24, 65, 8, 90, 65, 110);
    g1.addColorStop(0, `rgba(${kr},${kg},${kb},${0.55 * inten})`);
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createRadialGradient(230 - sweep * 20, 120, 6, 230, 120, 95);
    g2.addColorStop(0, `rgba(56,189,248,${0.42 * inten})`);
    g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }

  // Floor reflection plane
  const floorG = ctx.createLinearGradient(0, cy + r - 4, 0, H);
  floorG.addColorStop(0, `rgba(${kr},${kg},${kb},${0.16 * inten})`);
  floorG.addColorStop(1, "rgba(8,11,18,0)");
  ctx.fillStyle = floorG;
  ctx.fillRect(0, cy + r - 4, W, H - (cy + r - 4));

  // Core physically shaded sphere
  const lx = cx - 22 + sweep * 22;
  const ly = cy - 20;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  if (id === "tech.light_duotone_cross") {
    const gLeft = ctx.createRadialGradient(cx - 32, cy - 10, 4, cx - 10, cy, r * 1.4);
    gLeft.addColorStop(0, `rgba(255,145,55,${0.95 * inten})`);
    gLeft.addColorStop(0.6, "rgba(32,28,40,0.95)");
    gLeft.addColorStop(1, "#0d1322");
    ctx.fillStyle = gLeft;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const gRight = ctx.createRadialGradient(cx + 34, cy - 8, 4, cx + 18, cy, r * 1.2);
    gRight.addColorStop(0, `rgba(45,212,255,${0.85 * inten})`);
    gRight.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gRight;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else if (id === "tech.light_iridescent_holo") {
    const hueShift = Math.round(p * 360);
    const holo = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    holo.addColorStop(0, `hsl(${(hueShift + 190) % 360}, 92%, 62%)`);
    holo.addColorStop(0.5, `hsl(${(hueShift + 305) % 360}, 88%, 58%)`);
    holo.addColorStop(1, `hsl(${(hueShift + 45) % 360}, 95%, 64%)`);
    ctx.fillStyle = holo;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else if (id === "tech.light_glass_caustics") {
    const glass = ctx.createRadialGradient(lx, ly, 4, cx, cy, r);
    glass.addColorStop(0, "rgba(255,255,255,0.85)");
    glass.addColorStop(0.45, "rgba(180,225,255,0.22)");
    glass.addColorStop(0.85, "rgba(56,189,248,0.45)");
    glass.addColorStop(1, "rgba(244,114,182,0.55)");
    ctx.fillStyle = glass;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else {
    const sph = ctx.createRadialGradient(lx, ly, 3 + rough * 18, cx, cy, r * 1.15);
    sph.addColorStop(0, `rgba(${Math.min(255, kr + 35)},${Math.min(255, kg + 35)},${Math.min(255, kb + 35)},${Math.min(1, inten)})`);
    sph.addColorStop(0.55, `rgba(${Math.round(kr * 0.42)},${Math.round(kg * 0.42)},${Math.round(kb * 0.48)},0.95)`);
    sph.addColorStop(1, "#0a0e18");
    ctx.fillStyle = sph;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Specular highlight inversely proportional to roughness
  const specR = 6 + rough * 26;
  const specAlpha = (1 - rough * 0.78) * Math.min(1, inten);
  const spec = ctx.createRadialGradient(lx, ly, 1, lx, ly, specR);
  spec.addColorStop(0, `rgba(255,255,255,${specAlpha})`);
  spec.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spec;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Noir Venetian blind hard shadow overlay
  if (id === "tech.light_noir_hard_shadow") {
    ctx.fillStyle = "rgba(4,6,10,0.72)";
    for (let y = cy - r; y < cy + r; y += 14) {
      ctx.fillRect(cx - r, y + sweep * 5, r * 2, 7);
    }
  }
  ctx.restore();

  // Rim light halo
  if (id === "tech.light_cinematic_rim" || id === "tech.light_three_point_studio") {
    ctx.save();
    ctx.strokeStyle = `rgba(${kr},${kg},${kb},${0.92 * Math.min(1, inten)})`;
    ctx.lineWidth = id === "tech.light_cinematic_rim" ? 3.2 : 1.8;
    ctx.shadowColor = `rgb(${kr},${kg},${kb})`;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.82, -Math.PI * 0.08);
    ctx.stroke();
    ctx.restore();
  }

  // Neon dual bloom bars
  if (id === "tech.light_neon_cyber_bloom") {
    ctx.save();
    ctx.shadowBlur = 22 * inten;
    ctx.shadowColor = "#38bdf8";
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 34);
    ctx.lineTo(46, 146);
    ctx.stroke();
    ctx.shadowColor = "#f43f5e";
    ctx.strokeStyle = "#fda4af";
    ctx.beginPath();
    ctx.moveTo(W - 46, 34);
    ctx.lineTo(W - 46, 146);
    ctx.stroke();
    ctx.restore();
  }

  // Anamorphic horizontal streak
  if (id === "tech.light_anamorphic_flare") {
    const sy = cy - 10;
    const sg = ctx.createLinearGradient(12, sy, W - 12, sy);
    sg.addColorStop(0, "rgba(56,189,248,0)");
    sg.addColorStop(0.5, `rgba(186,230,253,${0.95 * Math.min(1, inten)})`);
    sg.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(12, sy - 2, W - 24, 4);
    ctx.fillStyle = `rgba(56,189,248,${0.32 * inten})`;
    ctx.fillRect(28, sy - 8, W - 56, 16);
  }

  // Film halation red edge glow
  if (id === "tech.light_film_halation") {
    ctx.save();
    ctx.strokeStyle = `rgba(239,68,68,${0.62 * inten})`;
    ctx.lineWidth = 6;
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, -Math.PI * 0.9, Math.PI * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  // Glass caustics rainbow floor spot
  if (id === "tech.light_glass_caustics") {
    const cg = ctx.createLinearGradient(cx + 12, cy + r + 2, cx + 82, cy + r + 14);
    cg.addColorStop(0, "rgba(56,189,248,0.65)");
    cg.addColorStop(0.5, "rgba(250,204,21,0.65)");
    cg.addColorStop(1, "rgba(244,63,94,0.65)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx + 48 + sweep * 10, cy + r + 8, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Physical telemetry mini badge
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(8, H - 20, 128, 14);
  ctx.fillStyle = "rgba(244,246,250,0.82)";
  ctx.font = "600 9px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(`${lab.kelvin}K · ${lab.intensity}% · R:${lab.roughness}%`, 12, H - 10);
}

/** Mini SVG bezier speed curve shown on technique cards */
export function SpeedCurveMini({
  curve,
}: {
  curve: [number, number, number, number];
}) {
  const [x1, y1, x2, y2] = curve;
  // Map [0..1] into SVG box (4..44, 20..4)
  const sx = (x: number) => 4 + x * 40;
  const sy = (y: number) => 20 - Math.max(-0.25, Math.min(1.4, y)) * 13;
  const d = `M ${sx(0)} ${sy(0)} C ${sx(x1)} ${sy(y1)}, ${sx(x2)} ${sy(y2)}, ${sx(1)} ${sy(1)}`;
  return (
    <svg
      width="48"
      height="24"
      viewBox="0 0 48 24"
      className="rounded bg-black/65 border border-white/15 flex-shrink-0"
      aria-label="イージング速度カーブ"
    >
      <line x1="4" y1="20" x2="44" y2="20" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1="4" y1="7" x2="44" y2="7" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="2 2" />
      <path d={d} fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={sx(0)} cy={sy(0)} r="1.6" fill="#fff" />
      <circle cx={sx(1)} cy={sy(1)} r="1.6" fill="#ef4444" />
    </svg>
  );
}

function renderColorGradingTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  lab: MotionLabParams
) {
  const p = (frame % TOTAL_F) / TOTAL_F;
  // Smooth Before / After split wipe sweeping horizontally
  const splitX = Math.round(W * (0.18 + 0.64 * (0.5 - 0.5 * Math.cos(p * Math.PI * 2))));
  const inten = lab.intensity / 100;

  const drawScene = (graded: boolean) => {
    // Stylized live-action studio portrait / skyline scene
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (!graded) {
      // Flat Log / neutral Rec.709 base
      sky.addColorStop(0, "#374151");
      sky.addColorStop(1, "#1f2937");
    } else if (id === "tech.color_teal_orange_cinema") {
      sky.addColorStop(0, "#0b2e3a");
      sky.addColorStop(1, "#071a24");
    } else if (id === "tech.color_kodak2383_film_print") {
      sky.addColorStop(0, "#1d2c2b");
      sky.addColorStop(1, "#111619");
    } else if (id === "tech.color_bleach_bypass_gritty") {
      sky.addColorStop(0, "#1c2024");
      sky.addColorStop(1, "#090b0d");
    } else if (id === "tech.color_pastel_highkey_clean") {
      sky.addColorStop(0, "#dbeafe");
      sky.addColorStop(1, "#ede9fe");
    } else if (id === "tech.color_skin_isolation_qualifier") {
      sky.addColorStop(0, "#0f2933");
      sky.addColorStop(1, "#091821");
    } else {
      // Part color monochrome
      sky.addColorStop(0, "#18181b");
      sky.addColorStop(1, "#09090b");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Background city silhouettes
    ctx.fillStyle = !graded
      ? "#4b5563"
      : id === "tech.color_pastel_highkey_clean"
      ? "#bfdbfe"
      : id === "tech.color_teal_orange_cinema" || id === "tech.color_skin_isolation_qualifier"
      ? "#0e4756"
      : id === "tech.color_part_color_monochrome"
      ? "#27272a"
      : "#1f2933";
    ctx.fillRect(18, 92, 54, 88);
    ctx.fillRect(82, 70, 44, 110);
    ctx.fillRect(216, 78, 48, 102);
    ctx.fillRect(272, 98, 36, 82);

    // Subject silhouette + skin/highlight circle + red brand accent
    const skinColor = !graded
      ? "#c9a892"
      : id === "tech.color_teal_orange_cinema" || id === "tech.color_skin_isolation_qualifier"
      ? "#f3a86b"
      : id === "tech.color_kodak2383_film_print"
      ? "#e3aa7c"
      : id === "tech.color_bleach_bypass_gritty"
      ? "#a8a29e"
      : id === "tech.color_pastel_highkey_clean"
      ? "#fde4d2"
      : "#71717a";

    // Shoulders
    ctx.fillStyle = !graded
      ? "#6b7280"
      : id === "tech.color_pastel_highkey_clean"
      ? "#93c5fd"
      : id === "tech.color_part_color_monochrome"
      ? "#3f3f46"
      : "#1e293b";
    ctx.beginPath();
    ctx.ellipse(W / 2, H - 10, 56, 46, 0, Math.PI, 0);
    ctx.fill();

    // Head (skin tone reference)
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(W / 2, 86, 26, 0, Math.PI * 2);
    ctx.fill();

    // Accent crimson ribbon / scarf (highlights part color & film red)
    ctx.fillStyle = !graded
      ? "#9c6b6b"
      : id === "tech.color_bleach_bypass_gritty"
      ? "#7f4f4f"
      : id === "tech.color_pastel_highkey_clean"
      ? "#f9a8d4"
      : "#ef4444";
    ctx.fillRect(W / 2 - 22, 114, 44, 12);

    // Film highlight rolloff / warm sun glow
    if (graded && (id === "tech.color_kodak2383_film_print" || id === "tech.color_teal_orange_cinema")) {
      const wg = ctx.createRadialGradient(W / 2 + 40, 48, 4, W / 2 + 40, 48, 95);
      wg.addColorStop(0, `rgba(255,190,110,${0.48 * inten})`);
      wg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = wg;
      ctx.fillRect(0, 0, W, H);
    }
  };

  // Left: BEFORE (LOG / RAW), Right: AFTER (GRADED)
  drawScene(false);
  ctx.save();
  ctx.beginPath();
  ctx.rect(splitX, 0, W - splitX, H);
  ctx.clip();
  drawScene(true);
  ctx.restore();

  // Split wipe divider line + labels
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(splitX, 0);
  ctx.lineTo(splitX, H);
  ctx.stroke();

  ctx.fillStyle = "rgba(0,0,0,0.68)";
  ctx.fillRect(8, 8, 56, 15);
  ctx.fillRect(W - 68, 8, 60, 15);
  ctx.font = "700 9px 'JetBrains Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.textAlign = "left";
  ctx.fillText("BEFORE", 14, 18);
  ctx.fillStyle = "#f59e0b";
  ctx.textAlign = "right";
  ctx.fillText("GRADED", W - 12, 18);
}

function renderLiveEditTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  lab: MotionLabParams
) {
  const f = frame % TOTAL_F;
  const p = f / TOTAL_F;
  const inten = lab.intensity / 100;

  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(0, 0, W, H);

  // Camera viewfinder corners
  const drawViewfinder = (label: string) => {
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.4;
    const m = 12;
    const s = 12;
    ctx.beginPath();
    ctx.moveTo(m, m + s); ctx.lineTo(m, m); ctx.lineTo(m + s, m);
    ctx.moveTo(W - m - s, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + s);
    ctx.moveTo(m, H - m - s); ctx.lineTo(m, H - m); ctx.lineTo(m + s, H - m);
    ctx.moveTo(W - m - s, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - s);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(24, 24, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, 33, 27);
  };

  if (id === "tech.live_speed_ramp") {
    // Speed curve graph + racing subject that slows in middle hero zone
    const xPos = p < 0.25
      ? 30 + (p / 0.25) * 95
      : p < 0.75
      ? 125 + ((p - 0.25) / 0.5) * 55
      : 180 + ((p - 0.75) / 0.25) * 110;
    // Speed curve backdrop
    ctx.strokeStyle = "rgba(245,158,11,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 46);
    ctx.lineTo(84, 46);
    ctx.bezierCurveTo(106, 46, 108, 128, 130, 128);
    ctx.lineTo(190, 128);
    ctx.bezierCurveTo(212, 128, 214, 46, 236, 46);
    ctx.lineTo(296, 46);
    ctx.stroke();
    // Moving playhead + subject
    ctx.fillStyle = p >= 0.25 && p <= 0.75 ? "#38bdf8" : "#ef4444";
    ctx.beginPath();
    ctx.arc(xPos, 92, 14, 0, Math.PI * 2);
    ctx.fill();
    drawViewfinder(p >= 0.25 && p <= 0.75 ? "SLOW 25%" : "FAST 400%");
    return;
  }

  if (id === "tech.live_j_l_cut_audio_bridge") {
    // NLE timeline visualization: V1 cut at x=170, A1 starts early at x=115 (J-cut!)
    const playX = 32 + p * (W - 64);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(28, 52, 140, 32);
    ctx.fillStyle = "#334155";
    ctx.fillRect(172, 52, 120, 32);
    ctx.fillStyle = "rgba(56,189,248,0.35)";
    ctx.fillRect(28, 96, 84, 28);
    ctx.fillStyle = "rgba(245,158,11,0.55)";
    ctx.fillRect(114, 96, 178, 28);
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText("V1: SHOT A", 36, 71);
    ctx.fillText("V1: SHOT B", 180, 71);
    ctx.fillText("A1: AUDIO B 先行 (J-CUT)", 122, 113);
    // Playhead
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playX, 42);
    ctx.lineTo(playX, 138);
    ctx.stroke();
    drawViewfinder("NLE TIMELINE J/L CUT");
    return;
  }

  if (id === "tech.live_foreground_wipe_reveal") {
    const cutP = clamp01((p - 0.15) / 0.55);
    const pillarX = -60 + (W + 120) * easeOutExpo(cutP);
    // Scene A left, Scene B right behind dark moving foreground pillar
    ctx.fillStyle = "#172033";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, Math.max(0, pillarX + 26), H);
    ctx.clip();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Moving dark foreground pillar
    ctx.fillStyle = "#04060a";
    ctx.fillRect(pillarX - 24, 0, 56, H);
    drawViewfinder("FOREGROUND WIPE");
    return;
  }

  if (id === "tech.live_smash_cut_contrast") {
    const isAfter = f >= 30;
    ctx.fillStyle = isAfter ? "#f8fafc" : "#07090f";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = isAfter ? "#ef4444" : "rgba(255,255,255,0.45)";
    ctx.font = `800 ${isAfter ? 36 : 16}px 'Space Grotesk', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isAfter ? "BANG!!" : "silence...", W / 2, H / 2);
    drawViewfinder(isAfter ? "CUT B: LOUD/BRIGHT" : "CUT A: QUIET/DARK");
    return;
  }

  if (id === "tech.live_freeze_frame_callout") {
    const frozen = f >= 24 && f <= 48;
    const x = frozen ? 160 : 60 + p * 200;
    ctx.fillStyle = frozen ? "#1e1b2e" : "#111827";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = frozen ? "#f59e0b" : "#f4f6fa";
    ctx.beginPath();
    ctx.arc(x, H / 2, 24, 0, Math.PI * 2);
    ctx.fill();
    if (frozen) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 32, H / 2 - 32, 64, 64);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(x + 42, H / 2 - 22, 86, 22);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 10px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("HERO NAME", x + 50, H / 2 - 8);
    }
    drawViewfinder(frozen ? "FREEZE HOLD" : "LIVE MOTION");
    return;
  }

  // Generic live-action viewfinder motion (handheld, gimbal, match action, low angle, shallow dof, jump cut)
  const isJump = id === "tech.live_jump_cut_rhythm";
  const isHandheld = id === "tech.live_handheld_energy";
  const stepF = isJump ? Math.floor(f / 10) * 10 : f;
  const dx = isHandheld ? Math.sin(f * 0.7) * 6 * inten : (stepF / TOTAL_F - 0.5) * 90;
  const dy = isHandheld ? Math.cos(f * 1.1) * 5 * inten : 0;
  ctx.save();
  ctx.translate(W / 2 + dx, H / 2 + dy);
  if (id === "tech.live_shallow_dof_isolation") {
    ctx.fillStyle = "rgba(56,189,248,0.18)";
    ctx.beginPath(); ctx.arc(-90, -25, 32, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(95, 22, 38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#f4f6fa";
  ctx.beginPath();
  ctx.arc(0, 0, id === "tech.live_low_angle_hero" ? 36 : 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-10, -4, 20, 8);
  ctx.restore();
  drawViewfinder(id.replace("tech.live_", "").toUpperCase());
}

function renderAudioMixTechnique(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: number,
  lab: MotionLabParams
) {
  const f = frame % TOTAL_F;
  const p = f / TOTAL_F;
  const inten = lab.intensity / 100;

  ctx.fillStyle = "#090d14";
  ctx.fillRect(0, 0, W, H);
  // Subtle DAW grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let x = 32; x < W; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }

  const playX = 20 + p * (W - 40);

  if (id === "tech.audio_bgm_ducking_voice") {
    // Top lane: VO voice burst, Bottom lane: BGM ducking automation curve
    for (let i = 0; i < 42; i++) {
      const x = 20 + i * 6.8;
      const inVo = i >= 14 && i <= 28;
      const voH = inVo ? (10 + Math.abs(Math.sin(i * 1.3)) * 18) : 2;
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(x, 54 - voH / 2, 4, voH);
      const bgmH = inVo ? 9 : 26;
      ctx.fillStyle = inVo ? "rgba(245,158,11,0.45)" : "#f59e0b";
      ctx.fillRect(x, 120 - bgmH / 2, 4, bgmH);
    }
    // Red ducking automation envelope line
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 102); ctx.lineTo(106, 102); ctx.lineTo(120, 126);
    ctx.lineTo(208, 126); ctx.lineTo(224, 102); ctx.lineTo(300, 102);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText("VO (SPEECH)", 20, 26);
    ctx.fillText("BGM DUCKING (-8dB)", 20, 92);
  } else if (id === "tech.audio_lpf_underwater_muffle") {
    // Frequency spectrum bars + sweeping LPF cutoff curve
    const cutoff = 6 + easeOutExpo(clamp01((p - 0.15) / 0.55)) * 26;
    for (let i = 0; i < 32; i++) {
      const atten = i <= cutoff ? 1 : Math.exp(-(i - cutoff) * 0.45);
      const h = (18 + Math.abs(Math.sin(i * 0.8 + p * 8)) * 68) * atten * inten;
      ctx.fillStyle = i <= cutoff ? "#38bdf8" : "rgba(255,255,255,0.12)";
      ctx.fillRect(24 + i * 8.6, 146 - h, 6, h);
    }
    const cx = 24 + cutoff * 8.6;
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 52); ctx.lineTo(cx, 52); ctx.lineTo(cx + 18, 146);
    ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`LPF CUTOFF: ${Math.round(400 + (cutoff / 32) * 19600)} Hz`, 20, 24);
  } else if (id === "tech.audio_loudness_lufs_master") {
    // 3-Stem Meters (VO / BGM / SE) + -14 LUFS target line
    const stems = [
      { label: "VO", level: 0.74 + Math.sin(p * 12) * 0.08, col: "#38bdf8" },
      { label: "BGM", level: 0.52 + Math.cos(p * 8) * 0.06, col: "#f59e0b" },
      { label: "SE", level: 0.42 + Math.abs(Math.sin(p * 18)) * 0.34, col: "#ef4444" },
      { label: "MASTER", level: 0.78 + Math.sin(p * 10) * 0.04, col: "#22c55e" },
    ];
    stems.forEach((st, idx) => {
      const bx = 46 + idx * 62;
      const bh = st.level * 100;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(bx, 42, 34, 100);
      ctx.fillStyle = st.col;
      ctx.fillRect(bx, 142 - bh, 34, bh);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 9px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(st.label, bx + 17, 158);
    });
    // -14 LUFS dashed target line
    ctx.strokeStyle = "#22c55e";
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(24, 62); ctx.lineTo(W - 24, 62); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#86efac";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText("-14 LUFS / -1.0 dBTP TARGET", 24, 24);
    return;
  } else {
    // Riser->Silence->Drop / Whoosh->Impact / Sub Boom / Reverb Tail / Foley waveform
    for (let i = 0; i < 44; i++) {
      const t = i / 44;
      let amp = 0.2;
      if (id === "tech.audio_riser_silence_drop") {
        amp = t < 0.55 ? (t / 0.55) * 0.85 : t < 0.66 ? 0.03 : Math.exp(-(t - 0.66) * 5) * 1.15;
      } else if (id === "tech.audio_whoosh_impact_sync") {
        amp = t < 0.45 ? Math.pow(t / 0.45, 2) * 0.65 : Math.exp(-(t - 0.45) * 8) * 1.15;
      } else if (id === "tech.audio_sub_bass_hit_boom") {
        amp = t < 0.2 ? 0.05 : Math.exp(-(t - 0.2) * 3.8) * 1.2;
      } else if (id === "tech.audio_reverb_tail_bridge") {
        amp = t < 0.2 ? 0.9 : Math.exp(-(t - 0.2) * 2.2) * 0.78;
      } else {
        amp = 0.2 + Math.abs(Math.sin(i * 2.3)) * 0.45;
      }
      const h = Math.max(2, amp * 82 * inten);
      const x = 18 + i * 6.5;
      ctx.fillStyle = x <= playX ? "#ef4444" : "rgba(245,158,11,0.45)";
      ctx.fillRect(x, H / 2 - h / 2, 4.2, h);
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(id.replace("tech.audio_", "").toUpperCase(), 18, 22);
  }

  // Playhead line
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(playX, 16);
  ctx.lineTo(playX, H - 16);
  ctx.stroke();
}

export default function ExtendedDomainCanvas({
  techniqueId,
  domain,
  playing,
  playbackRate = 1,
  manualFrame = null,
  onFrameChange,
  labParams,
  backstageView = false,
  backstageYaw = 0,
  backstagePitch = 0,
  displayBits = 0,
  legacy = false,
  showFrameHud = false,
  className = "",
}: ExtendedDomainCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number>(manualFrame ?? (passages[techniqueId] ? 0 : 18));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pick = !legacy ? passages[techniqueId] : undefined;
    const atlas = pick && viewSheet(pick[0]);
    function repaint(){ draw(frameRef.current); }
    const draw = (f: number) => {
      if(pick && atlas) {
        if(!atlas.complete || !atlas.naturalWidth){ctx.clearRect(0,0,320,180);return;}
        const n = Math.floor(f)%60;
        ctx.drawImage(atlas,320*(n%10),180*Math.floor(n/10),320,180,0,0,320,180);
        guidance(ctx,pick[0],n,displayBits,pick[1]);
        return;
      }
      if (domain === "3d_camera") {
        render3DTechnique(ctx, techniqueId, f, labParams, backstageView, backstageYaw, backstagePitch);
      } else if (domain === "live_edit") {
        renderLiveEditTechnique(ctx, techniqueId, f, labParams);
      } else if (domain === "sound_mix") {
        renderAudioMixTechnique(ctx, techniqueId, f, labParams);
      } else if (techniqueId.startsWith("tech.color_")) {
        renderColorGradingTechnique(ctx, techniqueId, f, labParams);
      } else {
        renderLightTechnique(ctx, techniqueId, f, labParams);
      }
      if (showFrameHud) {
        ctx.fillStyle = "rgba(10,12,18,0.72)";
        ctx.fillRect(W - 64, H - 20, 58, 14);
        ctx.fillStyle = "rgba(244,246,250,0.8)";
        ctx.font = "600 9px 'JetBrains Mono', monospace";
        ctx.textAlign = "right";
        ctx.fillText(`f:${String(Math.floor(f)).padStart(2, "0")}/${TOTAL_F}`, W - 10, H - 10);
      }
    };

    if(atlas && !atlas.complete) atlas.addEventListener("load", repaint);
    const detach = () => { atlas?.removeEventListener("load",repaint); };
    if (manualFrame !== null) {
      const clamped = ((manualFrame % TOTAL_F) + TOTAL_F) % TOTAL_F;
      frameRef.current = clamped;
      draw(clamped);
      return detach;
    }

    if (!playing) {
      draw(frameRef.current);
      return detach;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTs) / 1000));
      lastTs = now;
      frameRef.current = (frameRef.current + dt * FPS * playbackRate) % TOTAL_F;
      const intF = Math.floor(frameRef.current);
      draw(intF);
      if (onFrameChange) onFrameChange(intF);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {detach();cancelAnimationFrame(rafId)};
  }, [
    techniqueId,
    domain,
    playing,
    playbackRate,
    manualFrame,
    onFrameChange,
    labParams,
    backstageView,
    backstageYaw,
    backstagePitch,
    showFrameHud,
    displayBits, legacy,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      className={`block w-full aspect-video rounded-lg bg-[#080b12] ${className}`}
    />
  );
}
