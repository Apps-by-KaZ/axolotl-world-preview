import * as THREE from "three";

const lineMat = new THREE.LineBasicMaterial({ color: 0x7a5a6e, transparent: true, opacity: 0.34 });
const hullMat = new THREE.MeshBasicMaterial({ color: 0x6b5568, side: THREE.BackSide, transparent: true, opacity: 0.32, depthWrite: true });
const ROUND = new Set(["SphereGeometry", "CapsuleGeometry", "CylinderGeometry", "TorusGeometry", "ConeGeometry"]);

/** Soft warm contours: edge lines on boxy pieces, thin inverted hull on rounded hero props. */
export function addSoftContours(root: THREE.Object3D): void {
  const targets: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow || o.userData.noContour) return;
    const mat = m.material as THREE.Material;
    if ((mat as THREE.MeshBasicMaterial).transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.95) return;
    targets.push(m);
  });
  for (const m of targets) {
    const type = m.geometry.type;
    if (type === "BoxGeometry") {
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), lineMat);
      lines.userData.noContour = true;
      m.add(lines);
    } else if (ROUND.has(type)) {
      const hull = new THREE.Mesh(m.geometry, hullMat);
      hull.scale.setScalar(1.03);
      hull.userData.noContour = true;
      hull.raycast = () => {};
      m.add(hull);
    }
  }
}
