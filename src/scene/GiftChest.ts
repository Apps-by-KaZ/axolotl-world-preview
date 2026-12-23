import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Medium pastel wooden treasure chest (Truhla na dárky) with a hinged lid and a peek group for mini gift previews. */
export const CHEST_POS = new THREE.Vector3(1.05, 0.04, -4.58);
export const CHEST_SPOT = new THREE.Vector3(1.68, 0.04, -4.0);

export function buildGiftChest(): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(CHEST_POS);
  const W = 0.74, D = 0.46, H = 0.4;
  const wood = new THREE.MeshStandardMaterial({ color: 0xf5c9a0, roughness: 0.55 });
  const band = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.7 });
  const inner = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.8 });
  const tag = (m: THREE.Object3D) => m.traverse((c) => { c.userData.interact = "gift_chest"; });

  // Hollow body: floor + 4 walls so the gifts can peek out
  const t = 0.06;
  const parts: [number, number, number, number, number, number][] = [
    [W, t, D, 0, t / 2, 0], [W, H, t, 0, H / 2, -D / 2 + t / 2], [W, H, t, 0, H / 2, D / 2 - t / 2],
    [t, H, D, -W / 2 + t / 2, H / 2, 0], [t, H, D, W / 2 - t / 2, H / 2, 0]
  ];
  for (const [w, h, d, x, y, z] of parts) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.022), wood);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  const lining = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t, 0.01, D - 2 * t), inner);
  lining.position.y = t + 0.006; g.add(lining);
  // Pink bands & little feet
  for (const x of [-0.22, 0.22]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.07, H + 0.01, D + 0.02, 1, 0.02), band);
    b.position.set(x, H / 2, 0); g.add(b);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), band);
    f.position.set(sx * (W / 2 - 0.06), 0.0, sz * (D / 2 - 0.06)); f.scale.y = 0.6; g.add(f);
  }
  g.children.forEach((c) => { c.position.y += 0.03; });

  // Lid pivots on the back top edge
  const lid = new THREE.Group();
  lid.position.set(0, H + 0.03, -D / 2);
  const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, W, 24, 1, false, 0, Math.PI), wood);
  lidTop.rotation.z = Math.PI / 2; lidTop.rotation.x = 0; lidTop.scale.set(0.55, 1, 1);
  lidTop.rotation.set(0, 0, Math.PI / 2);
  lidTop.position.set(0, 0, D / 2);
  lidTop.castShadow = true;
  const lidBase = new THREE.Mesh(new RoundedBoxGeometry(W + 0.02, 0.05, D + 0.02, 1, 0.02), wood);
  lidBase.position.set(0, 0.02, D / 2);
  lid.add(lidTop, lidBase);
  for (const x of [-0.22, 0.22]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.012, D / 2 + 0.012, 0.075, 24, 1, false, 0, Math.PI), band);
    b.rotation.set(0, 0, Math.PI / 2); b.scale.set(0.57, 1, 1); b.position.set(x, 0, D / 2); lid.add(b);
  }
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.1, 0.04, 1, 0.02), gold);
  lock.position.set(0, -0.02, D + 0.02); lid.add(lock);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), band);
  heart.position.set(0, -0.02, D + 0.045); lid.add(heart);
  g.add(lid);

  const peek = new THREE.Group();
  peek.position.set(0, 0.1, 0);
  g.add(peek);
  tag(g);
  g.userData.lid = lid;
  g.userData.peek = peek;
  return g;
}
