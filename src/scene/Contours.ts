import * as THREE from "three";

/**
 * Ensures solid 3D meshes receive soft cast shadows.
 * All storybook outlines are now rendered cleanly & uniformly by ScreenSpaceOutlinePass
 * (Depth + View-Space Normal Sobel/Roberts-Cross post-processing), with ZERO jagged BackSide hulls!
 */
export function addSoftContours(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material;
    if ((mat as THREE.MeshBasicMaterial).transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.92) return;
    if (o.userData.noContour) return;
    m.receiveShadow = true;
  });
}
