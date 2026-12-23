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
/** The Shop now stands in the outdoor Town; its interior is built locally and shifted by this offset. */
export const SHOP_OFFSET = new THREE.Vector3(16, 0, -2);
export const SHOP_SPOTS = {
  snacks: { spot: new THREE.Vector3(7.85, 0.04, -3.75), yaw: Math.PI },
  cooler: { spot: new THREE.Vector3(6.3, 0.04, -3.7), yaw: Math.PI },
  counter: { spot: new THREE.Vector3(8.35, 0.04, -2.7), yaw: Math.PI / 2 },
  toys: { spot: new THREE.Vector3(7.2, 0.04, -2.05), yaw: Math.PI },
  fruit: { spot: new THREE.Vector3(6.45, 0.04, -2.2), yaw: -Math.PI / 2 }
};
for (const v of Object.values(SHOP_SPOTS)) v.spot.add(SHOP_OFFSET);
export type ShopSpot = keyof typeof SHOP_SPOTS;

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
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.44), new THREE.MeshBasicMaterial({ map: makeSignTexture(["Městečko", "To Town ➔"]), transparent: true }));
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
  finish(g, "town_gate");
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

// ---------- Shop mini goods ----------
export type ShopItemKind = "apple" | "banana" | "juice" | "milk" | "chips" | "pastry" | "teddy" | "ball" | "smoothie" | "icecream";
export const SHOP_ITEM_NAMES: Record<ShopItemKind, [string, string]> = {
  apple: ["jablíčko", "apple"], banana: ["banán", "banana"], juice: ["džusík", "juice box"], milk: ["mlíčko", "milk"],
  chips: ["křupky", "snack bag"], pastry: ["koláček", "pastry"], teddy: ["plyšáček", "plushie"], ball: ["míček", "ball"],
  smoothie: ["smoothie", "smoothie"], icecream: ["zmrzlinka", "ice cream"]
};

function tagAll(o: THREE.Object3D, tag: string): THREE.Object3D {
  o.traverse((c) => (c.userData.interact = tag));
  return o;
}

export function makeShopItem(kind: ShopItemKind): THREE.Group {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh) => { g.add(m); return m; };
  switch (kind) {
    case "apple": {
      const a = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), M(0xef4444, 0.35)));
      a.scale.set(1, 0.92, 1); a.position.y = 0.055;
      const st = add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 6), M(0x78350f, 0.6))); st.position.y = 0.12;
      const lf = add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M(0x22c55e, 0.5))); lf.scale.set(1.4, 0.4, 0.8); lf.position.set(0.02, 0.125, 0);
      break;
    }
    case "banana": {
      const b = add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 10, 16, Math.PI * 0.8), M(0xfde047, 0.45)));
      b.rotation.z = Math.PI * 1.1; b.position.y = 0.09;
      break;
    }
    case "juice": {
      add(rb(0.07, 0.12, 0.05, 0xfb923c, 0, 0.06, 0, 0.012));
      add(rb(0.055, 0.05, 0.005, 0xffffff, 0, 0.065, 0.026, 0.004));
      const straw = add(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 6), M(0xf472b6, 0.4))); straw.position.set(0.02, 0.14, 0);
      break;
    }
    case "milk": {
      add(rb(0.07, 0.13, 0.07, 0xffffff, 0, 0.065, 0, 0.01));
      const roof = add(new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.05, 4), M(0x60a5fa, 0.4))); roof.rotation.y = Math.PI / 4; roof.position.y = 0.155;
      add(rb(0.072, 0.035, 0.072, 0x93c5fd, 0, 0.07, 0, 0.008));
      break;
    }
    case "chips": {
      const bag = add(rb(0.1, 0.14, 0.045, 0xa855f7, 0, 0.07, 0, 0.02)); bag.scale.set(1, 1, 1);
      add(rb(0.06, 0.05, 0.005, 0xfde047, 0, 0.075, 0.024, 0.004));
      break;
    }
    case "pastry": {
      const k = buildFood("pastry"); k.scale.setScalar(0.55); g.add(k);
      break;
    }
    case "teddy": {
      const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), M(0xd6a06b, 0.6))); b.position.y = 0.05;
      const h = add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), M(0xd6a06b, 0.6))); h.position.y = 0.125;
      for (const s of [-1, 1]) { const e = add(new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), M(0xb7834f, 0.6))); e.position.set(s * 0.03, 0.16, 0); }
      break;
    }
    case "ball": {
      const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), M(0x38bdf8, 0.35))); b.position.y = 0.06;
      const r = add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 20), M(0xffffff, 0.4))); r.position.y = 0.06;
      break;
    }
    case "smoothie": {
      const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.12, 14), M(0xf472b6, 0.3))); c.position.y = 0.06;
      const lid = add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0xffffff, 0.2, { transparent: true, opacity: 0.8 }))); lid.position.y = 0.12;
      const straw = add(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 6), M(0x4ade80, 0.4))); straw.position.y = 0.17;
      break;
    }
    case "icecream": {
      const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 12), M(0xd97706, 0.6))); cone.rotation.x = Math.PI; cone.position.y = 0.04;
      const sc = add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), M(0xfbcfe8, 0.4))); sc.position.y = 0.095;
      break;
    }
  }
  return g;
}

// ---------- Animal friends ----------
export type FriendId = "bunny" | "kitten" | "puppy" | "frog";
export const FRIEND_NAMES: Record<FriendId, [string, string]> = {
  bunny: ["Králíček", "Bunny"], kitten: ["Kočička", "Kitten"], puppy: ["Pejsek", "Puppy"], frog: ["Žabička", "Froggy"]
};
interface Friend { id: FriendId; g: THREE.Group; body: THREE.Group; home: THREE.Vector3; baseYaw: number; hop: number; tail?: THREE.Object3D; wave?: THREE.Object3D; near: boolean; phase: number; }
const friends: Friend[] = [];
export const FRIEND_SPOTS: Record<FriendId, { pos: THREE.Vector3; yaw: number }> = {
  bunny: { pos: new THREE.Vector3(5.85, 0.04, -3.55), yaw: 0.42 },
  kitten: { pos: new THREE.Vector3(7.65, 0.04, -2.0), yaw: -0.3 },
  puppy: { pos: new THREE.Vector3(9.25, 0.04, -1.25), yaw: -1.46 },
  frog: { pos: new THREE.Vector3(8.4, 0.04, -3.95), yaw: -0.52 }
};

function eyes(g: THREE.Object3D, y: number, z: number, sep: number, size = 0.028): void {
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1f2937 }));
    w.position.set(s * sep, y, z);
    w.scale.set(1, 1.15, 0.6);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(size * 0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hl.position.set(s * sep + size * 0.3, y + size * 0.4, z + size * 0.5);
    g.add(w, hl);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(size * 0.9, 10, 6), M(0xfda4af, 0.6));
    blush.scale.set(1.2, 0.6, 0.3);
    blush.position.set(s * (sep + size * 1.4), y - size * 1.5, z - size * 0.3);
    g.add(blush);
  }
}

function buildFriend(id: FriendId): Friend {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  let tail: THREE.Object3D | undefined;
  let wave: THREE.Object3D | undefined;
  const sph = (r: number, col: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), M(col, 0.55));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); body.add(m); return m;
  };
  if (id === "bunny") {
    const c = 0xfff7ed, pink = 0xfbcfe8;
    sph(0.17, c, 0, 0.18, 0, 1, 1.05, 0.95);
    sph(0.15, c, 0, 0.44, 0.02);
    for (const s of [-1, 1]) {
      const ear = sph(0.05, c, s * 0.06, 0.66, 0, 0.8, 2.6, 0.6); ear.rotation.z = -s * 0.15;
      const inner = sph(0.03, pink, s * 0.06, 0.66, 0.025, 0.7, 2.2, 0.3); inner.rotation.z = -s * 0.15;
      sph(0.045, c, s * 0.1, 0.03, 0.08, 1, 0.6, 1.3);
    }
    tail = sph(0.06, 0xffffff, 0, 0.14, -0.17);
    wave = sph(0.04, c, 0.15, 0.24, 0.05);
    sph(0.018, 0xf472b6, 0, 0.42, 0.155);
    eyes(body, 0.47, 0.13, 0.055);
  } else if (id === "kitten") {
    const c = 0xfdba74, cream = 0xfff7ed;
    sph(0.16, c, 0, 0.17, 0, 1, 1.05, 0.95);
    sph(0.1, cream, 0, 0.17, 0.08, 1, 1.1, 0.7);
    sph(0.15, c, 0, 0.42, 0.02, 1.08, 0.95, 1);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 12), M(c, 0.55));
      ear.position.set(s * 0.085, 0.56, 0.0); ear.rotation.z = -s * 0.3; body.add(ear);
      const inn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 10), M(0xfbcfe8, 0.6));
      inn.position.set(s * 0.085, 0.55, 0.025); inn.rotation.z = -s * 0.3; body.add(inn);
      sph(0.045, cream, s * 0.08, 0.03, 0.08, 1, 0.6, 1.3);
    }
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 18, Math.PI), M(c, 0.55));
    t.position.set(0, 0.2, -0.17); t.rotation.y = Math.PI / 2; body.add(t); tail = t;
    wave = sph(0.04, cream, 0.14, 0.24, 0.05);
    sph(0.016, 0xf472b6, 0, 0.4, 0.155);
    eyes(body, 0.44, 0.13, 0.055);
  } else if (id === "puppy") {
    const c = 0xd6a06b, cream = 0xfff1dc;
    sph(0.17, c, 0, 0.18, 0, 1, 1, 1.05);
    sph(0.1, cream, 0, 0.18, 0.09, 1, 1.1, 0.7);
    sph(0.155, c, 0, 0.44, 0.02);
    sph(0.07, cream, 0, 0.4, 0.12, 1.1, 0.8, 0.8);
    sph(0.025, 0x3f2a1d, 0, 0.42, 0.18);
    for (const s of [-1, 1]) {
      const ear = sph(0.055, 0x92643a, s * 0.15, 0.44, 0, 0.6, 1.6, 0.9); ear.rotation.z = s * 0.25;
      sph(0.045, cream, s * 0.09, 0.03, 0.09, 1, 0.6, 1.3);
    }
    const tl = new THREE.Group(); tl.position.set(0, 0.22, -0.17);
    const tm = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M(c, 0.55)); tm.scale.set(1, 2.4, 1); tm.position.y = 0.06; tl.add(tm);
    tl.rotation.x = -0.5; body.add(tl); tail = tl;
    wave = sph(0.042, cream, 0.15, 0.25, 0.05);
    eyes(body, 0.48, 0.13, 0.06);
  } else {
    const c = 0x6ee7b7, belly = 0xd1fae5;
    sph(0.18, c, 0, 0.16, 0, 1.1, 0.85, 1);
    sph(0.12, belly, 0, 0.15, 0.08, 1, 0.9, 0.7);
    sph(0.16, c, 0, 0.36, 0.02, 1.15, 0.85, 1);
    for (const s of [-1, 1]) {
      sph(0.065, c, s * 0.09, 0.47, 0.03);
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M(0xffffff, 0.3));
      w.position.set(s * 0.09, 0.48, 0.06); body.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1f2937 }));
      p.position.set(s * 0.09, 0.48, 0.105); body.add(p);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      hl.position.set(s * 0.09 + 0.01, 0.495, 0.13); body.add(hl);
      sph(0.05, c, s * 0.13, 0.03, 0.06, 1.3, 0.5, 1.4);
      const bl = sph(0.03, 0xfda4af, s * 0.13, 0.33, 0.12, 1.2, 0.6, 0.3); void bl;
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: 0x065f46 }));
    smile.rotation.z = Math.PI; smile.position.set(0, 0.34, 0.165); body.add(smile);
    wave = sph(0.04, c, 0.17, 0.2, 0.05);
  }
  const sp = FRIEND_SPOTS[id];
  g.position.copy(sp.pos);
  g.rotation.y = sp.yaw;
  g.scale.setScalar(1.15);
  finish(g);
  tagAll(g, "shop_friend_" + id);
  return { id, g, body, home: sp.pos.clone(), baseYaw: sp.yaw, hop: 0, tail, wave, near: false, phase: Math.random() * 6 };
}

/** Joyful hop + wave for a friend. */
export function friendReact(id: FriendId): THREE.Vector3 | null {
  const f = friends.find((x) => x.id === id);
  if (!f) return null;
  f.hop = 1;
  return f.g.position.clone().add(SHOP_OFFSET).add(new THREE.Vector3(0, 0.7, 0));
}

/** Per-frame idle animation; returns a friend id that the axolotl just walked close to. */
export function updateShop(dt: number, elapsed: number, axoWorld: THREE.Vector3): FriendId | null {
  const axo = axoWorld.clone().sub(SHOP_OFFSET);
  let greeted: FriendId | null = null;
  for (const f of friends) {
    const t = elapsed + f.phase;
    // gentle strolling sway around its home spot
    f.g.position.x = f.home.x + Math.sin(t * 0.45) * 0.08;
    f.g.position.z = f.home.z + Math.cos(t * 0.38) * 0.05;
    const dx = axo.x - f.g.position.x, dz = axo.z - f.g.position.z;
    const d = Math.hypot(dx, dz);
    const near = d < 1.05;
    if (near && !f.near) { f.hop = 1; greeted = f.id; }
    f.near = near;
    const targetYaw = near ? Math.atan2(dx, dz) : f.baseYaw + Math.sin(t * 0.3) * 0.5;
    let diff = targetYaw - f.g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    f.g.rotation.y += diff * Math.min(1, dt * 6);
    f.hop = Math.max(0, f.hop - dt * 1.6);
    const hopY = f.hop > 0 ? Math.abs(Math.sin(f.hop * Math.PI * 2)) * 0.16 : 0;
    f.body.position.y = Math.abs(Math.sin(t * 2.2)) * 0.025 + hopY;
    f.body.scale.set(1, 1 + Math.sin(t * 2.2) * 0.02, 1);
    if (f.tail) f.tail.rotation.z = Math.sin(t * (f.id === "puppy" ? 12 : 3)) * (f.id === "puppy" ? 0.6 : 0.25);
    if (f.wave) f.wave.position.y = 0.24 + (f.hop > 0 || near ? Math.abs(Math.sin(t * 9)) * 0.12 : 0);
  }
  if (scanFlash) {
    scanT = Math.max(0, scanT - dt);
    (scanFlash.material as THREE.MeshBasicMaterial).opacity = scanT > 0 ? 0.35 + Math.abs(Math.sin(scanT * 30)) * 0.5 : 0.15;
  }
  if (beltItems) beltItems.children.forEach((c, i) => (c.position.y = Math.abs(Math.sin(elapsed * 3 + i)) * 0.01));
  return greeted;
}

// ---------- Basket & checkout ----------
let basketGroup: THREE.Group | null = null;
let beltItems: THREE.Group | null = null;
let scanFlash: THREE.Mesh | null = null;
let scanT = 0;
const basketKinds: ShopItemKind[] = [];
export const CHECKOUT_POS = new THREE.Vector3(9.15, 0.04, -2.7).add(SHOP_OFFSET);

export function basketCount(): number { return basketKinds.length; }

export function addToBasket(kind: ShopItemKind): number {
  basketKinds.push(kind);
  if (basketGroup) {
    const n = basketKinds.length - 1;
    if (n < 9) {
      const it = makeShopItem(kind);
      it.scale.setScalar(0.85);
      it.position.set(-0.08 + (n % 3) * 0.08, 0.05 + Math.floor(n / 3) * 0.04, -0.05 + ((n * 7) % 3) * 0.05);
      tagAll(it, "shop_checkout");
      basketGroup.add(it);
    }
  }
  return basketKinds.length;
}

/** Scan everything: moves goods onto the belt, flashes the scanner. Returns how many were scanned. */
export function checkoutBasket(): number {
  const n = basketKinds.length;
  scanT = 1.2;
  if (basketGroup && beltItems) {
    while (beltItems.children.length) beltItems.remove(beltItems.children[0]);
    basketKinds.slice(-5).forEach((k, i) => {
      const it = makeShopItem(k);
      it.position.set(0, 0, -0.5 + i * 0.16);
      tagAll(it, "shop_checkout");
      beltItems!.add(it);
    });
    basketGroup.children.slice(1).forEach((c) => basketGroup!.remove(c));
  }
  basketKinds.length = 0;
  return n;
}

function buildShelfUnit(w: number, h: number, d: number, frame: number, levels: number[], doubleSided: boolean): THREE.Group {
  const g = new THREE.Group();
  const wood = M(frame, 0.55);
  g.add(rb(w, h, 0.05, M(0xfce7f3, 0.6), 0, h / 2, doubleSided ? 0 : -d / 2 + 0.025, 0.02));
  for (const sx of [-w / 2, w / 2]) g.add(rb(0.06, h, d, wood, sx, h / 2, 0, 0.025));
  for (const ly of levels) g.add(rb(w, 0.05, d, wood, 0, ly, 0, 0.02));
  g.add(rb(w + 0.06, 0.06, d + 0.04, wood, 0, h, 0, 0.025));
  return g;
}

function stockRow(parent: THREE.Group, kinds: ShopItemKind[], y: number, z: number, w: number, faceBack = false): void {
  const n = kinds.length;
  kinds.forEach((k, i) => {
    const it = makeShopItem(k);
    it.position.set(-w / 2 + (w / n) * (i + 0.5), y + 0.025, z);
    if (faceBack) it.rotation.y = Math.PI;
    tagAll(it, "shop_item_" + k);
    parent.add(it);
  });
}

function buildCooler(): THREE.Group {
  const g = new THREE.Group();
  const W = 1.25, H = 1.85, D = 0.55;
  // open-front shell (back, sides, top, base) so goods are visible through the glass
  const shell = M(0xbfdbfe, 0.45);
  g.add(rb(W, H, 0.06, shell, 0, H / 2, -D / 2 + 0.03, 0.03));
  for (const s of [-1, 1]) g.add(rb(0.06, H, D, shell, s * (W / 2 - 0.03), H / 2, 0, 0.03));
  g.add(rb(W, 0.08, D, shell, 0, H - 0.04, 0, 0.03));
  g.add(rb(W, 0.12, D, shell, 0, 0.06, 0, 0.03));
  g.add(rb(W + 0.04, 0.22, D + 0.04, 0x60a5fa, 0, H + 0.08, 0, 0.05));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2), new THREE.MeshBasicMaterial({ map: makeSignTexture(["❄️ Vitrínka", "Cooler"]), transparent: true }));
  sign.position.set(0, H + 0.08, D / 2 + 0.035); sign.userData.noContour = true; g.add(sign);
  // dark-ish interior so goods pop
  const inner = rb(W - 0.14, H - 0.2, 0.02, 0xf0f9ff, 0, H / 2, -D / 2 + 0.07, 0.008);
  g.add(inner);
  const levels = [0.22, 0.62, 1.02, 1.42];
  for (const ly of levels) g.add(rb(W - 0.12, 0.03, D - 0.12, M(0xffffff, 0.2, { transparent: true, opacity: 0.85 }), 0, ly, 0.0, 0.01));
  const rows: ShopItemKind[][] = [["milk", "milk", "juice", "juice", "milk"], ["smoothie", "juice", "smoothie", "juice", "smoothie"], ["icecream", "icecream", "pastry", "icecream"], ["juice", "smoothie", "milk", "juice", "smoothie"]];
  rows.forEach((r, i) => stockRow(g, r, levels[i], 0.02, W - 0.25));
  // translucent glass doors with handles
  for (const s of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.06, H - 0.18, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false }));
    door.position.set(s * (W / 4), H / 2, D / 2 + 0.01);
    door.userData.noContour = true;
    g.add(door);
    g.add(rb(0.03, 0.4, 0.04, 0xffffff, s * 0.06, H / 2 + 0.1, D / 2 + 0.04, 0.012));
    g.add(rb(0.04, H - 0.14, 0.05, 0x93c5fd, s * (W / 2 - 0.02), H / 2, D / 2, 0.015));
  }
  g.add(rb(W, 0.06, 0.06, 0x93c5fd, 0, 0.1, D / 2, 0.02));
  g.add(rb(W, 0.06, 0.06, 0x93c5fd, 0, H - 0.08, D / 2, 0.02));
  const light = new THREE.PointLight(0xe0f2fe, 0.5, 1.6);
  light.position.set(0, H - 0.3, 0.1);
  g.add(light);
  return g;
}

function buildCheckout(): THREE.Group {
  const g = new THREE.Group();
  // local: counter runs along x, customer side is +z
  g.add(rb(1.55, 0.78, 0.6, 0xf9a8d4, 0, 0.39, 0, 0.07));
  for (let i = 0; i < 5; i++) g.add(rb(0.24, 0.55, 0.02, i % 2 ? 0xfbcfe8 : 0xfce7f3, -0.6 + i * 0.3, 0.4, 0.305, 0.02));
  g.add(rb(1.62, 0.06, 0.66, 0xfff7ed, 0, 0.81, 0, 0.03));
  // conveyor belt
  const belt = rb(0.82, 0.05, 0.36, 0x475569, -0.32, 0.86, 0.06, 0.02);
  g.add(belt);
  for (let i = 0; i < 6; i++) g.add(rb(0.012, 0.052, 0.34, 0x64748b, -0.68 + i * 0.14, 0.862, 0.06, 0.004));
  for (const s of [-1, 1]) g.add(rb(0.86, 0.05, 0.03, 0xfde68a, -0.32, 0.88, 0.06 + s * 0.19, 0.012));
  beltItems = new THREE.Group();
  beltItems.position.set(-0.32, 0.885, 0.06);
  beltItems.rotation.y = Math.PI / 2;
  g.add(beltItems);
  // scanner window with glow
  g.add(rb(0.26, 0.04, 0.26, 0x334155, 0.28, 0.85, 0.06, 0.02));
  scanFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.15 }));
  scanFlash.rotation.x = -Math.PI / 2; scanFlash.position.set(0.28, 0.875, 0.06); scanFlash.userData.noContour = true;
  g.add(scanFlash);
  // cash register
  const reg = new THREE.Group(); reg.position.set(0.55, 0.84, -0.12);
  reg.add(rb(0.38, 0.16, 0.3, 0xa78bfa, 0, 0.08, 0, 0.04));
  const keys = [0xf472b6, 0xfde047, 0x4ade80, 0x60a5fa, 0xfb923c, 0xffffff];
  keys.forEach((k, i) => reg.add(rb(0.07, 0.03, 0.06, k, -0.1 + (i % 3) * 0.1, 0.17, 0.03 + Math.floor(i / 3) * 0.08 - 0.04, 0.012)));
  const scr = rb(0.26, 0.15, 0.04, 0x1e293b, 0, 0.3, -0.12, 0.02); scr.rotation.x = -0.25; reg.add(scr);
  const scrGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ color: 0x86efac }));
  scrGlow.position.set(0, 0.302, -0.095); scrGlow.rotation.x = -0.25; scrGlow.userData.noContour = true; reg.add(scrGlow);
  reg.add(rb(0.04, 0.12, 0.04, 0xa78bfa, 0, 0.22, -0.12, 0.01));
  g.add(reg);
  // pastel basket at the counter
  basketGroup = new THREE.Group(); basketGroup.position.set(-0.55, 0.84, -0.08);
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.13, 20, 1, true), M(0xf9a8d4, 0.6, { side: THREE.DoubleSide }));
  bk.position.y = 0.065;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), M(0xf9a8d4, 0.6)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.005;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 24, Math.PI), M(0xc084fc, 0.4)); handle.position.y = 0.13;
  const bkG = new THREE.Group(); bkG.add(bk, bottom, handle);
  basketGroup.add(bkG);
  g.add(basketGroup);
  // little lollipop stand + bell
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xfacc15, 0.25, { metalness: 0.4 }));
  bell.position.set(0.72, 0.84, 0.2); g.add(bell);
  return g;
}

export function buildShop(root: THREE.Group): void {
  friends.length = 0;
  basketKinds.length = 0;
  // Glass-door cooler against the back wall, facing straight forward (+Z)
  const cooler = buildCooler();
  cooler.position.set(6.3, 0.04, -4.52);
  finish(cooler, "shop_cooler");
  root.add(cooler);

  // Back-wall grocery shelf
  const back = buildShelfUnit(1.5, 1.55, 0.42, 0xf7d6b4, [0.1, 0.5, 0.9, 1.3], false);
  stockRow(back, ["chips", "chips", "juice", "chips", "juice"], 0.1, 0.03, 1.3);
  stockRow(back, ["pastry", "pastry", "pastry", "pastry"], 0.5, 0.03, 1.3);
  stockRow(back, ["milk", "juice", "milk", "juice", "milk"], 0.9, 0.03, 1.3);
  stockRow(back, ["teddy", "ball", "teddy", "ball"], 1.3, 0.03, 1.3);
  back.position.set(7.85, 0.04, -4.58);
  finish(back, "shop_snacks");
  root.add(back);

  // Free-standing double-sided island shelf in the middle (walk all the way round it!)
  const island = buildShelfUnit(1.25, 1.0, 0.48, 0xc4b5fd, [0.08, 0.5], true);
  stockRow(island, ["apple", "banana", "apple", "banana"], 1.03, 0.12, 1.1);
  stockRow(island, ["teddy", "ball", "teddy"], 0.5, 0.12, 1.1);
  stockRow(island, ["chips", "juice", "chips", "juice"], 0.08, 0.12, 1.1);
  stockRow(island, ["banana", "apple", "banana", "apple"], 1.03, -0.12, 1.1, true);
  stockRow(island, ["ball", "teddy", "ball"], 0.5, -0.12, 1.1, true);
  stockRow(island, ["pastry", "milk", "pastry", "milk"], 0.08, -0.12, 1.1, true);
  island.position.set(7.2, 0.04, -2.75);
  finish(island, "shop_toys");
  root.add(island);

  // Fruit crate stand by the west side
  const crates = new THREE.Group();
  const crateRow: [number, ShopItemKind][] = [[-0.33, "apple"], [0.0, "banana"], [0.33, "apple"]];
  for (const [cz, k] of crateRow) {
    const c = rb(0.42, 0.32, 0.3, 0xe7b98a, 0, 0.36, cz, 0.03);
    c.rotation.z = 0.0; crates.add(c);
    crates.add(rb(0.44, 0.04, 0.32, 0xd69e6b, 0, 0.53, cz, 0.01));
    for (let i = 0; i < 6; i++) {
      const it = makeShopItem(k);
      it.position.set(-0.12 + (i % 3) * 0.12, 0.5, cz - 0.06 + Math.floor(i / 3) * 0.12);
      tagAll(it, "shop_item_" + k);
      crates.add(it);
    }
  }
  crates.add(rb(0.5, 0.2, 1.05, 0xf9a8d4, 0, 0.1, 0, 0.04));
  crates.position.set(5.8, 0.04, -2.35);
  finish(crates, "shop_item_apple");
  root.add(crates);

  // Checkout counter on the east side facing into the shop (west)
  const co = buildCheckout();
  co.position.copy(CHECKOUT_POS).sub(SHOP_OFFSET);
  co.rotation.y = -Math.PI / 2;
  finish(co, "shop_checkout");
  root.add(co);

  // Welcome sign on the back wall
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.5), new THREE.MeshBasicMaterial({ map: makeSignTexture(["🛒 Axo Obchůdek", "Axo Corner Shop"]), transparent: true }));
  sign.position.set(8.9, 1.62, -4.79);
  sign.userData.noContour = true;
  root.add(sign);

  // Four animal friends
  (["bunny", "kitten", "puppy", "frog"] as FriendId[]).forEach((id) => {
    const f = buildFriend(id);
    friends.push(f);
    root.add(f.g);
  });
}
