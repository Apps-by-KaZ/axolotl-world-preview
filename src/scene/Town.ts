import * as THREE from "three";
import type { WalkRect, ObstacleCollider } from "./WorldBuilder";

// ===== Outdoor Town (Městečko): plaza, road from the garden gate, Shop, Gift House, School =====
const M = (c: number, r = 0.5, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
function bx(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function sp(r: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
  return m;
}
function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 18): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
export function tagAll(o: THREE.Object3D, tag: string): void {
  o.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.userData.interact = tag; });
}

export function signTexture(lines: string[], bg = "#fde68a", border = "#f9a8d4", ink = "#9d174d"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 200;
  const x = c.getContext("2d")!;
  x.fillStyle = bg; x.beginPath(); x.roundRect(8, 8, 496, 184, 40); x.fill();
  x.lineWidth = 10; x.strokeStyle = border; x.stroke();
  x.textAlign = "center"; x.fillStyle = ink;
  x.font = "bold 80px 'Nunito', 'Trebuchet MS', sans-serif";
  x.fillText(lines[0], 256, lines[1] ? 102 : 126);
  if (lines[1]) { x.font = "bold 44px 'Nunito', 'Trebuchet MS', sans-serif"; x.fillStyle = "#7c3aed"; x.fillText(lines[1], 256, 166); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function signPlane(w: number, h: number, lines: string[], bg?: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(lines, bg), transparent: true }));
  m.userData.noContour = true;
  return m;
}

/** Cheerful wooden arrow signpost. dir = +1 arrow points to +X, -1 to -X. Board faces +Z. */
export function buildArrowSignpost(lines: string[], dir: 1 | -1, color = 0xf9a8d4): THREE.Group {
  const g = new THREE.Group();
  const wood = M(0xe8b98a, 0.6);
  g.add(cyl(0.07, 0.08, 1.75, wood, 0, 0.875, 0, 14));
  g.add(sp(0.1, M(0xfde047, 0.4), 0, 1.8, 0));
  // Arrow-shaped board (rectangle + triangle tip)
  const shape = new THREE.Shape();
  const L = 1.15, H = 0.46, T = 0.32;
  shape.moveTo(-L / 2, -H / 2); shape.lineTo(L / 2, -H / 2); shape.lineTo(L / 2 + T, 0); shape.lineTo(L / 2, H / 2); shape.lineTo(-L / 2, H / 2); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 });
  const board = new THREE.Mesh(geo, M(color, 0.5));
  board.castShadow = true;
  const holder = new THREE.Group();
  holder.add(board);
  const label = signPlane(1.05, 0.41, lines, "#fffbeb");
  label.position.set(0, 0, 0.1);
  holder.add(label);
  holder.position.set(dir * 0.55, 1.38, 0.04);
  holder.scale.x = dir;
  label.scale.x = dir; // keep text readable when mirrored
  g.add(holder);
  // little flower pot at the base
  g.add(cyl(0.16, 0.12, 0.18, M(0xfb923c, 0.6), 0.22, 0.09, 0.12));
  for (let i = 0; i < 3; i++) g.add(sp(0.06, M([0xfb7185, 0xfde047, 0xc084fc][i], 0.4), 0.15 + i * 0.07, 0.24, 0.1 + (i % 2) * 0.05));
  return g;
}

// ---------------- Toys (Dárkovna gifts) ----------------
export type ToyKind = "teddy" | "duck" | "wand" | "train" | "camera" | "beachball" | "ukulele";
export const TOY_KINDS: ToyKind[] = ["teddy", "duck", "wand", "train", "camera", "beachball", "ukulele"];
export const TOY_NAMES: Record<ToyKind, [string, string, string]> = {
  teddy: ["pastelový medvídek", "pastel teddy bear", "🧸"],
  duck: ["žlutá kachnička", "yellow rubber duck", "🐤"],
  wand: ["kouzelná hůlka", "magic star wand", "🪄"],
  train: ["barevný vláček", "colorful toy train", "🚂"],
  camera: ["bublinkový foťák", "bubble camera", "📷"],
  beachball: ["duhový míč", "rainbow beach ball", "🏐"],
  ukulele: ["růžové ukulele", "mini pink ukulele", "🎸"]
};

export function makeToy(kind: ToyKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === "teddy") {
    const c = M(0xf5c6a5, 0.8), p = M(0xfbcfe8, 0.7);
    g.add(sp(0.12, c, 0, 0.12, 0, 1, 1.05, 0.9), sp(0.05, p, 0, 0.1, 0.09), sp(0.09, c, 0, 0.3, 0));
    for (const s of [-1, 1]) { g.add(sp(0.04, c, s * 0.07, 0.38, 0)); g.add(sp(0.04, c, s * 0.13, 0.14, 0.03)); g.add(sp(0.045, c, s * 0.07, 0.03, 0.06)); }
    g.add(sp(0.03, M(0xfce7f3, 0.6), 0, 0.28, 0.075), sp(0.013, M(0x3f2a1d), -0.035, 0.32, 0.08), sp(0.013, M(0x3f2a1d), 0.035, 0.32, 0.08));
    g.add(sp(0.035, M(0xf472b6, 0.4), 0, 0.22, 0.08, 1.6, 0.6, 0.6));
  } else if (kind === "duck") {
    const y = M(0xfde047, 0.35);
    g.add(sp(0.13, y, 0, 0.1, 0, 1.2, 0.8, 1), sp(0.08, y, 0, 0.25, 0.06), sp(0.035, M(0xfb923c, 0.4), 0, 0.24, 0.14, 1.3, 0.6, 1));
    g.add(sp(0.013, M(0x1f2937), -0.04, 0.28, 0.12), sp(0.013, M(0x1f2937), 0.04, 0.28, 0.12));
    g.add(sp(0.05, y, 0, 0.14, -0.13, 1, 0.7, 1));
  } else if (kind === "wand") {
    const st = cyl(0.015, 0.015, 0.34, M(0xc084fc, 0.4), 0, 0.17, 0, 10); g.add(st);
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.1; const a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }), M(0xfde047, 0.25, { emissive: 0xfbbf24, emissiveIntensity: 0.35 }));
    star.position.set(0, 0.4, -0.015); g.add(star);
    g.add(sp(0.02, M(0xf9a8d4, 0.3), 0, 0.4, 0.03));
  } else if (kind === "train") {
    const cols = [0xf87171, 0x60a5fa, 0x4ade80];
    cols.forEach((c, i) => {
      const x = -0.16 + i * 0.16;
      g.add(bx(0.13, 0.1, 0.1, M(c, 0.45), x, 0.08, 0));
      for (const s of [-1, 1]) { const w = cyl(0.03, 0.03, 0.02, M(0x1f2937, 0.5), x + s * 0.04, 0.03, 0.055, 12); w.rotation.x = Math.PI / 2; g.add(w); const w2 = w.clone(); w2.position.z = -0.055; g.add(w2); }
    });
    g.add(bx(0.08, 0.08, 0.09, M(0xf87171, 0.45), -0.18, 0.17, 0), cyl(0.022, 0.03, 0.08, M(0xfde047, 0.4), -0.12, 0.17, 0, 10));
  } else if (kind === "camera") {
    g.add(bx(0.24, 0.15, 0.1, M(0x7dd3fc, 0.35), 0, 0.1, 0));
    const lens = cyl(0.05, 0.055, 0.05, M(0xf9a8d4, 0.3), 0, 0.1, 0.07, 18); lens.rotation.x = Math.PI / 2; g.add(lens);
    g.add(sp(0.032, M(0xe0f2fe, 0.05, { transparent: true, opacity: 0.8 }), 0, 0.1, 0.1));
    g.add(bx(0.05, 0.03, 0.04, M(0xfde047, 0.4), 0.07, 0.19, 0));
    for (let i = 0; i < 3; i++) g.add(sp(0.025 + i * 0.008, M(0xe0f2fe, 0.05, { transparent: true, opacity: 0.55 }), 0.08 + i * 0.05, 0.25 + i * 0.06, 0.02));
  } else if (kind === "beachball") {
    const cols = [0xf87171, 0xfde047, 0x4ade80, 0x60a5fa, 0xc084fc, 0xffffff];
    cols.forEach((c, i) => {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 14, (i / 6) * Math.PI * 2, Math.PI / 3), M(c, 0.35));
      seg.position.y = 0.14; seg.castShadow = true; g.add(seg);
    });
  } else {
    const pink = M(0xf9a8d4, 0.4);
    g.add(sp(0.1, pink, 0, 0.1, 0, 1, 1.15, 0.45));
    g.add(cyl(0.035, 0.035, 0.02, M(0x7c2d12, 0.6), 0, 0.1, 0.045, 14).rotateX(Math.PI / 2));
    g.add(bx(0.04, 0.24, 0.025, M(0xe8b98a, 0.5), 0, 0.3, 0));
    g.add(bx(0.06, 0.06, 0.03, pink, 0, 0.44, 0));
    for (let i = 0; i < 4; i++) g.add(bx(0.003, 0.3, 0.003, M(0xffffff, 0.3), -0.012 + i * 0.008, 0.25, 0.03));
  }
  return g;
}

/** Wrapped pastel gift box with ribbon & bow; returns group with named lid. */
function makeGiftBox(): THREE.Group {
  const g = new THREE.Group();
  const paper = M(0xc4b5fd, 0.45), rib = M(0xf472b6, 0.35);
  const base = bx(0.42, 0.3, 0.42, paper, 0, 0.15, 0); g.add(base);
  g.add(bx(0.43, 0.3, 0.07, rib, 0, 0.15, 0), bx(0.07, 0.3, 0.43, rib, 0, 0.15, 0));
  const lid = new THREE.Group(); lid.name = "lid"; lid.position.y = 0.3;
  lid.add(bx(0.47, 0.08, 0.47, M(0xa78bfa, 0.45), 0, 0.04, 0), bx(0.48, 0.085, 0.08, rib, 0, 0.04, 0), bx(0.08, 0.085, 0.48, rib, 0, 0.04, 0));
  for (const s of [-1, 1]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 18), rib); loop.position.set(s * 0.07, 0.14, 0); loop.rotation.y = Math.PI / 2; loop.rotation.x = s * 0.5; lid.add(loop); }
  lid.add(sp(0.035, rib, 0, 0.11, 0));
  g.add(lid);
  return g;
}

// ---------------- Layout constants (world) ----------------
export const GIFT = { x: 28.5, counterZ: -5.15, spot: new THREE.Vector3(28.5, 0.04, -4.15) };
export const SCHOOL = { x: 33.5, spot: new THREE.Vector3(33.5, 0.04, -3.3) };

let giftBox: THREE.Group | null = null;
let giftToy: THREE.Group | null = null;
let giftAnim = -1;
let giftDone: (() => void) | null = null;
let todayCard: THREE.Mesh | null = null;
const lampGlows: THREE.Mesh[] = [];

export function setGiftReady(ready: boolean): void {
  if (!giftBox) return;
  giftBox.visible = ready;
  const lid = giftBox.getObjectByName("lid");
  if (lid) { lid.position.set(0, 0.3, 0); lid.rotation.set(0, 0, 0); }
  giftBox.scale.setScalar(1);
  if (todayCard) todayCard.visible = !ready;
}

/** Joyful unwrap: lid pops off, box shrinks, toy rises spinning. onDone fires when the toy is ready to carry. */
export function playGiftUnwrap(kind: ToyKind, onDone: () => void): THREE.Vector3 {
  if (!giftBox) { onDone(); return new THREE.Vector3(); }
  if (giftToy) giftToy.removeFromParent();
  giftToy = makeToy(kind);
  giftToy.scale.setScalar(0.01);
  giftToy.position.copy(giftBox.position);
  giftBox.parent!.add(giftToy);
  giftAnim = 0;
  giftDone = onDone;
  return giftBox.position.clone().add(new THREE.Vector3(0, 0.5, 0));
}

export function updateTown(dt: number, elapsed: number): void {
  lampGlows.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55 + Math.sin(elapsed * 2 + i) * 0.08));
  if (giftBox && giftBox.visible && giftAnim < 0) giftBox.rotation.y = Math.sin(elapsed * 1.6) * 0.12;
  if (giftAnim < 0 || !giftBox || !giftToy) return;
  giftAnim += dt;
  const t = giftAnim;
  const lid = giftBox.getObjectByName("lid")!;
  lid.position.y = 0.3 + Math.min(1, t / 0.5) * 0.55;
  lid.rotation.z = Math.min(1, t / 0.5) * 0.9;
  lid.position.x = Math.min(1, t / 0.5) * 0.35;
  if (t > 0.45) giftBox.scale.setScalar(Math.max(0.01, 1 - (t - 0.45) / 0.4));
  const k = Math.min(1, Math.max(0, (t - 0.3) / 0.6));
  giftToy.scale.setScalar(0.01 + k * 1.9);
  giftToy.position.y = giftBox.position.y + 0.05 + k * 0.45 + Math.sin(t * 4) * 0.03;
  giftToy.rotation.y = t * 3;
  if (t > 2.6) {
    giftAnim = -1;
    giftBox.visible = false;
    giftToy.removeFromParent();
    giftToy = null;
    if (todayCard) todayCard.visible = true;
    const cb = giftDone; giftDone = null; cb?.();
  }
}

function stoneTexture(base: string, joint: string, tile = 64): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = joint; x.fillRect(0, 0, 256, 256);
  const tones = [base, "#fde2e4", "#e9d5ff", "#fef3c7"];
  for (let r = 0; r < 256 / tile; r++) for (let q = 0; q < 256 / tile + 1; q++) {
    x.fillStyle = tones[(r * 3 + q) % tones.length];
    const off = r % 2 ? tile / 2 : 0;
    x.beginPath(); x.roundRect(q * tile - off + 4, r * tile + 4, tile - 8, tile - 8, 12); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function lamp(x: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(cyl(0.05, 0.07, 1.9, M(0x93c5fd, 0.4), 0, 0.95, 0, 12));
  g.add(cyl(0.16, 0.18, 0.08, M(0x93c5fd, 0.4), 0, 0.04, 0, 16));
  const glow = sp(0.16, M(0xfff7cc, 0.2, { emissive: 0xfde68a, emissiveIntensity: 0.6 }), 0, 2.0, 0);
  lampGlows.push(glow); g.add(glow);
  g.add(cyl(0.02, 0.2, 0.1, M(0xf9a8d4, 0.4), 0, 2.17, 0, 16));
  return g;
}
function planter(x: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(bx(0.7, 0.32, 0.4, M(0xfecaca, 0.6), 0, 0.16, 0));
  g.add(bx(0.62, 0.05, 0.32, M(0x86efac, 0.8), 0, 0.33, 0));
  for (let i = 0; i < 5; i++) g.add(sp(0.06, M([0xfb7185, 0xfde047, 0xc084fc, 0x60a5fa, 0xf9a8d4][i], 0.4), -0.24 + i * 0.12, 0.42, (i % 2 ? 0.06 : -0.05)));
  return g;
}
function bench(x: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const w = M(0xf5c9a6, 0.6);
  g.add(bx(1.1, 0.07, 0.36, w, 0, 0.42, 0), bx(1.1, 0.3, 0.06, w, 0, 0.66, 0.17));
  for (const s of [-1, 1]) g.add(bx(0.07, 0.42, 0.32, M(0xa5b4fc, 0.5), s * 0.46, 0.21, 0));
  return g;
}

/** A pastel building shell: back wall with gable roof + side walls; front stays open like a cosy storefront. */
function buildingShell(cx: number, w: number, wallColor: number, roofColor: number, signLines: string[], sides: { left: boolean; right: boolean }): THREE.Group {
  const g = new THREE.Group();
  const backZ = -6.95, frontZ = -2.55, H = 1.95;
  const wall = M(wallColor, 0.7);
  g.add(bx(w, H, 0.2, wall, cx, H / 2, backZ));
  if (sides.left) g.add(bx(0.2, H, frontZ - backZ, wall, cx - w / 2, H / 2, (backZ + frontZ) / 2));
  if (sides.right) g.add(bx(0.2, H, frontZ - backZ, wall, cx + w / 2, H / 2, (backZ + frontZ) / 2));
  // Gable roof triangle on top of the back wall
  const tri = new THREE.Shape(); tri.moveTo(-w / 2 - 0.15, 0); tri.lineTo(w / 2 + 0.15, 0); tri.lineTo(0, 1.25); tri.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.22, bevelEnabled: false }), M(roofColor, 0.55));
  gable.position.set(cx, H, backZ - 0.11); gable.castShadow = true; g.add(gable);
  const sign = signPlane(1.9, 0.74, signLines);
  sign.position.set(cx, H + 0.48, backZ + 0.125); g.add(sign);
  // front posts with flower caps (mark the doorway)
  for (const s of [-1, 1]) {
    g.add(cyl(0.08, 0.09, 2.05, M(roofColor, 0.5), cx + s * (w / 2 - 0.05), 1.02, frontZ, 12));
    g.add(sp(0.12, M(0xfde047, 0.4), cx + s * (w / 2 - 0.05), 2.1, frontZ));
  }
  return g;
}

export interface TownBuild { walkRects: WalkRect[]; obstacles: ObstacleCollider[]; floors: THREE.Mesh[] }

export function buildTown(root: THREE.Group): TownBuild {
  lampGlows.length = 0;
  const floors: THREE.Mesh[] = [];
  const g = new THREE.Group(); g.name = "town"; root.add(g);
  const mkFloor = (x: number, z: number, w: number, d: number, mat: THREE.Material, room: string, y = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
    m.position.set(x, y, z); m.receiveShadow = true;
    m.userData.walkable = true; m.userData.room = room; m.userData.noContour = true;
    g.add(m); floors.push(m);
  };
  // Soft meadow under the whole outdoor area
  const grass = new THREE.Mesh(new THREE.BoxGeometry(34, 0.06, 16), M(0xbbf7d0, 0.9));
  grass.position.set(22, -0.05, -2.2); grass.receiveShadow = true; grass.userData.noContour = true; g.add(grass);
  // Road from the garden gate to the plaza
  const roadTex = stoneTexture("#fbcfe8", "#f5e1c8", 64); roadTex.repeat.set(7, 1);
  mkFloor(12.7, -1.0, 13.4, 1.5, M(0xffffff, 0.8, { map: roadTex }), "town", -0.01);
  const gateTex = stoneTexture("#fbcfe8", "#f5e1c8", 64);
  mkFloor(6.5, -0.85, 1.5, 0.5, M(0xffffff, 0.8, { map: gateTex }), "town", -0.012);
  // Plaza
  const plazaTex = stoneTexture("#fde2e4", "#f3e8ff", 64); plazaTex.repeat.set(9, 2.4);
  mkFloor(28, 0.15, 18.4, 4.3, M(0xffffff, 0.75, { map: plazaTex }), "town", -0.005);
  // Fountain-free cosy decor: lamps, planters, benches
  for (const lx of [20.2, 24.5, 28.5, 32.5, 36.6]) g.add(lamp(lx, 2.0));
  for (const px of [22.3, 26.5, 30.5, 34.6]) g.add(planter(px, 2.0));
  g.add(bench(20.8, 0.9).rotateY(Math.PI / 2));
  // Little trees along the road
  for (const tx of [9.5, 12.5, 15.5, 18.2]) {
    g.add(cyl(0.07, 0.09, 0.8, M(0xd6a679, 0.7), tx, 0.4, -2.3, 10));
    g.add(sp(0.42, M(0x86efac, 0.8), tx, 1.05, -2.3), sp(0.08, M(0xfb7185, 0.4), tx + 0.25, 1.15, -2.0));
  }
  // "Home" arrow at the start of the plaza, pointing back west along the road
  const home = buildArrowSignpost(["🏠 Domů", "Home"], -1, 0x86efac);
  home.position.set(19.6, 0.02, -2.05);
  tagAll(home, "town_home"); g.add(home);
  // Town welcome sign
  const welcome = buildArrowSignpost(["🏘️ Městečko", "Town"], 1, 0xfde047);
  welcome.position.set(19.6, 0.02, 1.85);
  tagAll(welcome, "town_welcome"); g.add(welcome);

  // ---------- Building shells ----------
  const shopShell = buildingShell(23.55, 5.0, 0xfde2e4, 0xf472b6, ["🛒 Obchod", "Shop"], { left: false, right: false });
  tagAll(shopShell, "town_go_shop"); g.add(shopShell);
  const giftShell = buildingShell(28.5, 4.9, 0xede9fe, 0xa78bfa, ["🎁 Dárkovna", "Gift House"], { left: false, right: true });
  tagAll(giftShell, "town_go_gift"); g.add(giftShell);
  const schoolShell = buildingShell(33.5, 5.0, 0xdbeafe, 0x60a5fa, ["🏫 Škola", "School"], { left: false, right: true });
  tagAll(schoolShell, "town_go_school"); g.add(schoolShell);
  mkFloor(28.5, -4.75, 4.9, 4.4, M(0xfaf5ff, 0.6), "gifthouse", 0);
  mkFloor(33.5, -4.75, 4.9, 4.4, M(0xfef9c3, 0.6), "school", 0);

  // ---------- Dárkovna interior ----------
  const counter = new THREE.Group();
  counter.add(bx(1.9, 0.78, 0.62, M(0xf9a8d4, 0.5), GIFT.x, 0.39, GIFT.counterZ));
  counter.add(bx(2.0, 0.06, 0.7, M(0xfff1f2, 0.4), GIFT.x, 0.81, GIFT.counterZ));
  for (let i = 0; i < 5; i++) counter.add(sp(0.07, M([0xfde047, 0xc4b5fd, 0x86efac, 0x7dd3fc, 0xfb7185][i], 0.4), GIFT.x - 0.72 + i * 0.36, 0.45, GIFT.counterZ + 0.32, 1, 1, 0.4));
  tagAll(counter, "gift_box"); g.add(counter);
  giftBox = makeGiftBox();
  giftBox.position.set(GIFT.x, 0.84, GIFT.counterZ);
  tagAll(giftBox, "gift_box"); g.add(giftBox);
  todayCard = signPlane(0.8, 0.31, ["Zítra další 🎁", "New gift tomorrow"], "#fce7f3");
  todayCard.position.set(GIFT.x, 1.0, GIFT.counterZ + 0.2); todayCard.visible = false; g.add(todayCard);
  // Display shelf on the back wall with all 7 toys
  const shelf = new THREE.Group();
  shelf.add(bx(3.4, 0.06, 0.4, M(0xf5d0a9, 0.55), GIFT.x, 0.75, -6.6), bx(3.4, 0.06, 0.4, M(0xf5d0a9, 0.55), GIFT.x, 1.3, -6.6));
  for (const s of [-1, 1]) shelf.add(bx(0.07, 1.4, 0.4, M(0xe8b98a, 0.55), GIFT.x + s * 1.7, 0.7, -6.6));
  TOY_KINDS.forEach((k, i) => {
    const t = makeToy(k); t.scale.setScalar(1.05);
    t.position.set(GIFT.x - 1.3 + (i % 4) * 0.86 + (i >= 4 ? 0.43 : 0), i < 4 ? 0.78 : 1.33, -6.55);
    shelf.add(t);
  });
  tagAll(shelf, "gift_shelf"); g.add(shelf);
  // Bunting
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 3), M([0xf9a8d4, 0xfde047, 0xa5b4fc][i % 3], 0.5));
    f.rotation.x = Math.PI; f.position.set(GIFT.x - 2 + i * 0.5, 1.75, -6.8); g.add(f);
  }

  // ---------- Škola interior ----------
  const boardC = document.createElement("canvas"); boardC.width = 512; boardC.height = 256;
  const bc = boardC.getContext("2d")!;
  bc.fillStyle = "#2f6b55"; bc.fillRect(0, 0, 512, 256);
  bc.fillStyle = "#ffffff"; bc.font = "bold 64px 'Nunito', sans-serif"; bc.textAlign = "center";
  bc.fillText("A B C  🐟", 256, 95); bc.fillText("1 + 2 = 3", 256, 185);
  bc.fillStyle = "#fde68a"; bc.font = "40px sans-serif"; bc.fillText("⭐  ♥  ⭐", 256, 238);
  const boardTex = new THREE.CanvasTexture(boardC); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Group();
  board.add(bx(2.6, 1.3, 0.06, M(0xd6a679, 0.6), SCHOOL.x, 1.15, -6.82));
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.12), new THREE.MeshBasicMaterial({ map: boardTex }));
  bp.position.set(SCHOOL.x, 1.15, -6.785); bp.userData.noContour = true; board.add(bp);
  board.add(bx(2.4, 0.05, 0.1, M(0xd6a679, 0.6), SCHOOL.x, 0.5, -6.75));
  tagAll(board, "school_class"); g.add(board);
  const desks = new THREE.Group();
  const deskPos: [number, number][] = [[32.4, -5.0], [34.6, -5.0], [32.4, -3.85], [34.6, -3.85]];
  for (const [dx, dz] of deskPos) {
    desks.add(bx(0.8, 0.05, 0.45, M(0xfcd34d, 0.5), dx, 0.5, dz));
    for (const [ox, oz] of [[-0.35, -0.18], [0.35, -0.18], [-0.35, 0.18], [0.35, 0.18]]) desks.add(bx(0.04, 0.5, 0.04, M(0x93c5fd, 0.5), dx + ox, 0.25, dz + oz));
    desks.add(bx(0.4, 0.04, 0.3, M(0xf9a8d4, 0.5), dx, 0.3, dz + 0.4), bx(0.4, 0.3, 0.04, M(0xf9a8d4, 0.5), dx, 0.47, dz + 0.56));
    desks.add(bx(0.22, 0.02, 0.16, M(0xffffff, 0.6), dx - 0.1, 0.535, dz), cyl(0.012, 0.012, 0.16, M(0xf87171, 0.4), dx + 0.18, 0.54, dz, 8).rotateZ(Math.PI / 2));
  }
  // Teacher's desk with apple & globe
  desks.add(bx(1.1, 0.7, 0.5, M(0xc4b5fd, 0.5), 35.3, 0.35, -6.2));
  desks.add(sp(0.07, M(0xef4444, 0.4), 35.0, 0.77, -6.2), sp(0.12, M(0x60a5fa, 0.4), 35.55, 0.88, -6.2), cyl(0.02, 0.05, 0.12, M(0xfde047, 0.4), 35.55, 0.74, -6.2, 8));
  tagAll(desks, "school_class"); g.add(desks);

  const walkRects: WalkRect[] = [
    { minX: 5.85, maxX: 19.7, minZ: -1.75, maxZ: -0.25 },   // Road from the garden gate
    { minX: 19.0, maxX: 37.2, minZ: -2.75, maxZ: 1.75 },    // Plaza
    { minX: 26.4, maxX: 30.6, minZ: -6.4, maxZ: -2.5 },     // Dárkovna
    { minX: 31.4, maxX: 35.7, minZ: -6.4, maxZ: -2.5 }      // Škola
  ];
  const obstacles: ObstacleCollider[] = [
    { kind: "box", minX: GIFT.x - 1.05, maxX: GIFT.x + 1.05, minZ: GIFT.counterZ - 0.4, maxZ: GIFT.counterZ + 0.4 },
    { kind: "box", minX: GIFT.x - 1.8, maxX: GIFT.x + 1.8, minZ: -7.0, maxZ: -6.3 },
    ...deskPos.map(([dx, dz]) => ({ kind: "box" as const, minX: dx - 0.45, maxX: dx + 0.45, minZ: dz - 0.27, maxZ: dz + 0.6 })),
    { kind: "box", minX: 34.7, maxX: 35.9, minZ: -6.5, maxZ: -5.9 },
    { kind: "box", minX: 30.85, maxX: 31.15, minZ: -7, maxZ: -2.5 },
    { kind: "box", minX: 35.9, maxX: 36.2, minZ: -7, maxZ: -2.5 },
    { kind: "circle", x: 20.8, z: 0.9, r: 0.6 }
  ];
  return { walkRects, obstacles, floors };
}
