import * as THREE from "three";

const hullMat = new THREE.MeshBasicMaterial({
  color: 0x7a5c72,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.16,
  depthWrite: false
});

const SMOOTH_HERO = new Set([
  "SphereGeometry",
  "CapsuleGeometry",
  "LatheGeometry",
  "TorusGeometry"
]);

/**
 * Ultra-subtle warm soft rim contours on rounded hero props ONLY.
 * Zero harsh box-edge wireframes so every room feels silky, plush, and smooth.
 */
export function addSoftContours(root: THREE.Object3D): void {
  const targets: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow || o.userData.noContour) return;
    const mat = m.material as THREE.Material;
    if ((mat as THREE.MeshBasicMaterial).transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.92) return;
    targets.push(m);
  });
  for (const m of targets) {
    const type = m.geometry.type;
    if (SMOOTH_HERO.has(type)) {
      const hull = new THREE.Mesh(m.geometry, hullMat);
      hull.scale.setScalar(1.022);
      hull.userData.noContour = true;
      hull.raycast = () => {};
      m.add(hull);
    }
  }
}
