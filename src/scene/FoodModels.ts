import * as THREE from "three";

export type FoodKind = "worm" | "melon" | "banana" | "spaghetti" | "pastry";

/** Custom sculpted tube whose radius can vary along the curve and around it (smooth tapered food shapes). */
export function taperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  tubular: number,
  radial: number,
  radiusAt: (t: number, a: number) => number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const r = radiusAt(t, a);
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(p.x + r * (c * N.x + s * B.x), p.y + r * (c * N.y + s * B.y), p.z + r * (c * N.z + s * B.z));
      uv.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const mat = (color: number, roughness = 0.5, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

/** Gently curved realistic banana with tapered tips, soft ridges, brown stem and dark bottom tip. Bottom rests on y=0. */
function buildBanana(): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.085, 0.065),
    new THREE.Vector3(-0.1, 0.055, 0.0),
    new THREE.Vector3(0, 0.046, -0.026),
    new THREE.Vector3(0.1, 0.055, 0.0),
    new THREE.Vector3(0.165, 0.08, 0.06)
  ]);
  const geo = taperedTube(curve, 48, 14, (t, a) => {
    const taper = Math.pow(Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0, 1)), 0.55);
    return Math.max(0.004, 0.043 * taper * (1 + 0.065 * Math.cos(5 * a)));
  });
  const peel = new THREE.Mesh(geo, mat(0xf7d548, 0.48));
  g.add(peel);
  // Brown stem at the top end
  const end = curve.getPointAt(1);
  const tan = curve.getTangentAt(1);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.055, 8), mat(0x7c5a2a, 0.7));
  stem.position.copy(end).addScaledVector(tan, 0.022);
  stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(stem);
  const stemCap = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), mat(0x5b3d1c, 0.7));
  stemCap.position.copy(end).addScaledVector(tan, 0.05);
  g.add(stemCap);
  // Little dark bottom tip
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), mat(0x3f2d1a, 0.7));
  tip.position.copy(curve.getPointAt(0));
  g.add(tip);
  return g;
}

/** Juicy watermelon slice lying flat: dark green rind, thin white pith, red flesh with black seeds embedded IN the flesh top. */
function buildMelon(): THREE.Group {
  const g = new THREE.Group();
  const R = 0.2;
  const a0 = Math.PI / 2 - 0.62;
  const a1 = Math.PI / 2 + 0.62;
  const apexY = -R * 0.6;
  const depth = 0.05;
  const bevel = 0.01;
  const ext = { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.008, bevelSegments: 3, curveSegments: 18 };
  const sector = (r: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, apexY);
    s.absarc(0, apexY, r, a0, a1, false);
    s.lineTo(0, apexY);
    return s;
  };
  const band = (r0: number, r1: number) => {
    const s = new THREE.Shape();
    s.absarc(0, apexY, r1, a0, a1, false);
    s.absarc(0, apexY, r0, a1, a0, true);
    s.closePath();
    return s;
  };
  const parts: [THREE.Shape, number, number][] = [
    [sector(R * 0.84), 0xf43f5e, 0],
    [band(R * 0.84, R * 0.9), 0xf8fafc, -0.003],
    [band(R * 0.9, R), 0x166534, -0.006]
  ];
  for (const [shape, color, dy] of parts) {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, ext), mat(color, color === 0xf43f5e ? 0.38 : 0.5));
    m.rotation.x = -Math.PI / 2;
    m.position.y = bevel + dy;
    g.add(m);
  }
  // Seeds sit half-embedded right on the flesh top surface (never floating!)
  const topY = depth + 2 * bevel;
  const seedMat = mat(0x111827, 0.3);
  const seedGeo = new THREE.SphereGeometry(0.011, 10, 8);
  const seeds: [number, number][] = [
    [0.42, -0.32], [0.42, 0.0], [0.42, 0.32], [0.62, -0.42], [0.62, -0.14], [0.62, 0.14], [0.62, 0.42]
  ];
  for (const [rf, da] of seeds) {
    const phi = Math.PI / 2 + da;
    const sx = Math.cos(phi) * R * rf;
    const sy = Math.sin(phi) * R * rf + apexY;
    const seed = new THREE.Mesh(seedGeo, seedMat);
    seed.scale.set(0.8, 0.45, 1.5);
    seed.position.set(sx, topY - 0.002, -sy);
    seed.rotation.y = -da;
    g.add(seed);
  }
  return g;
}

/** Cute segmented pink-peach garden earthworm in a gentle S-curve along the ground, tiny eyes & smile. */
function buildWorm(): THREE.Group {
  const g = new THREE.Group();
  const r0 = 0.024;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, r0, 0.03),
    new THREE.Vector3(-0.1, r0, -0.04),
    new THREE.Vector3(-0.02, r0, 0.0),
    new THREE.Vector3(0.06, r0, 0.045),
    new THREE.Vector3(0.13, r0 + 0.004, 0.0),
    new THREE.Vector3(0.17, r0 + 0.02, -0.025)
  ]);
  const geo = taperedTube(curve, 80, 12, (t) => {
    const tail = Math.min(1, Math.pow(t / 0.14, 0.6));
    const head = Math.min(1, Math.pow((1 - t) / 0.05, 0.45));
    const seg = 1 + 0.09 * Math.cos(t * Math.PI * 2 * 15);
    const saddle = t > 0.62 && t < 0.72 ? 1.1 : 1;
    return Math.max(0.003, r0 * tail * head * seg * saddle);
  });
  g.add(new THREE.Mesh(geo, mat(0xf4a5a0, 0.42)));
  // Slightly darker saddle band
  const sCurve = new THREE.CatmullRomCurve3([0.62, 0.65, 0.68, 0.72].map((t) => curve.getPointAt(t)));
  g.add(new THREE.Mesh(taperedTube(sCurve, 10, 12, () => r0 * 1.12), mat(0xe58a8f, 0.45)));
  // Tiny face at head end
  const t = 0.955;
  const p = curve.getPointAt(t);
  const tan = curve.getTangentAt(t);
  const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), eyeMat);
    eye.position.copy(p).addScaledVector(side, s * 0.009).add(new THREE.Vector3(0, 0.017, 0)).addScaledVector(tan, 0.004);
    g.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0016, 6, 10, Math.PI), eyeMat);
  const hp = curve.getPointAt(0.99);
  smile.position.copy(hp).addScaledVector(tan, 0.012).add(new THREE.Vector3(0, 0.004, 0));
  smile.lookAt(smile.position.clone().add(tan));
  smile.rotateZ(Math.PI);
  g.add(smile);
  return g;
}

function buildPlate(radius: number, color = 0xffffff): THREE.Mesh {
  const geo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius * 0.62, 0),
      new THREE.Vector2(radius * 0.95, radius * 0.11),
      new THREE.Vector2(radius, radius * 0.14),
      new THREE.Vector2(radius * 0.92, radius * 0.15),
      new THREE.Vector2(radius * 0.6, radius * 0.06),
      new THREE.Vector2(0, radius * 0.06)
    ],
    28
  );
  return new THREE.Mesh(geo, mat(color, 0.25));
}

/** Cute plate of spaghetti: swirled noodle nest, tomato sauce, two meatballs and a basil leaf. */
function buildSpaghetti(): THREE.Group {
  const g = new THREE.Group();
  const plate = buildPlate(0.16, 0xfdf2f8);
  g.add(plate);
  const base = 0.16 * 0.06;
  const noodleMat = mat(0xf6d77a, 0.45);
  const loops = 9;
  for (let k = 0; k < loops; k++) {
    const h = (k / loops) * 0.07;
    const rr = 0.115 * Math.sqrt(Math.max(0.05, 1 - Math.pow(h / 0.075, 2)));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + k * 0.7;
      const r = rr * (1 + 0.12 * Math.sin(3 * a + k));
      pts.push(new THREE.Vector3(Math.cos(a) * r, base + 0.008 + h + 0.006 * Math.sin(5 * a + k), Math.sin(a) * r));
    }
    const c = new THREE.CatmullRomCurve3(pts, true);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 48, 0.0075, 5, true), noodleMat));
  }
  const fill = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), noodleMat);
  fill.scale.set(1, 0.7, 1);
  fill.position.y = base;
  g.add(fill);
  const sauce = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 10), mat(0xdc2626, 0.35));
  sauce.scale.set(1, 0.38, 1);
  sauce.position.y = base + 0.07;
  g.add(sauce);
  for (const [mx, mz] of [[-0.022, 0.01], [0.024, -0.008]]) {
    const mb = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), mat(0x8b4a2b, 0.6));
    mb.position.set(mx, base + 0.088, mz);
    g.add(mb);
  }
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 6), mat(0x22c55e, 0.45));
  leaf.scale.set(1.5, 0.3, 0.8);
  leaf.position.set(0.004, base + 0.104, 0.024);
  g.add(leaf);
  return g;
}

/** One round Czech-style kolacek: soft golden dough bun with a raised rim, fruit filling and sugar crumbs. */
export function buildKolacek(filling: number): THREE.Group {
  const g = new THREE.Group();
  const dough = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.062, 0),
      new THREE.Vector2(0.076, 0.012),
      new THREE.Vector2(0.079, 0.026),
      new THREE.Vector2(0.071, 0.037),
      new THREE.Vector2(0.055, 0.038),
      new THREE.Vector2(0.047, 0.031),
      new THREE.Vector2(0, 0.028)
    ],
    24
  );
  g.add(new THREE.Mesh(dough, mat(0xe2a85c, 0.55)));
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.008, 20), mat(filling, 0.35));
  fill.position.y = 0.031;
  g.add(fill);
  const crumbMat = mat(0xfff7e0, 0.7);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 5), crumbMat);
    c.position.set(Math.cos(a) * 0.064, 0.034, Math.sin(a) * 0.064);
    g.add(c);
  }
  return g;
}

function buildPastryPlate(): THREE.Group {
  const g = new THREE.Group();
  g.add(buildPlate(0.17, 0xfef3c7));
  const top = 0.17 * 0.06;
  const fills = [0x7e22ce, 0xf59e0b, 0xfef3c7];
  fills.forEach((f, i) => {
    const k = buildKolacek(f);
    const a = (i / 3) * Math.PI * 2 + 0.4;
    k.position.set(Math.cos(a) * 0.055, top, Math.sin(a) * 0.055);
    k.scale.setScalar(0.82);
    g.add(k);
  });
  return g;
}

/** Builds a smooth sculpted food model; its bottom rests exactly on y = 0. */
export function buildFood(kind: FoodKind, single = false): THREE.Group {
  let g: THREE.Group;
  if (kind === "banana") g = buildBanana();
  else if (kind === "melon") g = buildMelon();
  else if (kind === "worm") g = buildWorm();
  else if (kind === "spaghetti") g = buildSpaghetti();
  else g = single ? buildKolacek(0x7e22ce) : buildPastryPlate();
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
