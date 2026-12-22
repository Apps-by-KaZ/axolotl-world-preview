import * as THREE from "three";

function makeOutlineMaterial(width: number, colorHex = 0x4b3546, opacity = 0.80): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uWidth: { value: width },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      uniform float uWidth;
      void main() {
        vec3 extruded = position + normalize(normal) * uWidth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity);
      }
    `,
    side: THREE.BackSide,
    transparent: opacity < 0.99,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
}

const matThin = makeOutlineMaterial(0.014, 0x4c3647, 0.78);
const matMedium = makeOutlineMaterial(0.020, 0x4b3546, 0.82);
const matThick = makeOutlineMaterial(0.026, 0x4a3445, 0.74);

const SKIP_TYPES = new Set(["PlaneGeometry", "CircleGeometry", "RingGeometry"]);

/**
 * Crisp, clearly visible warm cocoa-plum storybook contours on EVERY solid 3D object
 * (axolotl, all outfits including white wedding dress, furniture, rugs, doors, wall trim,
 * sandbox, playhouse, slide, trees & bushes) so light pastel tones NEVER blend together!
 */
export function addSoftContours(root: THREE.Object3D): void {
  const targets: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.noContour) return;
    if (SKIP_TYPES.has(m.geometry.type)) return;
    if (!m.geometry.attributes.normal) return;
    const mat = m.material as THREE.Material;
    if ((mat as THREE.MeshBasicMaterial).transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.92) return;
    // Ensure solid objects also receive shadows for rich 3D depth!
    m.receiveShadow = true;
    targets.push(m);
  });

  for (const m of targets) {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere ? m.geometry.boundingSphere.radius : 0.4;
    // Skip huge sky domes or tiny detail specks (< 0.04m)
    if (r > 12 || r < 0.04) continue;

    const outlineMat = r < 0.25 ? matThin : r < 1.1 ? matMedium : matThick;
    const hull = new THREE.Mesh(m.geometry, outlineMat);
    hull.userData.noContour = true;
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.raycast = () => {};
    m.add(hull);
  }
}
