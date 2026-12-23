import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildFood } from "./FoodModels";

const M = (color: number, roughness = 0.5, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function rb(w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number, r = 0.03): THREE.Mesh {
  const m = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)),
    typeof color === "number" ? M(color, 0.5) : color
  );
  m.position.set(x, y, z);
  return m;
}

function finish(obj: THREE.Object3D, tag?: string): void {
  obj.traverse((o) => {
    if (tag && o.userData.interact === undefined) o.userData.interact = tag;
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

// ---------- Kitchen positions (world) ----------
export const FRIDGE_POS = new THREE.Vector3(4.22, 0.04, 0.44);
export const FRIDGE_VIEW = { pos: new THREE.Vector3(4.22, 1.08, 2.65), target: new THREE.Vector3(4.22, 0.58, 0.45) };
export const FRIDGE_AXO_SPOT = new THREE.Vector3(3.62, 0.04, 2.55);
export const STOVE_POS = new THREE.Vector3(3.42, 0.04, 0.42);
export const STOVE_AXO_SPOT = new THREE.Vector3(3.42, 0.04, 1.02);
export const CHAIR_SEATS = {
  north: { seat: new THREE.Vector3(2.6, 0.58, 0.73), approach: new THREE.Vector3(1.85, 0.04, 0.68), yaw: 0 },
  south: { seat: new THREE.Vector3(2.6, 0.58, 2.61), approach: new THREE.Vector3(2.6, 0.04, 3.12), yaw: Math.PI }
};

interface KitchenState {
  fridgeDoor: THREE.Object3D | null;
  fridgeOpen: boolean;
  fridgeAngle: number;
  steam: THREE.Mesh[];
  cookTimer: number;
  burnerGlow: THREE.MeshStandardMaterial[];
}
const ks: KitchenState = { fridgeDoor: null, fridgeOpen: false, fridgeAngle: 0, steam: [], cookTimer: 0, burnerGlow: [] };

export function setFridgeOpen(open: boolean): void { ks.fridgeOpen = open; }
export function isFridgeOpen(): boolean { return ks.fridgeOpen; }
export function startCooking(): void { ks.cookTimer = 5; }

/** Per-frame kitchen animation: fridge door swing and gentle stove steam. */
export function updateKitchen(dt: number, elapsed: number): void {
  if (ks.fridgeDoor) {
    const goal = ks.fridgeOpen ? 1.95 : 0;
    const step = dt * 5;
    ks.fridgeAngle += THREE.MathUtils.clamp(goal - ks.fridgeAngle, -step, step);
    ks.fridgeDoor.rotation.y = ks.fridgeAngle;
  }
  ks.cookTimer = Math.max(0, ks.cookTimer - dt);
  const cooking = ks.cookTimer > 0;
  for (const g of ks.burnerGlow) g.emissiveIntensity = cooking ? 0.9 + Math.sin(elapsed * 9) * 0.15 : 0.12;
  ks.steam.forEach((s, i) => {
    const ph = (elapsed * (cooking ? 0.9 : 0.45) + i / ks.steam.length) % 1;
    s.position.y = 1.08 + ph * 0.42;
    s.position.x = -0.2 + Math.sin(elapsed * 2 + i) * 0.03;
    const sc = 0.5 + ph * 0.9;
    s.scale.setScalar(sc);
    (s.material as THREE.MeshStandardMaterial).opacity = (1 - ph) * (cooking ? 0.75 : 0.4);
  });
}

/** Cooking counter with stove, steaming pot and pan, against the back wall, facing +Z. */
function buildStoveCounter(): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(STOVE_POS);
  g.add(rb(0.86, 0.78, 0.52, 0x99e6c8, 0, 0.39, 0, 0.06));
  g.add(rb(0.94, 0.06, 0.58, 0xfff7ed, 0, 0.81, 0, 0.025));
  // Oven door with window & handle
  g.add(rb(0.62, 0.44, 0.03, 0xd1fae5, 0, 0.36, 0.265, 0.03));
  const ovenWin = rb(0.44, 0.22, 0.02, 0x475569, 0, 0.34, 0.28, 0.02);
  g.add(ovenWin);
  g.add(rb(0.4, 0.035, 0.04, 0xfacc15, 0, 0.62, 0.3, 0.015));
  // Knobs on the front edge
  for (const kx of [-0.3, -0.1, 0.1, 0.3]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12), M(0xf472b6, 0.4));
    k.rotation.x = Math.PI / 2;
    k.position.set(kx, 0.72, 0.275);
    g.add(k);
  }
  // Two burners
  const pots: THREE.Vector3[] = [new THREE.Vector3(-0.2, 0, 0.0), new THREE.Vector3(0.2, 0, 0.02)];
  for (const p of pots) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), M(0x334155, 0.6));
    b.position.set(p.x, 0.85, p.z);
    g.add(b);
    const glowMat = M(0xf87171, 0.5, { emissive: 0xef4444, emissiveIntensity: 0.12 });
    ks.burnerGlow.push(glowMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, 0.862, p.z);
    g.add(ring);
  }
  // Pink cooking pot with lid on the left burner
  const potGeo = new THREE.LatheGeometry(
    [new THREE.Vector2(0, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.12, 0.02), new THREE.Vector2(0.12, 0.15), new THREE.Vector2(0.13, 0.16), new THREE.Vector2(0.11, 0.16)],
    24
  );
  const pot = new THREE.Mesh(potGeo, M(0xf9a8d4, 0.35));
  pot.position.set(-0.2, 0.87, 0);
  g.add(pot);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xfbcfe8, 0.35));
  lid.scale.set(1, 0.35, 1);
  lid.position.set(-0.2, 1.03, 0);
  g.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M(0xfacc15, 0.35));
  knob.position.set(-0.2, 1.075, 0);
  g.add(knob);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12, Math.PI), M(0xf472b6, 0.4));
    h.position.set(-0.2 + s * 0.13, 0.99, 0);
    h.rotation.set(0, Math.PI / 2, s * -Math.PI / 2);
    g.add(h);
  }
  // Little frying pan with an egg on the right burner, handle pointing forward
  const pan = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.115, 0.035), new THREE.Vector2(0.105, 0.035), new THREE.Vector2(0.09, 0.008), new THREE.Vector2(0, 0.008)], 24),
    M(0x64748b, 0.45)
  );
  pan.position.set(0.2, 0.87, 0.02);
  g.add(pan);
  const handle = rb(0.035, 0.025, 0.16, 0xc084fc, 0.2, 0.895, 0.2, 0.012);
  g.add(handle);
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 8), M(0xffffff, 0.35));
  white.scale.set(1, 0.12, 0.85);
  white.position.set(0.2, 0.882, 0.02);
  g.add(white);
  const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), M(0xfbbf24, 0.3));
  yolk.scale.set(1, 0.6, 1);
  yolk.position.set(0.2, 0.889, 0.02);
  g.add(yolk);
  // Soft steam puffs (animated)
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M(0xffffff, 0.9, { transparent: true, opacity: 0.4, depthWrite: false }));
    s.position.set(-0.2, 1.1, 0);
    s.userData.noContour = true;
    ks.steam.push(s);
    g.add(s);
  }
  finish(g, "stove");
  ks.steam.forEach((s) => { s.castShadow = false; });
  return g;
}

/** Cute rounded pastel mini fridge facing +Z with a swinging door and lit shelves holding spaghetti & kolacky. */
function buildFridge(): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(FRIDGE_POS);
  const W = 0.62, H = 1.08, D = 0.56, T = 0.05;
  const shell = M(0xbfdbfe, 0.35);
  const inner = M(0xf8fafc, 0.5, { emissive: 0xffffff, emissiveIntensity: 0.28 });
  g.add(rb(W, T, D, shell, 0, H - T / 2, 0, 0.02));
  g.add(rb(W, 0.1, D, shell, 0, 0.05, 0, 0.02));
  g.add(rb(T, H, D, shell, -W / 2 + T / 2, H / 2, 0, 0.02));
  g.add(rb(T, H, D, shell, W / 2 - T / 2, H / 2, 0, 0.02));
  g.add(rb(W, H, T, shell, 0, H / 2, -D / 2 + T / 2, 0.02));
  // bright inner lining
  g.add(rb(W - 2 * T - 0.01, H - 0.16, 0.01, inner, 0, H / 2 + 0.02, -D / 2 + T + 0.006, 0.004));
  g.add(rb(W - 2 * T - 0.01, 0.01, D - T - 0.02, inner, 0, 0.105, 0.01, 0.004));
  // Glass shelves
  const glass = M(0xe0f2fe, 0.15, { transparent: true, opacity: 0.85 });
  for (const sy of [0.42, 0.74]) g.add(rb(W - 2 * T - 0.01, 0.016, D - T - 0.04, glass, 0, sy, 0.0, 0.006));
  // Foods on shelves
  const spag = buildFood("spaghetti");
  spag.scale.setScalar(1.25);
  spag.position.set(0, 0.11, 0.02);
  spag.traverse((o) => { o.userData.interact = "fridge_spaghetti"; });
  g.add(spag);
  const pastry = buildFood("pastry");
  pastry.scale.setScalar(1.2);
  pastry.position.set(0, 0.428, 0.02);
  pastry.traverse((o) => { o.userData.interact = "fridge_pastry"; });
  g.add(pastry);
  // Little milk carton & jam jar on the top shelf
  g.add(rb(0.08, 0.15, 0.08, 0xffffff, -0.13, 0.828, 0.0, 0.01));
  g.add(rb(0.07, 0.06, 0.07, 0x60a5fa, -0.13, 0.875, 0.0, 0.01));
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14), M(0xf43f5e, 0.3));
  jar.position.set(0.12, 0.793, 0.0);
  g.add(jar);
  const jarLid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 14), M(0xfde047, 0.4));
  jarLid.position.set(0.12, 0.848, 0.0);
  g.add(jarLid);
  // Feet
  for (const fx of [-0.24, 0.24]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), M(0x94a3b8, 0.5));
    f.position.set(fx, -0.0, 0.2);
    g.add(f);
  }
  // Door on a hinge at the right front edge, swings open to the right toward the camera
  const pivot = new THREE.Group();
  pivot.position.set(W / 2, 0, D / 2);
  const door = rb(W, H - 0.02, 0.06, 0x93c5fd, -W / 2, H / 2, 0.03, 0.04);
  door.userData.interact = "fridge";
  pivot.add(door);
  const doorInner = rb(W - 0.1, H - 0.14, 0.012, 0xdbeafe, -W / 2, H / 2, -0.004, 0.01);
  doorInner.userData.interact = "fridge";
  pivot.add(doorInner);
  const handle = rb(0.035, 0.32, 0.04, 0xfacc15, -W + 0.07, H * 0.6, 0.075, 0.015);
  handle.userData.interact = "fridge";
  pivot.add(handle);
  // Heart magnet
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.03);
  heart.bezierCurveTo(-0.06, 0.0, -0.035, 0.05, 0, 0.022);
  heart.bezierCurveTo(0.035, 0.05, 0.06, 0.0, 0, -0.03);
  const mag = new THREE.Mesh(new THREE.ExtrudeGeometry(heart, { depth: 0.012, bevelEnabled: false }), M(0xf472b6, 0.4));
  mag.position.set(-W / 2 - 0.05, H * 0.72, 0.06);
  mag.userData.interact = "fridge";
  pivot.add(mag);
  g.add(pivot);
  ks.fridgeDoor = pivot;
  finish(g, "fridge");
  return g;
}

/** Tea set for the table top (local coords, base at y=0): teapot, sugar bowl and two cups on saucers. */
export function buildTeaSet(): THREE.Group {
  const g = new THREE.Group();
  const porcelain = M(0xffffff, 0.25);
  const pink = M(0xf9a8d4, 0.3);
  // Two cups facing the two chairs
  for (const cz of [-0.62, 0.66]) {
    const cup = new THREE.Group();
    cup.position.set(0.02, 0, cz);
    const saucer = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.06, 0), new THREE.Vector2(0.095, 0.012), new THREE.Vector2(0.09, 0.016), new THREE.Vector2(0, 0.008)], 24),
      porcelain
    );
    cup.add(saucer);
    const body = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.035, 0), new THREE.Vector2(0.05, 0.02), new THREE.Vector2(0.058, 0.06), new THREE.Vector2(0.054, 0.062), new THREE.Vector2(0.046, 0.022), new THREE.Vector2(0, 0.012)], 24),
      pink
    );
    body.position.y = 0.01;
    cup.add(body);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 20), M(0xb45309, 0.2));
    tea.position.y = 0.062;
    cup.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12), pink);
    handle.position.set(0.062, 0.045, 0);
    cup.add(handle);
    g.add(cup);
  }
  // Teapot
  const pot = new THREE.Group();
  pot.position.set(-0.56, 0, 0.02);
  const pb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 16), M(0xc4b5fd, 0.3));
  pb.scale.set(1, 0.85, 1);
  pb.position.y = 0.085;
  pot.add(pb);
  const pfoot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.02, 18), M(0xc4b5fd, 0.3));
  pfoot.position.y = 0.01;
  pot.add(pfoot);
  const plid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xddd6fe, 0.3));
  plid.scale.set(1, 0.5, 1);
  plid.position.y = 0.158;
  pot.add(plid);
  const pk = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), M(0xf472b6, 0.3));
  pk.position.y = 0.19;
  pot.add(pk);
  const spoutCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.07, 0.085), new THREE.Vector3(0, 0.1, 0.14), new THREE.Vector3(0, 0.145, 0.165)]);
  pot.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.014, 8, false), M(0xc4b5fd, 0.3)));
  const ph = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 14, Math.PI * 1.2), M(0xc4b5fd, 0.3));
  ph.rotation.y = Math.PI / 2;
  ph.rotation.z = -Math.PI * 0.1;
  ph.position.set(0, 0.095, -0.09);
  pot.add(ph);
  g.add(pot);
  // Sugar bowl with lid & sugar cubes
  const sb = new THREE.Group();
  sb.position.set(0.56, 0, -0.04);
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.045, 0), new THREE.Vector2(0.065, 0.03), new THREE.Vector2(0.065, 0.065), new THREE.Vector2(0, 0.065)], 22),
    porcelain
  );
  sb.add(bowl);
  const sl = new THREE.Mesh(new THREE.SphereGeometry(0.067, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), pink);
  sl.scale.set(1, 0.4, 1);
  sl.position.y = 0.065;
  sb.add(sl);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), M(0xfacc15, 0.3));
  sk.position.y = 0.098;
  sb.add(sk);
  for (const [cx, cz] of [[0.09, 0.03], [0.1, -0.03]]) {
    const cube = rb(0.022, 0.022, 0.022, 0xffffff, cx, 0.011, cz, 0.004);
    sb.add(cube);
  }
  g.add(sb);
  finish(g);
  return g;
}

export function buildKitchenExtras(root: THREE.Group): void {
  root.add(buildStoveCounter());
  root.add(buildFridge());
}

// ---------------- SHOP (Obchod) ----------------
export const SHOP_SPOTS = {
  snacks: { spot: new THREE.Vector3(6.55, 0.04, -3.75), yaw: Math.PI },
  counter: { spot: new THREE.Vector3(8.5, 0.04, -2.85), yaw: Math.PI },
  outfits: { spot: new THREE.Vector3(8.35, 0.04, -1.55), yaw: Math.PI / 2 },
  toys: { spot: new THREE.Vector3(7.25, 0.04, -1.55), yaw: Math.PI }
};

function makeSignTexture(lines: string[]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 200;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fde68a";
  x.beginPath();
  x.roundRect(8, 8, 496, 184, 40);
  x.fill();
  x.lineWidth = 10;
  x.strokeStyle = "#f9a8d4";
  x.stroke();
  x.fillStyle = "#9d174d";
  x.textAlign = "center";
  x.font = "bold 84px 'Nunito', 'Trebuchet MS', sans-serif";
  x.fillText(lines[0], 256, 104);
  x.font = "bold 44px 'Nunito', 'Trebuchet MS', sans-serif";
  x.fillStyle = "#7c3aed";
  x.fillText(lines[1], 256, 166);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Wide open pastel wooden archway in the garden back fence, with a cute sign pointing to the Shop. */
export function buildShopArch(root: THREE.Group, x: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, 0.04, z);
  const wood = M(0xf5c9a6, 0.55);
  for (const s of [-1, 1]) {
    const post = rb(0.16, 1.7, 0.16, wood, s * 0.78, 0.85, 0, 0.06);
    g.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), M(0xf9a8d4, 0.4));
    cap.position.set(s * 0.78, 1.74, 0);
    g.add(cap);
    // vines with flowers
    for (let k = 0; k < 3; k++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M([0xfb7185, 0xfde047, 0xc084fc][k], 0.4));
      fl.position.set(s * 0.78 + s * 0.06, 0.45 + k * 0.42, 0.08);
      g.add(fl);
    }
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 10, 32, Math.PI), M(0xf9a8d4, 0.45));
  arch.position.y = 1.7;
  g.add(arch);
  const board = rb(1.2, 0.48, 0.06, wood, 0, 1.98, 0.07, 0.05);
  g.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.44), new THREE.MeshBasicMaterial({ map: makeSignTexture(["🛍️ Obchod", "Shop"]), transparent: true }));
  sign.position.set(0, 1.98, 0.105);
  sign.userData.noContour = true;
  g.add(sign);
  // Pastel stepping-stone path from the terrace through the arch into the shop
  const stoneMat = M(0xf3e8ff, 0.7);
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 18), stoneMat);
    st.scale.set(1, 1, 0.8);
    st.position.set((i % 2 ? 0.12 : -0.12), 0.0, 1.6 - i * 0.55);
    st.receiveShadow = true;
    g.add(st);
  }
  finish(g, "shop_arch");
  root.add(g);
}

function cupcake(color: number): THREE.Group {
  const g = new THREE.Group();
  const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.06, 14), M(0xfef3c7, 0.5));
  liner.position.y = 0.03;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), M(color, 0.4));
  top.scale.set(1, 0.75, 1);
  top.position.y = 0.075;
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M(0xef4444, 0.3));
  cherry.position.y = 0.128;
  g.add(liner, top, cherry);
  return g;
}

function candyJar(color: number): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), M(0xe0f2fe, 0.1, { transparent: true, opacity: 0.45 }));
  glass.position.y = 0.09;
  g.add(glass);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(i % 2 ? color : 0xfde047, 0.3));
    c.position.set(Math.cos(i) * 0.04, 0.04 + (i % 3) * 0.025, Math.sin(i) * 0.04);
    g.add(c);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 12), M(0xf472b6, 0.4));
  lid.position.y = 0.185;
  g.add(lid);
  return g;
}

export function buildShop(root: THREE.Group): void {
  // --- Snack shelves along the back wall ---
  const shelf = new THREE.Group();
  shelf.position.set(6.55, 0.04, -4.55);
  const wood = M(0xf7d6b4, 0.55);
  shelf.add(rb(1.6, 1.5, 0.06, M(0xfbcfe8, 0.6), 0, 0.75, -0.2, 0.03));
  for (const sx of [-0.78, 0.78]) shelf.add(rb(0.07, 1.5, 0.44, wood, sx, 0.75, 0, 0.03));
  const levels = [0.08, 0.55, 1.02, 1.47];
  for (const ly of levels) shelf.add(rb(1.6, 0.06, 0.44, wood, 0, ly, 0, 0.025));
  const cc = [0xf9a8d4, 0x93c5fd, 0xfde68a, 0xa7f3d0];
  for (let i = 0; i < 4; i++) {
    const c = cupcake(cc[i]);
    c.position.set(-0.55 + i * 0.36, levels[1] + 0.03, 0.04);
    shelf.add(c);
  }
  for (let i = 0; i < 3; i++) {
    const j = candyJar([0xf472b6, 0x60a5fa, 0x4ade80][i]);
    j.position.set(-0.45 + i * 0.45, levels[2] + 0.03, 0.02);
    shelf.add(j);
  }
  const snacks: [number, number][] = [[-0.5, 0xfb7185], [-0.2, 0xfacc15], [0.12, 0x60a5fa], [0.45, 0xc084fc]];
  for (const [sx, col] of snacks) {
    const box = rb(0.2, 0.3, 0.14, col, sx, levels[0] + 0.18, 0.04, 0.04);
    shelf.add(box);
    const label = rb(0.14, 0.1, 0.01, 0xffffff, sx, levels[0] + 0.2, 0.115, 0.01);
    shelf.add(label);
  }
  const kol = buildFood("pastry");
  kol.position.set(0.5, levels[1] + 0.03, 0.04);
  kol.scale.setScalar(0.9);
  shelf.add(kol);
  finish(shelf, "shop_snacks");
  root.add(shelf);

  // --- Shop counter with striped awning ---
  const counter = new THREE.Group();
  counter.position.set(8.55, 0.04, -3.85);
  counter.add(rb(1.55, 0.82, 0.62, 0xf9a8d4, 0, 0.41, 0, 0.07));
  counter.add(rb(1.65, 0.07, 0.7, 0xfff7ed, 0, 0.855, 0, 0.03));
  for (let i = 0; i < 5; i++) counter.add(rb(0.22, 0.6, 0.02, i % 2 ? 0xfbcfe8 : 0xfce7f3, -0.6 + i * 0.3, 0.42, 0.315, 0.02));
  for (const s of [-1, 1]) counter.add(rb(0.07, 1.25, 0.07, M(0xffffff, 0.4), s * 0.76, 1.5, -0.3, 0.03));
  for (let i = 0; i < 7; i++) {
    const strip = rb(0.24, 0.04, 0.78, i % 2 ? 0xffffff : 0xf472b6, -0.72 + i * 0.24, 2.12, -0.02, 0.015);
    strip.rotation.x = 0.32;
    counter.add(strip);
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(i % 2 ? 0xffffff : 0xf472b6, 0.45));
    sc.position.set(-0.72 + i * 0.24, 2.0, 0.36);
    sc.scale.set(1, 0.6, 0.3);
    counter.add(sc);
  }
  // treats basket & bell on the counter
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.12, 18, 1, true), M(0xd97706, 0.7, { side: THREE.DoubleSide }));
  basket.position.set(-0.4, 0.95, 0.05);
  counter.add(basket);
  for (let i = 0; i < 5; i++) {
    const lol = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 6), M(0xffffff, 0.4));
    stick.position.y = 0.11;
    const candy = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), M([0xf472b6, 0x60a5fa, 0xfacc15, 0x4ade80, 0xc084fc][i], 0.3));
    candy.rotation.x = Math.PI / 2;
    candy.position.y = 0.23;
    lol.add(stick, candy);
    lol.position.set(-0.4 + Math.cos(i * 1.3) * 0.07, 0.9, 0.05 + Math.sin(i * 1.3) * 0.05);
    lol.rotation.z = (i - 2) * 0.12;
    counter.add(lol);
  }
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.02, 16), M(0x94a3b8, 0.4));
  bellBase.position.set(0.3, 0.9, 0.1);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xfacc15, 0.25, { metalness: 0.4 }));
  bell.position.set(0.3, 0.91, 0.1);
  counter.add(bellBase, bell);
  const cake = cupcake(0xc4b5fd);
  cake.position.set(0.0, 0.89, 0.05);
  counter.add(cake);
  finish(counter, "shop_counter");
  root.add(counter);

  // --- Outfit rack on the east side ---
  const rack = new THREE.Group();
  rack.position.set(9.25, 0.04, -2.05);
  rack.rotation.y = -Math.PI / 2;
  const metal = M(0xffffff, 0.35);
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 10), metal);
    pole.position.set(s * 0.6, 0.65, 0);
    rack.add(pole);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.04, 14), metal);
    foot.position.set(s * 0.6, 0.02, 0);
    rack.add(foot);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 10), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.28;
  rack.add(bar);
  const dresses = [0xf472b6, 0x60a5fa, 0xfacc15, 0x4ade80];
  dresses.forEach((col, i) => {
    const dx = -0.42 + i * 0.28;
    const dress = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.0, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.12, 0.2), new THREE.Vector2(0.07, 0.38), new THREE.Vector2(0.06, 0.44), new THREE.Vector2(0, 0.44)], 18),
      M(col, 0.55)
    );
    dress.scale.set(1, 1, 0.45);
    dress.position.set(dx, 0.76, 0);
    rack.add(dress);
    const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 10, Math.PI * 1.5), metal);
    hanger.position.set(dx, 1.25, 0);
    rack.add(hanger);
  });
  // cute hats on a little stool
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), M(0xc4b5fd, 0.5));
  stool.position.set(0.95, 0.2, 0);
  rack.add(stool);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 16), M(0xf472b6, 0.45));
  hat.position.set(0.95, 0.51, 0);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xffffff, 0.5));
  pom.position.set(0.95, 0.63, 0);
  rack.add(hat, pom);
  finish(rack, "shop_outfits");
  root.add(rack);

  // --- Round toy & decoration display table ---
  const tt = new THREE.Group();
  tt.position.set(7.3, 0.04, -2.55);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.48, 0.07, 24), M(0xa7f3d0, 0.45));
  top.position.y = 0.58;
  tt.add(top);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.56, 12), M(0xfef3c7, 0.5));
  stem.position.y = 0.28;
  tt.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 18), M(0xfef3c7, 0.5));
  base.position.y = 0.02;
  tt.add(base);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), M(0xf472b6, 0.35));
  ball.position.set(-0.22, 0.715, 0.05);
  tt.add(ball);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24), M(0xffffff, 0.4));
  stripe.position.copy(ball.position);
  stripe.rotation.x = Math.PI / 2;
  tt.add(stripe);
  // little teddy
  const teddy = new THREE.Group();
  teddy.position.set(0.16, 0.615, -0.08);
  const tb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), M(0xd6a06b, 0.6));
  tb.scale.set(1, 1.1, 0.9);
  tb.position.y = 0.095;
  const th = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), M(0xd6a06b, 0.6));
  th.position.y = 0.24;
  teddy.add(tb, th);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), M(0xb7834f, 0.6));
    ear.position.set(s * 0.05, 0.3, 0);
    teddy.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1f2937 }));
    eye.position.set(s * 0.024, 0.25, 0.062);
    teddy.add(eye);
  }
  tt.add(teddy);
  // star decoration
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.045 : 0.1;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starM = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), M(0xfacc15, 0.35));
  starM.position.set(0.05, 0.725, 0.24);
  tt.add(starM);
  finish(tt, "shop_toys");
  root.add(tt);
}
