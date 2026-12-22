import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  AXOLOTL_COLORS,
  type AccessoryId,
  type AccessorySlot,
  type ColorId,
  type OutfitId
} from "../state/GameState";
import { makeFloralSundressTexture, makeSoftShadowTexture } from "./ProceduralTextures";

export type AxolotlMood =
  | "idle"
  | "walk"
  | "happy"
  | "chomp"
  | "sleep"
  | "dance"
  | "sing"
  | "wave"
  | "swim"
  | "twirl"
  | "dig";

function makeSparkleMoteTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.28, color);
  grad.addColorStop(0.65, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.moveTo(32, 6);
  ctx.quadraticCurveTo(34, 30, 58, 32);
  ctx.quadraticCurveTo(34, 34, 32, 58);
  ctx.quadraticCurveTo(30, 34, 6, 32);
  ctx.quadraticCurveTo(30, 30, 32, 6);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a gracefully pleated LatheGeometry skirt/dress with soft vertical fabric ripples. */
function makePleatedSkirtGeometry(
  profile: [number, number][],
  radialSegments = 48,
  pleatCount = 14,
  pleatDepth = 0.028
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const t = 1 - (y - minY) / span; // 0 at waist, 1 at hem
      const angle = Math.atan2(z, x);
      const ripple = Math.sin(angle * pleatCount) * pleatDepth * (t * t);
      const scale = (r + ripple) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Helper to sculpt a cute 3D ribbon bow (2 loops + knot + optional tails). */
function makeSculptedBow(color: number, scale = 1, withTails = false): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.34,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xffffff)
  });

  const loopGeo = new THREE.SphereGeometry(0.075, 18, 14);
  loopGeo.scale(1.35, 0.85, 0.65);
  const left = new THREE.Mesh(loopGeo, mat);
  left.position.set(-0.072, 0.005, 0);
  left.rotation.z = 0.22;
  left.castShadow = true;
  const right = new THREE.Mesh(loopGeo, mat);
  right.position.set(0.072, 0.005, 0);
  right.rotation.z = -0.22;
  right.castShadow = true;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), mat);
  knot.position.set(0, 0, 0.015);
  g.add(left, right, knot);

  if (withTails) {
    const tailGeo = new THREE.CapsuleGeometry(0.022, 0.11, 6, 10);
    for (const s of [-1, 1]) {
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.set(s * 0.042, -0.075, -0.005);
      tail.rotation.z = s * 0.32;
      g.add(tail);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

export class EggModel {
  readonly group = new THREE.Group();
  private eggMesh: THREE.Mesh;
  private eggMat: THREE.MeshPhysicalMaterial;
  private crackGroup = new THREE.Group();
  private ambientSparkles: { sprite: THREE.Sprite; basePos: THREE.Vector3; phase: number; speed: number; baseScale: number }[] = [];
  private wobbleTime = 0;

  constructor() {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 1.65),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.group.add(shadow);

    const nestMat = new THREE.MeshStandardMaterial({ color: 0xd9a87c, roughness: 0.85 });
    const nestRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 16, 36), nestMat);
    nestRing.rotation.x = Math.PI / 2;
    nestRing.position.y = 0.15;
    nestRing.castShadow = true;
    nestRing.receiveShadow = true;
    this.group.add(nestRing);

    const cushionMat = new THREE.MeshPhysicalMaterial({ color: 0xf7e6ee, roughness: 0.85, sheen: 0.4 });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.16, 28), cushionMat);
    cushion.position.y = 0.09;
    cushion.receiveShadow = true;
    this.group.add(cushion);

    const eggGeo = new THREE.SphereGeometry(0.46, 36, 32);
    eggGeo.scale(0.88, 1.16, 0.88);
    this.eggMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7c9dd,
      emissive: 0xe684a3,
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.9,
      transparent: true,
      opacity: 0.97
    });
    this.eggMesh = new THREE.Mesh(eggGeo, this.eggMat);
    this.eggMesh.position.y = 0.62;
    this.eggMesh.castShadow = true;
    this.eggMesh.userData.interact = "egg";
    this.group.add(this.eggMesh);

    const spotMat = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.25, clearcoat: 0.6 });
    const spotPositions: [number, number, number, number][] = [
      [0.24, 0.12, 0.28, 0.09],
      [-0.22, -0.05, 0.3, 0.08],
      [0.12, -0.2, 0.34, 0.07],
      [-0.18, 0.22, -0.24, 0.08]
    ];
    for (const [x, y, z, r] of spotPositions) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), spotMat);
      spot.position.set(x, y, z);
      spot.scale.set(1, 1, 0.45);
      spot.userData.interact = "egg";
      this.eggMesh.add(spot);
    }

    const crackMat = new THREE.MeshBasicMaterial({ color: 0x5c374c });
    for (let i = 0; i < 3; i++) {
      const crack = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.026, 0.03, 2, 0.008), crackMat);
      crack.position.set((i - 1) * 0.11, 0.06 + (i % 2) * 0.08, 0.4);
      crack.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
      crack.visible = false;
      this.crackGroup.add(crack);
    }
    this.eggMesh.add(this.crackGroup);

    const tints = ["rgba(255,232,163,0.9)", "rgba(255,196,225,0.9)", "rgba(186,230,253,0.9)"];
    const texs = tints.map((c) => makeSparkleMoteTexture(c));
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      const rad = 0.68 + (i % 3) * 0.18;
      const basePos = new THREE.Vector3(Math.cos(angle) * rad, 0.35 + (i % 4) * 0.18, Math.sin(angle) * rad);
      const mat = new THREE.SpriteMaterial({
        map: texs[i % texs.length],
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const sp = new THREE.Sprite(mat);
      const baseScale = 0.16 + (i % 3) * 0.04;
      sp.scale.set(baseScale, baseScale, 1);
      sp.position.copy(basePos);
      sp.userData.noContour = true;
      this.group.add(sp);
      this.ambientSparkles.push({ sprite: sp, basePos, phase: i * 1.15, speed: 1.3 + (i % 3) * 0.35, baseScale });
    }
  }

  triggerWobble(taps: number): void {
    this.wobbleTime = 0.65;
    this.crackGroup.children.forEach((child, idx) => {
      child.visible = idx < taps;
    });
  }

  update(dt: number, elapsed: number): void {
    this.eggMat.emissiveIntensity = 0.14 + Math.sin(elapsed * 3.0) * 0.07;

    for (const s of this.ambientSparkles) {
      const t = elapsed * s.speed + s.phase;
      s.sprite.position.set(
        s.basePos.x + Math.sin(t * 0.7) * 0.09,
        s.basePos.y + Math.sin(t) * 0.12,
        s.basePos.z + Math.cos(t * 0.6) * 0.09
      );
      const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1));
      (s.sprite.material as THREE.SpriteMaterial).opacity = twinkle;
      const sc = s.baseScale * (0.8 + 0.35 * Math.sin(t * 1.7));
      s.sprite.scale.set(sc, sc, 1);
    }

    if (this.wobbleTime > 0) {
      this.wobbleTime = Math.max(0, this.wobbleTime - dt);
      const decay = this.wobbleTime / 0.65;
      this.eggMesh.rotation.z = Math.sin(elapsed * 38) * 0.28 * decay;
      this.eggMesh.position.y = 0.62 + Math.abs(Math.sin(elapsed * 22)) * 0.12 * decay;
    } else {
      this.eggMesh.rotation.z = Math.sin(elapsed * 2.1) * 0.04;
      this.eggMesh.position.y = 0.62 + Math.sin(elapsed * 2.6) * 0.02;
    }
  }
}

interface AmbientSparkle {
  sprite: THREE.Sprite;
  basePos: THREE.Vector3;
  phase: number;
  speed: number;
  baseScale: number;
}

export class AxolotlModel {
  readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private tailGroup = new THREE.Group();
  private leftGills: THREE.Group[] = [];
  private rightGills: THREE.Group[] = [];
  private paws: THREE.Mesh[] = []; // [leftArm, rightArm, leftFoot, rightFoot]
  private eyelids: THREE.Mesh[] = [];

  private bodyMat: THREE.MeshPhysicalMaterial;
  private bellyMat: THREE.MeshPhysicalMaterial;
  private gillMat: THREE.MeshPhysicalMaterial;
  private finMat: THREE.MeshPhysicalMaterial;
  private irisRingMat: THREE.MeshStandardMaterial;

  private outfitMeshes = new Map<OutfitId, THREE.Object3D[]>();
  private accessoryMeshes = new Map<AccessoryId, THREE.Object3D>();
  private ambientSparkles: AmbientSparkle[] = [];

  private isRainbow = false;
  private targetScale = 0.84;
  private currentScale = 0.84;

  private blinkTimer = 3.0;
  private blinkDuration = 0;

  mood: AxolotlMood = "idle";
  private moodTimer = 0;
  private twirlProgress = 0;

  constructor() {
    // Soft grounded contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 1.32),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false, opacity: 0.72 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.userData.noContour = true;
    this.root.add(shadow);

    this.root.add(this.bodyPivot);

    // Velvety-glossy Pixar / Sanrio toy materials
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7a8c4,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      sheen: 0.42,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xfff5f8),
      envMapIntensity: 0.85
    });

    this.bellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe3ee,
      roughness: 0.46,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffffff)
    });

    this.gillMat = new THREE.MeshPhysicalMaterial({
      color: 0xf25c96,
      roughness: 0.3,
      clearcoat: 0.42,
      sheen: 0.4,
      envMapIntensity: 0.9
    });

    this.finMat = new THREE.MeshPhysicalMaterial({
      color: 0xf484a3,
      roughness: 0.22,
      clearcoat: 0.48,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    });

    this.irisRingMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.15,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.22
    });

    // =========================================================================
    // ADORABLE UPRIGHT CHIBI-PLUSHIE PEAR BODY (Sanrio / Animal Crossing style)
    // =========================================================================
    const torsoProfile = [
      new THREE.Vector2(0.0, 0.14),
      new THREE.Vector2(0.19, 0.16),
      new THREE.Vector2(0.32, 0.26),
      new THREE.Vector2(0.37, 0.40),
      new THREE.Vector2(0.34, 0.56),
      new THREE.Vector2(0.28, 0.70),
      new THREE.Vector2(0.22, 0.81),
      new THREE.Vector2(0.0, 0.85)
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
    torsoGeo.scale(1.0, 1.0, 0.96);
    const torso = new THREE.Mesh(torsoGeo, this.bodyMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData.interact = "axolotl";
    this.bodyPivot.add(torso);

    // Plump soft cream tummy patch
    const bellyGeo = new THREE.SphereGeometry(0.26, 24, 20);
    bellyGeo.scale(0.88, 1.02, 0.44);
    const belly = new THREE.Mesh(bellyGeo, this.bellyMat);
    belly.position.set(0, 0.45, 0.24);
    this.bodyPivot.add(belly);

    // 2 cute stubby little arms (paws[0], paws[1])
    const armGeo = new THREE.CapsuleGeometry(0.082, 0.15, 10, 16);
    const leftArm = new THREE.Mesh(armGeo, this.bodyMat);
    leftArm.position.set(-0.34, 0.63, 0.08);
    leftArm.rotation.set(-0.22, 0, 0.58);
    leftArm.castShadow = true;
    this.bodyPivot.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, this.bodyMat);
    rightArm.position.set(0.34, 0.63, 0.08);
    rightArm.rotation.set(-0.22, 0, -0.58);
    rightArm.castShadow = true;
    this.bodyPivot.add(rightArm);

    // 2 cute plump little waddling feet (paws[2], paws[3])
    const footGeo = new THREE.CapsuleGeometry(0.092, 0.11, 10, 16);
    const leftFoot = new THREE.Mesh(footGeo, this.bodyMat);
    leftFoot.position.set(-0.17, 0.11, 0.08);
    leftFoot.rotation.set(Math.PI / 2 - 0.18, 0.15, 0);
    leftFoot.castShadow = true;
    this.bodyPivot.add(leftFoot);

    const rightFoot = new THREE.Mesh(footGeo, this.bodyMat);
    rightFoot.position.set(0.17, 0.11, 0.08);
    rightFoot.rotation.set(Math.PI / 2 - 0.18, -0.15, 0);
    rightFoot.castShadow = true;
    this.bodyPivot.add(rightFoot);

    this.paws = [leftArm, rightArm, leftFoot, rightFoot];

    // Cute curved swishing tail behind the upright body
    this.tailGroup.position.set(0, 0.27, -0.30);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0.02),
      new THREE.Vector3(0, -0.02, -0.26),
      new THREE.Vector3(0, 0.04, -0.52),
      new THREE.Vector3(0, 0.14, -0.68)
    ]);
    const tailCoreGeo = new THREE.TubeGeometry(tailCurve, 18, 0.09, 14, false);
    // Taper the tail toward the tip
    const tPos = tailCoreGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const z = tPos.getZ(i);
      const t = THREE.MathUtils.clamp(-z / 0.68, 0, 1);
      const taper = 1 - t * 0.72;
      const center = tailCurve.getPoint(t);
      tPos.setX(i, center.x + (tPos.getX(i) - center.x) * taper);
      tPos.setY(i, center.y + (tPos.getY(i) - center.y) * taper);
    }
    tailCoreGeo.computeVertexNormals();
    const tailMesh = new THREE.Mesh(tailCoreGeo, this.bodyMat);
    tailMesh.castShadow = true;
    this.tailGroup.add(tailMesh);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0.08);
    finShape.quadraticCurveTo(0.28, 0.32, 0.68, 0.18);
    finShape.quadraticCurveTo(0.55, -0.14, 0.02, -0.08);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3
    });
    finGeo.rotateY(Math.PI / 2);
    finGeo.translate(-0.013, 0.02, -0.02);
    const finMesh = new THREE.Mesh(finGeo, this.finMat);
    finMesh.userData.noContour = true;
    this.tailGroup.add(finMesh);
    this.bodyPivot.add(this.tailGroup);

    // =========================================================================
    // BIG EXPRESSIVE CHIBI HEAD (y = 1.08)
    // =========================================================================
    this.headGroup.position.set(0, 1.08, 0.05);
    const headGeo = new THREE.SphereGeometry(0.45, 36, 32);
    headGeo.scale(1.08, 0.93, 0.96);
    const headMesh = new THREE.Mesh(headGeo, this.bodyMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData.interact = "axolotl";
    this.headGroup.add(headMesh);

    // Glossy Kawaii Eyes with double sparkle catchlights
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x160f26,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
    });
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.178, 0.03, 0.372);
      eyeGroup.rotation.y = side * 0.24;

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.102, 20, 18), this.irisRingMat);
      iris.scale.set(1, 1.12, 0.62);
      iris.userData.noContour = true;

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 18), eyeMat);
      pupil.scale.set(1, 1.12, 0.66);
      pupil.position.z = 0.015;
      pupil.userData.noContour = true;

      const sp1 = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 12), sparkleMat);
      sp1.position.set(-0.028, 0.038, 0.068);
      sp1.userData.noContour = true;
      const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), sparkleMat);
      sp2.position.set(0.028, -0.026, 0.068);
      sp2.userData.noContour = true;

      const eyelid = new THREE.Mesh(new THREE.SphereGeometry(0.106, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), this.bodyMat);
      eyelid.scale.set(1, 1.12, 0.7);
      eyelid.position.z = 0.01;
      eyelid.visible = false;
      eyelid.userData.noContour = true;
      this.eyelids.push(eyelid);

      eyeGroup.add(iris, pupil, sp1, sp2, eyelid);
      this.headGroup.add(eyeGroup);
    }

    // Soft rosy cheeks
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.45 });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), cheekMat);
      cheek.scale.set(1.28, 0.7, 0.32);
      cheek.position.set(side * 0.285, -0.075, 0.342);
      cheek.rotation.y = side * 0.38;
      cheek.userData.noContour = true;
      this.headGroup.add(cheek);
    }

    // Sweet curved smile
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.088, -0.068, 0.415),
      new THREE.Vector3(-0.044, -0.102, 0.432),
      new THREE.Vector3(0, -0.112, 0.438),
      new THREE.Vector3(0.044, -0.102, 0.432),
      new THREE.Vector3(0.088, -0.068, 0.415)
    ]);
    const smile = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 18, 0.014, 10, false),
      new THREE.MeshBasicMaterial({ color: 0x5c2b48 })
    );
    smile.userData.noContour = true;
    this.headGroup.add(smile);

    // 3 Pairs of Lush Feathered 3D Gills with soft curved fronds
    const gillConfigs: [number, number, number][] = [
      [0.21, 0.46, -0.04],
      [0.03, 0.08, -0.06],
      [-0.14, -0.30, -0.04]
    ];
    for (const side of [-1, 1]) {
      const list = side === -1 ? this.leftGills : this.rightGills;
      for (const [gy, rz, zOff] of gillConfigs) {
        const stalkGroup = new THREE.Group();
        stalkGroup.position.set(side * 0.43, gy, zOff);
        stalkGroup.rotation.z = side * rz;
        stalkGroup.rotation.y = -side * 0.28;

        const stalkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.14, 0.03, -0.03),
          new THREE.Vector3(side * 0.28, 0.01, -0.08)
        ]);
        const stalk = new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 10, 0.032, 10, false), this.gillMat);
        stalk.castShadow = true;
        stalkGroup.add(stalk);

        // Plump feathered fronds along the stalk
        for (let f = 0; f < 4; f++) {
          const frac = 0.25 + f * 0.23;
          const pt = stalkCurve.getPoint(frac);
          const frondGeo = new THREE.CapsuleGeometry(0.022, 0.075, 6, 10);
          for (const dir of [-1, 1]) {
            const frond = new THREE.Mesh(frondGeo, this.gillMat);
            frond.position.set(pt.x, pt.y + dir * 0.048, pt.z);
            frond.rotation.z = side * dir * 0.45;
            frond.castShadow = true;
            stalkGroup.add(frond);
          }
        }
        // Soft rounded gill tip
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), this.gillMat);
        tip.position.copy(stalkCurve.getPoint(1));
        stalkGroup.add(tip);

        this.headGroup.add(stalkGroup);
        list.push(stalkGroup);
      }
    }

    this.bodyPivot.add(this.headGroup);

    // Gentle magical sparkles drifting AROUND the axolotl (zero dizzy stars above head!)
    this.buildAmbientSparkles();

    // All 8 cute fitted 3D outfits + 8 accessories
    this.buildFullOutfits();
    this.buildAccessories();
    this.setColor("pink");
  }

  private buildAmbientSparkles(): void {
    const tints = [
      "rgba(255,232,165,0.92)",
      "rgba(255,196,230,0.92)",
      "rgba(186,230,255,0.92)",
      "rgba(233,213,255,0.92)"
    ];
    const texs = tints.map((c) => makeSparkleMoteTexture(c));
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + 0.25;
      const rad = 0.68 + (i % 3) * 0.16;
      const height = 0.26 + (i % 4) * 0.26;
      const basePos = new THREE.Vector3(Math.cos(angle) * rad, height, Math.sin(angle) * rad);
      const mat = new THREE.SpriteMaterial({
        map: texs[i % texs.length],
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const sp = new THREE.Sprite(mat);
      const baseScale = 0.12 + (i % 3) * 0.032;
      sp.scale.set(baseScale, baseScale, 1);
      sp.position.copy(basePos);
      sp.userData.noContour = true;
      this.root.add(sp);
      this.ambientSparkles.push({
        sprite: sp,
        basePos,
        phase: i * 1.13,
        speed: 0.9 + (i % 4) * 0.28,
        baseScale
      });
    }
  }

  private registerOutfit(id: OutfitId, parts: THREE.Object3D[]): void {
    for (const p of parts) p.visible = false;
    this.outfitMeshes.set(id, parts);
  }

  private buildFullOutfits(): void {
    // -------------------------------------------------------------------------
    // 1. COZY HOODIE (Mikina — Casual)
    // -------------------------------------------------------------------------
    const hoodieBody = new THREE.Group();
    const hoodieMat = new THREE.MeshPhysicalMaterial({
      color: 0x7be0d0,
      roughness: 0.65,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xe6fffa)
    });
    const creamRibMat = new THREE.MeshStandardMaterial({ color: 0xfef9f0, roughness: 0.72 });

    const hoodieShell = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.36, 0.26),
          new THREE.Vector2(0.40, 0.36),
          new THREE.Vector2(0.41, 0.48),
          new THREE.Vector2(0.38, 0.62),
          new THREE.Vector2(0.31, 0.74),
          new THREE.Vector2(0.26, 0.81)
        ],
        36
      ),
      hoodieMat
    );
    hoodieShell.castShadow = true;
    hoodieBody.add(hoodieShell);

    // Ribbed bottom hem + collar
    const hoodieHem = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 12, 32), creamRibMat);
    hoodieHem.rotation.x = Math.PI / 2;
    hoodieHem.position.y = 0.26;
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.04, 12, 28), creamRibMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.y = 0.80;
    hoodieBody.add(hoodieHem, hoodieCollar);

    // Front kangaroo pocket
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.16, 0.10, 4, 0.042), hoodieMat);
    pocket.position.set(0, 0.38, 0.355);
    pocket.castShadow = true;
    hoodieBody.add(pocket);

    // Cute cream drawstrings with tiny pom-poms
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.08, 0.78, 0.24),
        new THREE.Vector3(s * 0.095, 0.67, 0.33),
        new THREE.Vector3(s * 0.075, 0.57, 0.38)
      ]);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 8, false), creamRibMat);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), creamRibMat);
      pom.position.set(s * 0.075, 0.56, 0.38);
      hoodieBody.add(cord, pom);

      // Puffy sleeves hugging upper arms
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.11, 8, 14), hoodieMat);
      sleeve.position.set(s * 0.34, 0.64, 0.07);
      sleeve.rotation.set(-0.22, 0, -s * 0.58);
      sleeve.castShadow = true;
      hoodieBody.add(sleeve);
    }

    // Soft folded plush hood resting behind neck
    const foldedHood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), hoodieMat);
    foldedHood.scale.set(1.22, 0.65, 0.85);
    foldedHood.position.set(0, 0.76, -0.22);
    foldedHood.castShadow = true;
    hoodieBody.add(foldedHood);

    this.bodyPivot.add(hoodieBody);
    this.registerOutfit("hoodie", [hoodieBody]);

    // -------------------------------------------------------------------------
    // 2. DENIM OVERALLS (Lacláče — Casual)
    // -------------------------------------------------------------------------
    const overallsBody = new THREE.Group();
    const teeMat = new THREE.MeshPhysicalMaterial({ color: 0xffe4d6, roughness: 0.6, sheen: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.6 });
    const denimMat = new THREE.MeshPhysicalMaterial({
      color: 0x4b83d6,
      roughness: 0.74,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xbfdbfe)
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 });

    // Striped tee on upper torso
    const tee = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.365, 0.48),
          new THREE.Vector2(0.35, 0.60),
          new THREE.Vector2(0.29, 0.72),
          new THREE.Vector2(0.24, 0.80)
        ],
        32
      ),
      teeMat
    );
    tee.castShadow = true;
    overallsBody.add(tee);

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.022, 10, 30), stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = 0.64;
    overallsBody.add(stripe);

    // Short tee sleeves
    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.08, 8, 12), teeMat);
      sl.position.set(s * 0.33, 0.66, 0.06);
      sl.rotation.set(-0.2, 0, -s * 0.58);
      overallsBody.add(sl);
    }

    // Denim overall shorts hugging lower pear torso
    const shorts = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.28, 0.19),
          new THREE.Vector2(0.36, 0.28),
          new THREE.Vector2(0.40, 0.40),
          new THREE.Vector2(0.38, 0.52)
        ],
        34
      ),
      denimMat
    );
    shorts.castShadow = true;
    overallsBody.add(shorts);

    // Front bib + chest pocket + brass buttons
    const bib = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.24, 0.08, 4, 0.03), denimMat);
    bib.position.set(0, 0.60, 0.305);
    bib.rotation.x = -0.18;
    bib.castShadow = true;
    overallsBody.add(bib);

    const chestPocket = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.11, 0.04, 3, 0.015), denimMat);
    chestPocket.position.set(0, 0.59, 0.345);
    chestPocket.rotation.x = -0.18;
    overallsBody.add(chestPocket);

    for (const s of [-1, 1]) {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.11, 0.70, 0.29),
        new THREE.Vector3(s * 0.17, 0.82, 0.08),
        new THREE.Vector3(s * 0.15, 0.70, -0.24),
        new THREE.Vector3(s * 0.13, 0.50, -0.34)
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 16, 0.028, 8, false), denimMat);
      strap.castShadow = true;
      overallsBody.add(strap);

      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), brassMat);
      btn.position.set(s * 0.105, 0.69, 0.335);
      overallsBody.add(btn);

      // Cute rolled denim leg cuffs
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 10, 20), denimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(s * 0.17, 0.18, 0.04);
      overallsBody.add(cuff);
    }

    this.bodyPivot.add(overallsBody);
    this.registerOutfit("overalls", [overallsBody]);

    // -------------------------------------------------------------------------
    // 3. SUMMER SUNDRESS (Letní šatičky — Casual)
    // -------------------------------------------------------------------------
    const sunBody = new THREE.Group();
    const floralTex = makeFloralSundressTexture();
    const sunMat = new THREE.MeshPhysicalMaterial({
      map: floralTex,
      roughness: 0.48,
      sheen: 0.45,
      sheenColor: new THREE.Color(0xfff1f2),
      side: THREE.DoubleSide
    });
    const laceMat = new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.55 });

    const sunDress = new THREE.Mesh(
      makePleatedSkirtGeometry(
        [
          [0.49, 0.15],
          [0.46, 0.28],
          [0.40, 0.42],
          [0.36, 0.54],
          [0.34, 0.64],
          [0.29, 0.74]
        ],
        44,
        12,
        0.024
      ),
      sunMat
    );
    sunDress.castShadow = true;
    sunBody.add(sunDress);

    // Scalloped white lace trim around bottom hem
    const sunHem = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.022, 10, 36), laceMat);
    sunHem.rotation.x = Math.PI / 2;
    sunHem.position.y = 0.155;
    sunBody.add(sunHem);

    // Cute thin shoulder straps
    for (const s of [-1, 1]) {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 0.72, 0.24),
        new THREE.Vector3(s * 0.19, 0.81, 0.04),
        new THREE.Vector3(s * 0.15, 0.72, -0.22)
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.02, 8, false), sunMat);
      sunBody.add(strap);
    }

    // Sunny butter-yellow ribbon sash + sculpted bow
    const yellowMat = new THREE.MeshPhysicalMaterial({ color: 0xfde047, roughness: 0.35, sheen: 0.5 });
    const sunSash = new THREE.Mesh(new THREE.TorusGeometry(0.362, 0.028, 10, 32), yellowMat);
    sunSash.rotation.x = Math.PI / 2;
    sunSash.position.y = 0.54;
    sunBody.add(sunSash);

    const sunBow = makeSculptedBow(0xfacc15, 1.0, true);
    sunBow.position.set(0, 0.54, 0.38);
    sunBody.add(sunBow);

    this.bodyPivot.add(sunBody);
    this.registerOutfit("sundress", [sunBody]);

    // -------------------------------------------------------------------------
    // 4. WEDDING DRESS (Svatební šaty — Fitted Bodice, Pleated Bell Skirt, Delicate Tiara + Back Veil!)
    //    ZERO flying saucer, ZERO weird white head ring!
    // -------------------------------------------------------------------------
    const wedBody = new THREE.Group();
    const satinMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8f2,
      roughness: 0.26,
      clearcoat: 0.38,
      sheen: 0.75,
      sheenColor: new THREE.Color(0xffe4ef),
      side: THREE.DoubleSide
    });
    const roseRibbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xf48fb1,
      roughness: 0.32,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xffffff)
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffdf9,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9
    });

    // Fitted ivory satin bodice hugging upper upright torso
    const bodice = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.355, 0.50),
          new THREE.Vector2(0.35, 0.60),
          new THREE.Vector2(0.305, 0.71),
          new THREE.Vector2(0.255, 0.79)
        ],
        36
      ),
      satinMat
    );
    bodice.castShadow = true;
    wedBody.add(bodice);

    // Graceful pleated bell-shaped floor-length skirt (NOT a horizontal saucer!)
    const wedSkirt = new THREE.Mesh(
      makePleatedSkirtGeometry(
        [
          [0.52, 0.08],
          [0.49, 0.20],
          [0.44, 0.34],
          [0.39, 0.44],
          [0.358, 0.52]
        ],
        52,
        16,
        0.032
      ),
      satinMat
    );
    wedSkirt.castShadow = true;
    wedSkirt.receiveShadow = true;
    wedBody.add(wedSkirt);

    // Delicate pearl beads along neckline & hem
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), pearlMat);
      p.position.set(Math.cos(a) * 0.26, 0.785, Math.sin(a) * 0.26);
      wedBody.add(p);
    }

    // Cute puffed satin princess sleeves on shoulders
    for (const s of [-1, 1]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 16), satinMat);
      puff.scale.set(1.05, 0.92, 0.95);
      puff.position.set(s * 0.33, 0.68, 0.06);
      puff.castShadow = true;
      wedBody.add(puff);
    }

    // Pastel rose satin waist sash + sculpted 3D bows (front & back!)
    const wedSash = new THREE.Mesh(new THREE.TorusGeometry(0.362, 0.032, 12, 36), roseRibbonMat);
    wedSash.rotation.x = Math.PI / 2;
    wedSash.position.y = 0.51;
    wedBody.add(wedSash);

    const frontBow = makeSculptedBow(0xf48fb1, 1.05, true);
    frontBow.position.set(0, 0.51, 0.385);
    wedBody.add(frontBow);

    const backBow = makeSculptedBow(0xf48fb1, 0.95, true);
    backBow.position.set(0, 0.51, -0.385);
    backBow.rotation.y = Math.PI;
    wedBody.add(backBow);

    // Delicate tiny floral pearl tiara + flowing sheer tulle veil draping down the BACK of head!
    const wedHead = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6c959, metalness: 0.72, roughness: 0.24 });

    // Small arched tiara comb perched neatly on upper-front of head (NOT a flat halo ring!)
    const tiaraCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.35, 0.14),
      new THREE.Vector3(-0.08, 0.44, 0.19),
      new THREE.Vector3(0.0, 0.47, 0.21),
      new THREE.Vector3(0.08, 0.44, 0.19),
      new THREE.Vector3(0.15, 0.35, 0.14)
    ]);
    const tiaraArch = new THREE.Mesh(new THREE.TubeGeometry(tiaraCurve, 18, 0.016, 8, false), goldMat);
    wedHead.add(tiaraArch);

    // 3 tiny pastel rosebuds + 5 pearls crowning the tiara
    const roseMat = new THREE.MeshPhysicalMaterial({ color: 0xf9a8d4, roughness: 0.4, sheen: 0.5 });
    for (let i = 0; i < 5; i++) {
      const pt = tiaraCurve.getPoint(0.15 + i * 0.175);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(i === 2 ? 0.036 : 0.025, 12, 10),
        i % 2 === 1 ? roseMat : pearlMat
      );
      gem.position.set(pt.x, pt.y + 0.022, pt.z + 0.008);
      wedHead.add(gem);
    }

    // Soft sheer pleated tulle veil draping gracefully down the BACK of head & shoulders
    const veilMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaff,
      roughness: 0.3,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const veilGeo = new THREE.CylinderGeometry(0.14, 0.42, 0.86, 26, 12, true, Math.PI * 0.68, Math.PI * 0.64);
    const vPos = veilGeo.attributes.position;
    for (let i = 0; i < vPos.count; i++) {
      const vx = vPos.getX(i);
      const vy = vPos.getY(i);
      const vz = vPos.getZ(i);
      const t = (0.43 - vy) / 0.86; // 0 at top comb, 1 at bottom hem
      const angle = Math.atan2(vx, vz);
      const ripple = Math.sin(angle * 10) * 0.026 * t;
      vPos.setX(i, vx + Math.sin(angle) * ripple);
      vPos.setZ(i, vz - t * 0.16 + Math.cos(angle) * ripple);
    }
    veilGeo.computeVertexNormals();
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.position.set(0, 0.04, -0.22);
    veil.rotation.x = 0.22;
    veil.userData.noContour = true;
    wedHead.add(veil);

    this.bodyPivot.add(wedBody);
    this.headGroup.add(wedHead);
    this.registerOutfit("wedding_dress", [wedBody, wedHead]);

    // -------------------------------------------------------------------------
    // 5. FORMAL TUXEDO (Slavnostní oblek — Wedding)
    // -------------------------------------------------------------------------
    const tuxBody = new THREE.Group();
    const suitMat = new THREE.MeshPhysicalMaterial({
      color: 0x263147,
      roughness: 0.54,
      sheen: 0.4,
      sheenColor: new THREE.Color(0x64748b)
    });
    const lapelMat = new THREE.MeshPhysicalMaterial({
      color: 0x161d2b,
      roughness: 0.28,
      clearcoat: 0.35
    });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

    const jacket = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.32, 0.21),
          new THREE.Vector2(0.39, 0.34),
          new THREE.Vector2(0.39, 0.48),
          new THREE.Vector2(0.35, 0.64),
          new THREE.Vector2(0.28, 0.77)
        ],
        36
      ),
      suitMat
    );
    jacket.castShadow = true;
    tuxBody.add(jacket);

    // Crisp white V-shirt front
    const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.40, 16), shirtMat);
    shirt.rotation.x = Math.PI;
    shirt.scale.set(1, 1, 0.38);
    shirt.position.set(0, 0.59, 0.325);
    tuxBody.add(shirt);

    // Sculpted satin lapels + sleeves + cuffs
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.30, 0.04, 3, 0.015), lapelMat);
      lapel.position.set(s * 0.095, 0.61, 0.335);
      lapel.rotation.z = s * 0.24;
      lapel.rotation.y = s * 0.22;
      tuxBody.add(lapel);

      const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.096, 0.12, 8, 12), suitMat);
      sl.position.set(s * 0.34, 0.64, 0.07);
      sl.rotation.set(-0.22, 0, -s * 0.58);
      sl.castShadow = true;
      tuxBody.add(sl);
    }

    // 3 tiny gold buttons
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), brassMat);
      btn.position.set(0, 0.52 - i * 0.085, 0.39);
      tuxBody.add(btn);
    }

    // Cute sculpted coral-red 3D bow tie!
    const bowTie = makeSculptedBow(0xf43f5e, 0.92, false);
    bowTie.position.set(0, 0.76, 0.295);
    tuxBody.add(bowTie);

    this.bodyPivot.add(tuxBody);
    this.registerOutfit("tuxedo", [tuxBody]);

    // -------------------------------------------------------------------------
    // 6. HALLOWEEN PUMPKIN COSTUME (Dýňový kostým)
    // -------------------------------------------------------------------------
    const pumpBody = new THREE.Group();
    const pumpMat = new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      roughness: 0.42,
      clearcoat: 0.25,
      sheen: 0.38,
      sheenColor: new THREE.Color(0xfed7aa)
    });
    const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x22c55e, roughness: 0.48, sheen: 0.3 });
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x3b1d0a });

    // Plump 10-ribbed 3D pumpkin tunic hugging torso
    const pumpGeo = new THREE.SphereGeometry(0.45, 40, 26);
    const pPos = pumpGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      const z = pPos.getZ(i);
      const angle = Math.atan2(z, x);
      const rib = 1 + 0.075 * Math.abs(Math.sin(angle * 5));
      pPos.setX(i, x * rib * 1.04);
      pPos.setY(i, y * 0.80);
      pPos.setZ(i, z * rib * 1.02);
    }
    pumpGeo.computeVertexNormals();
    const pumpMesh = new THREE.Mesh(pumpGeo, pumpMat);
    pumpMesh.position.y = 0.46;
    pumpMesh.castShadow = true;
    pumpBody.add(pumpMesh);

    // Cute smiling jack-o'-lantern eyes & grin on tummy
    for (const s of [-1, 1]) {
      const jEye = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.075, 3), faceMat);
      jEye.position.set(s * 0.12, 0.54, 0.46);
      jEye.rotation.y = s * 0.24;
      pumpBody.add(jEye);
    }
    const jSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.41, 0.44),
      new THREE.Vector3(-0.07, 0.36, 0.48),
      new THREE.Vector3(0.0, 0.35, 0.49),
      new THREE.Vector3(0.07, 0.36, 0.48),
      new THREE.Vector3(0.15, 0.41, 0.44)
    ]);
    const jSmile = new THREE.Mesh(new THREE.TubeGeometry(jSmileCurve, 14, 0.022, 8, false), faceMat);
    pumpBody.add(jSmile);

    // Leafy green 6-point scalloped collar around neck
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 10), leafMat);
      leaf.scale.set(1, 1, 0.35);
      leaf.position.set(Math.cos(a) * 0.25, 0.77, Math.sin(a) * 0.25);
      leaf.rotation.z = -Math.cos(a) * 1.1;
      leaf.rotation.x = Math.sin(a) * 1.1;
      leaf.castShadow = true;
      pumpBody.add(leaf);
    }

    // Cute tiny pumpkin stem beret on head
    const pumpHead = new THREE.Group();
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.055, 20), leafMat);
    beret.position.set(0, 0.425, 0.02);
    beret.rotation.z = -0.1;
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.45, 0.02),
      new THREE.Vector3(0.02, 0.56, 0.01),
      new THREE.Vector3(0.09, 0.61, -0.02)
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 12, 0.032, 10, false),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 })
    );
    pumpHead.add(beret, stem);

    this.bodyPivot.add(pumpBody);
    this.headGroup.add(pumpHead);
    this.registerOutfit("pumpkin", [pumpBody, pumpHead]);

    // -------------------------------------------------------------------------
    // 7. WIZARD / WITCH ROBE (Čarodějnický plášť — Halloween)
    // -------------------------------------------------------------------------
    const wizBody = new THREE.Group();
    const robeMat = new THREE.MeshPhysicalMaterial({
      color: 0x4c1d95,
      roughness: 0.46,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xc4b5fd),
      side: THREE.DoubleSide
    });
    const wizGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.55,
      roughness: 0.28
    });

    const robe = new THREE.Mesh(
      makePleatedSkirtGeometry(
        [
          [0.48, 0.11],
          [0.44, 0.28],
          [0.40, 0.46],
          [0.36, 0.62],
          [0.29, 0.76],
          [0.25, 0.81]
        ],
        42,
        10,
        0.02
      ),
      robeMat
    );
    robe.castShadow = true;
    wizBody.add(robe);

    const wizBelt = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.032, 10, 32), wizGoldMat);
    wizBelt.rotation.x = Math.PI / 2;
    wizBelt.position.y = 0.48;
    const wizHem = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.022, 10, 36), wizGoldMat);
    wizHem.rotation.x = Math.PI / 2;
    wizHem.position.y = 0.12;
    wizBody.add(wizBelt, wizHem);

    // Golden stars decorating the robe
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), wizGoldMat);
      st.position.set(Math.cos(a) * 0.43, 0.28 + (i % 2) * 0.08, Math.sin(a) * 0.43);
      wizBody.add(st);
    }

    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 14), robeMat);
      sl.position.set(s * 0.35, 0.62, 0.07);
      sl.rotation.z = s * 0.65;
      wizBody.add(sl);
    }

    // Classic cute tilted pointed witch/wizard hat on head!
    const wizHead = new THREE.Group();
    wizHead.position.set(0, 0.41, 0.0);
    wizHead.rotation.z = -0.1;
    wizHead.rotation.x = -0.06;

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.036, 30), robeMat);
    hatBrim.castShadow = true;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 26), wizGoldMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.04;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.56, 24), robeMat);
    hatCone.position.set(0.02, 0.30, -0.02);
    hatCone.rotation.z = -0.14;
    hatCone.castShadow = true;
    const hatStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), wizGoldMat);
    hatStar.position.set(0.06, 0.57, -0.02);
    wizHead.add(hatBrim, hatBand, hatCone, hatStar);

    this.bodyPivot.add(wizBody);
    this.headGroup.add(wizHead);
    this.registerOutfit("wizard", [wizBody, wizHead]);

    // -------------------------------------------------------------------------
    // 8. BAT COSTUME (Netopýří kostým — Halloween)
    // -------------------------------------------------------------------------
    const batBody = new THREE.Group();
    const batMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b1759,
      roughness: 0.55,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xa855f7)
    });
    const batBellyMat = new THREE.MeshPhysicalMaterial({ color: 0xc4b5fd, roughness: 0.58, sheen: 0.4 });

    const onesie = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.29, 0.19),
          new THREE.Vector2(0.37, 0.30),
          new THREE.Vector2(0.40, 0.44),
          new THREE.Vector2(0.37, 0.60),
          new THREE.Vector2(0.30, 0.74),
          new THREE.Vector2(0.25, 0.81)
        ],
        36
      ),
      batMat
    );
    onesie.castShadow = true;
    batBody.add(onesie);

    const batBelly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), batBellyMat);
    batBelly.scale.set(0.88, 1.05, 0.38);
    batBelly.position.set(0, 0.46, 0.31);
    batBody.add(batBelly);

    // Sculpted soft scalloped 3D bat wings on the back!
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.08);
    wingShape.quadraticCurveTo(0.28, 0.30, 0.58, 0.24);
    wingShape.quadraticCurveTo(0.50, 0.02, 0.42, -0.06);
    wingShape.quadraticCurveTo(0.32, 0.04, 0.24, -0.10);
    wingShape.quadraticCurveTo(0.14, 0.02, 0.0, -0.12);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3
    });

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, batMat);
      wing.scale.x = s;
      wing.position.set(s * 0.14, 0.56, -0.32);
      wing.rotation.y = -s * 0.38;
      wing.castShadow = true;
      batBody.add(wing);

      const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.11, 8, 12), batMat);
      sl.position.set(s * 0.34, 0.64, 0.07);
      sl.rotation.set(-0.22, 0, -s * 0.58);
      batBody.add(sl);
    }

    // Cute plush bat ears on top of head
    const batHead = new THREE.Group();
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.25, 14), batMat);
      ear.scale.set(1, 1, 0.58);
      ear.position.set(s * 0.23, 0.43, 0.04);
      ear.rotation.z = -s * 0.24;
      ear.castShadow = true;
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.16, 12), batBellyMat);
      innerEar.scale.set(1, 1, 0.4);
      innerEar.position.set(s * 0.23, 0.42, 0.075);
      innerEar.rotation.z = -s * 0.24;
      batHead.add(ear, innerEar);
    }

    this.bodyPivot.add(batBody);
    this.headGroup.add(batHead);
    this.registerOutfit("bat", [batBody, batHead]);
  }

  private buildAccessories(): void {
    // 1. Pink Ribbon Bow (top of head)
    const bowGroup = makeSculptedBow(0xf43f5e, 1.35, false);
    bowGroup.position.set(0.14, 0.41, 0.14);
    bowGroup.rotation.z = -0.22;
    bowGroup.visible = false;
    this.headGroup.add(bowGroup);
    this.accessoryMeshes.set("bow", bowGroup);

    // 2. Golden Crown
    const crownGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 18), goldMat);
    crownGroup.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 10), goldMat);
      spike.position.set(Math.cos(a) * 0.14, 0.11, Math.sin(a) * 0.14);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 10, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf43f5e : 0x38bdf8, roughness: 0.15 })
      );
      gem.position.set(Math.cos(a) * 0.16, 0.01, Math.sin(a) * 0.16);
      crownGroup.add(spike, gem);
    }
    crownGroup.position.set(0, 0.45, 0.04);
    crownGroup.visible = false;
    this.headGroup.add(crownGroup);
    this.accessoryMeshes.set("crown", crownGroup);

    // 3. Flower Wreath
    const wreathGroup = new THREE.Group();
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
    const vine = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 28), vineMat);
    vine.rotation.x = Math.PI / 2;
    wreathGroup.add(vine);
    const flowerCols = [0xf472b6, 0xfacc15, 0x60a5fa, 0xfb7185, 0xc084fc, 0x34d399];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 10),
        new THREE.MeshStandardMaterial({ color: flowerCols[i], roughness: 0.35 })
      );
      fl.position.set(Math.cos(a) * 0.28, 0.025, Math.sin(a) * 0.28);
      wreathGroup.add(fl);
    }
    wreathGroup.position.set(0, 0.37, 0.04);
    wreathGroup.visible = false;
    this.headGroup.add(wreathGroup);
    this.accessoryMeshes.set("flower_wreath", wreathGroup);

    // 4. Star Hair Clips
    const clipsGroup = new THREE.Group();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.2
    });
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), starMat);
      st.position.set(s * 0.28, 0.32, 0.20);
      clipsGroup.add(st);
    }
    clipsGroup.visible = false;
    this.headGroup.add(clipsGroup);
    this.accessoryMeshes.set("star_clips", clipsGroup);

    // 5. Cool Sunglasses
    const sunGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.28 });
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, roughness: 0.08, clearcoat: 1.0 });
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.032, 20), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(s * 0.175, 0.03, 0.44);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 10, 22), frameMat);
      rim.position.set(s * 0.175, 0.03, 0.445);
      sunGroup.add(lens, rim);
    }
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 6, 8), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.04, 0.45);
    sunGroup.add(bridge);
    sunGroup.visible = false;
    this.headGroup.add(sunGroup);
    this.accessoryMeshes.set("sunglasses", sunGroup);

    // 6. Swim Goggles
    const gogGroup = new THREE.Group();
    const gogMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25 });
    const gogGlass = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65, roughness: 0.08 });
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.024, 10, 22), gogMat);
      rim.position.set(s * 0.175, 0.03, 0.445);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), gogGlass);
      glass.position.set(s * 0.175, 0.03, 0.44);
      gogGroup.add(rim, glass);
    }
    gogGroup.visible = false;
    this.headGroup.add(gogGroup);
    this.accessoryMeshes.set("goggles", gogGroup);

    // 7. Cozy Knitted Scarf (neck)
    const scarfGroup = new THREE.Group();
    const scarfMat = new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.72, sheen: 0.5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.068, 14, 28), scarfMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.80, 0.04);
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.24, 0.055, 3, 0.022), scarfMat);
    tail.position.set(0.16, 0.68, 0.25);
    tail.rotation.z = 0.22;
    scarfGroup.add(ring, tail);
    scarfGroup.visible = false;
    this.bodyPivot.add(scarfGroup);
    this.accessoryMeshes.set("scarf", scarfGroup);

    // 8. Cute Rounded Backpack (back)
    const packGroup = new THREE.Group();
    const packMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.45, sheen: 0.3 });
    const packMain = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.34, 0.18, 4, 0.065), packMat);
    const packPocket = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.14, 0.07, 4, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    packPocket.position.set(0, -0.05, -0.10);
    packGroup.add(packMain, packPocket);
    packGroup.position.set(0, 0.54, -0.37);
    packGroup.visible = false;
    this.bodyPivot.add(packGroup);
    this.accessoryMeshes.set("backpack", packGroup);
  }

  setColor(colorId: ColorId): void {
    const def = AXOLOTL_COLORS.find((c) => c.id === colorId) ?? AXOLOTL_COLORS[0];
    this.isRainbow = Boolean(def.rainbow);
    this.bodyMat.color.setHex(def.bodyHex);
    this.bellyMat.color.setHex(def.bellyHex);
    this.gillMat.color.setHex(def.gillHex);
    this.finMat.color.setHex(def.gillHex);
    this.irisRingMat.color.setHex(def.gillHex);
  }

  setStage(stage: number): void {
    const scales = [0.72, 0.78, 0.88, 0.96, 1.04];
    this.targetScale = scales[Math.min(scales.length - 1, Math.max(0, stage))];
  }

  setOutfit(outfitId: OutfitId): void {
    this.outfitMeshes.forEach((parts, id) => {
      const show = id === outfitId;
      for (const p of parts) p.visible = show;
    });
  }

  setEquipped(equipped: Partial<Record<AccessorySlot, AccessoryId>>): void {
    const activeIds = new Set(Object.values(equipped).filter(Boolean));
    this.accessoryMeshes.forEach((mesh, id) => {
      mesh.visible = activeIds.has(id);
    });
  }

  triggerMood(mood: AxolotlMood, duration = 2.0): void {
    this.mood = mood;
    this.moodTimer = duration;
    if (mood === "twirl") this.twirlProgress = 0;
  }

  update(dt: number, elapsed: number, isWalking: boolean): void {
    this.currentScale = THREE.MathUtils.lerp(this.currentScale, this.targetScale, Math.min(1, dt * 6));
    this.root.scale.setScalar(this.currentScale);

    if (this.isRainbow) {
      const h = (elapsed * 0.12) % 1;
      this.bodyMat.color.setHSL(h, 0.65, 0.78);
      this.gillMat.color.setHSL((h + 0.18) % 1, 0.78, 0.65);
      this.finMat.color.setHSL((h + 0.18) % 1, 0.75, 0.7);
    }

    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.mood = "idle";
    }
    const activeMood: AxolotlMood = isWalking ? "walk" : this.mood;

    // Gentle drifting sparkles around axolotl
    for (const s of this.ambientSparkles) {
      const t = elapsed * s.speed + s.phase;
      s.sprite.position.set(
        s.basePos.x + Math.sin(t * 0.8) * 0.08,
        s.basePos.y + Math.sin(t * 1.1) * 0.10,
        s.basePos.z + Math.cos(t * 0.7) * 0.08
      );
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2));
      (s.sprite.material as THREE.SpriteMaterial).opacity = activeMood === "sleep" ? twinkle * 0.35 : twinkle;
      const sc = s.baseScale * (0.8 + 0.32 * Math.sin(t * 1.8));
      s.sprite.scale.set(sc, sc, 1);
    }

    // Natural eye blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && activeMood !== "sleep") {
      this.blinkDuration = 0.14;
      this.blinkTimer = 2.4 + Math.random() * 2.6;
    }
    if (this.blinkDuration > 0) this.blinkDuration -= dt;
    const eyesClosed = activeMood === "sleep" || this.blinkDuration > 0;
    for (const lid of this.eyelids) lid.visible = eyesClosed;

    // Soft gill & tail idle sway
    const gillSpeed = activeMood === "happy" || activeMood === "dance" || activeMood === "swim" ? 7.5 : 2.6;
    this.leftGills.forEach((g, i) => {
      g.rotation.y = 0.28 + Math.sin(elapsed * gillSpeed + i * 0.5) * 0.12;
    });
    this.rightGills.forEach((g, i) => {
      g.rotation.y = -0.28 - Math.sin(elapsed * gillSpeed + i * 0.5) * 0.12;
    });

    const tailSpeed = activeMood === "walk" || activeMood === "swim" ? 9.5 : activeMood === "happy" ? 11 : 3.2;
    this.tailGroup.rotation.y = Math.sin(elapsed * tailSpeed) * (activeMood === "sleep" ? 0.05 : 0.28);

    // Reset default upright transforms
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);
    this.headGroup.rotation.set(0, 0, 0);

    // Default arm & foot poses
    this.paws[0].rotation.set(-0.22, 0, 0.58);
    this.paws[1].rotation.set(-0.22, 0, -0.58);
    this.paws[2].rotation.set(Math.PI / 2 - 0.18, 0.15, 0);
    this.paws[3].rotation.set(Math.PI / 2 - 0.18, -0.15, 0);

    if (activeMood === "walk") {
      const cycle = elapsed * 10.5;
      this.bodyPivot.position.y = Math.abs(Math.sin(cycle)) * 0.11;
      this.bodyPivot.rotation.z = Math.sin(cycle) * 0.09;
      this.paws[0].rotation.x = -0.22 + Math.sin(cycle) * 0.45;
      this.paws[1].rotation.x = -0.22 - Math.sin(cycle) * 0.45;
      this.paws[2].rotation.x = Math.PI / 2 - 0.18 - Math.sin(cycle) * 0.42;
      this.paws[3].rotation.x = Math.PI / 2 - 0.18 + Math.sin(cycle) * 0.42;
    } else if (activeMood === "swim") {
      const cycle = elapsed * 6.5;
      this.bodyPivot.position.y = 0.06 + Math.sin(cycle * 0.6) * 0.07;
      this.bodyPivot.rotation.x = 0.35 + Math.sin(cycle) * 0.08;
      this.bodyPivot.rotation.z = Math.sin(cycle * 0.8) * 0.09;
      this.paws[0].rotation.x = -0.7 + Math.sin(cycle) * 0.55;
      this.paws[1].rotation.x = -0.7 - Math.sin(cycle) * 0.55;
    } else if (activeMood === "twirl") {
      this.twirlProgress = Math.min(1, this.twirlProgress + dt * 1.35);
      const ease = 1 - Math.pow(1 - this.twirlProgress, 3);
      this.bodyPivot.rotation.y = ease * Math.PI * 2;
      this.bodyPivot.position.y = Math.sin(this.twirlProgress * Math.PI) * 0.22;
      this.paws[0].rotation.z = 1.05;
      this.paws[1].rotation.z = -1.05;
    } else if (activeMood === "dig") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8)) * 0.05;
      this.headGroup.rotation.x = 0.22 + Math.sin(elapsed * 12) * 0.1;
      this.paws[0].rotation.x = -0.9 + Math.sin(elapsed * 14) * 0.45;
      this.paws[1].rotation.x = -0.9 - Math.sin(elapsed * 14) * 0.45;
    } else if (activeMood === "happy") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8.5)) * 0.19;
      this.headGroup.rotation.z = Math.sin(elapsed * 8.5) * 0.12;
      this.paws[0].rotation.z = 1.15;
      this.paws[1].rotation.z = -1.15;
    } else if (activeMood === "wave") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.07;
      this.paws[1].rotation.z = -2.1 + Math.sin(elapsed * 12) * 0.35;
      this.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.1;
    } else if (activeMood === "chomp") {
      this.headGroup.rotation.x = Math.sin(elapsed * 15) * 0.16;
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.06;
    } else if (activeMood === "dance" || activeMood === "sing") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.15;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 7.2) * 0.13;
      this.headGroup.rotation.y = Math.sin(elapsed * 3.6) * 0.18;
      this.paws[0].rotation.z = 1.0 + Math.sin(elapsed * 7.2) * 0.35;
      this.paws[1].rotation.z = -1.0 - Math.sin(elapsed * 7.2) * 0.35;
    } else if (activeMood === "sleep") {
      const breath = 1 + Math.sin(elapsed * 1.8) * 0.028;
      this.bodyPivot.scale.set(breath, 1 / Math.sqrt(breath), breath);
      this.bodyPivot.position.y = Math.sin(elapsed * 1.8) * 0.015;
      this.headGroup.rotation.x = 0.22;
      this.headGroup.rotation.z = 0.14;
    } else {
      this.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.02;
      this.headGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.03;
    }
  }
}
