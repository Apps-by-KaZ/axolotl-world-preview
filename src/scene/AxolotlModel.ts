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
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34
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
  private eggMat: THREE.MeshStandardMaterial;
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

    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xf7e6ee, roughness: 0.85 });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.16, 28), cushionMat);
    cushion.position.y = 0.09;
    cushion.receiveShadow = true;
    this.group.add(cushion);

    const eggGeo = new THREE.SphereGeometry(0.46, 36, 32);
    eggGeo.scale(0.88, 1.16, 0.88);
    this.eggMat = new THREE.MeshStandardMaterial({
      color: 0xf7c9dd,
      emissive: 0xe684a3,
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.02,
      envMapIntensity: 0.9,
      transparent: true,
      opacity: 0.97
    });
    this.eggMesh = new THREE.Mesh(eggGeo, this.eggMat);
    this.eggMesh.position.y = 0.62;
    this.eggMesh.castShadow = true;
    this.eggMesh.userData.interact = "egg";
    this.group.add(this.eggMesh);

    const spotMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.25 });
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
  // Four-legged chibi paws pivoted at shoulder/hip: [frontLeft, frontRight, backLeft, backRight]
  private paws: THREE.Group[] = [];
  private eyeOpenGroups: THREE.Group[] = [];
  private eyeClosedGroups: THREE.Group[] = [];

  private bodyMat: THREE.MeshStandardMaterial;
  private bellyMat: THREE.MeshStandardMaterial;
  private gillMat: THREE.MeshStandardMaterial;
  private finMat: THREE.MeshStandardMaterial;
  private irisRingMat: THREE.MeshStandardMaterial;

  private outfitMeshes = new Map<OutfitId, THREE.Object3D[]>();
  private accessoryMeshes = new Map<AccessoryId, THREE.Object3D>();
  private ambientSparkles: AmbientSparkle[] = [];

  private isRainbow = false;
  private targetScale = 0.88;
  private currentScale = 0.88;

  private blinkTimer = 3.0;
  private blinkDuration = 0;
  forceBlink: boolean | null = null;

  mood: AxolotlMood = "idle";
  private moodTimer = 0;
  private twirlProgress = 0;

  // Shared horizontal four-legged torso alignment so every outfit hugs the body cleanly
  private static readonly TORSO_POS = new THREE.Vector3(0, 0.36, -0.02);
  private static readonly TORSO_ROT_X = Math.PI / 2 - 0.16;

  constructor() {
    // Soft grounded contact shadow elongated to match four-legged posture
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.85),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false, opacity: 0.88 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.015, -0.04);
    shadow.userData.noContour = true;
    this.root.add(shadow);

    this.root.add(this.bodyPivot);

    // Velvety-glossy Pixar / Sanrio toy materials
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf7a8c4,
      roughness: 0.38,
      metalness: 0.02,
      envMapIntensity: 0.85
    });

    this.bellyMat = new THREE.MeshStandardMaterial({
      color: 0xffe3ee,
      roughness: 0.46
    });

    this.gillMat = new THREE.MeshStandardMaterial({
      color: 0xf25c96,
      roughness: 0.3,
      envMapIntensity: 0.9
    });

    this.finMat = new THREE.MeshStandardMaterial({
      color: 0xf484a3,
      roughness: 0.22,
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
    // ADORABLE FOUR-LEGGED CHIBI-PLUSHIE HORIZONTAL TORSO
    // =========================================================================
    const torso = this.makeTorsoShell(
      [
        [0.0, -0.39],
        [0.14, -0.36],
        [0.23, -0.26],
        [0.275, -0.10],
        [0.275, 0.06],
        [0.255, 0.20],
        [0.21, 0.31],
        [0.16, 0.37],
        [0.0, 0.39]
      ],
      36,
      this.bodyMat
    );
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData.interact = "axolotl";
    this.bodyPivot.add(torso);

    // Soft cream tummy patch hugging the underside & front chest
    const bellyGeo = new THREE.SphereGeometry(0.24, 24, 20);
    bellyGeo.scale(0.92, 0.56, 1.32);
    const belly = new THREE.Mesh(bellyGeo, this.bellyMat);
    belly.position.set(0, 0.235, 0.02);
    belly.rotation.x = -0.16;
    this.bodyPivot.add(belly);

    // 4 Cute Stubby Rounded Legs with Tiny Toes (2 front + 2 back)
    const frontLeft = this.makeAxolotlLeg(true, -1);
    const frontRight = this.makeAxolotlLeg(true, 1);
    const backLeft = this.makeAxolotlLeg(false, -1);
    const backRight = this.makeAxolotlLeg(false, 1);
    this.bodyPivot.add(frontLeft, frontRight, backLeft, backRight);
    this.paws = [frontLeft, frontRight, backLeft, backRight];

    // Smooth sculpted swimming tail extending behind the horizontal torso
    this.tailGroup.position.set(0, 0.31, -0.34);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.02),
      new THREE.Vector3(0, -0.02, -0.26),
      new THREE.Vector3(0, 0.01, -0.54),
      new THREE.Vector3(0, 0.07, -0.76)
    ]);
    const tailCoreGeo = new THREE.TubeGeometry(tailCurve, 18, 0.095, 14, false);
    const tPos = tailCoreGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const z = tPos.getZ(i);
      const t = THREE.MathUtils.clamp(-z / 0.76, 0, 1);
      const taper = 1 - t * 0.74;
      const center = tailCurve.getPoint(t);
      tPos.setX(i, center.x + (tPos.getX(i) - center.x) * taper);
      tPos.setY(i, center.y + (tPos.getY(i) - center.y) * taper);
    }
    tailCoreGeo.computeVertexNormals();
    const tailMesh = new THREE.Mesh(tailCoreGeo, this.bodyMat);
    tailMesh.castShadow = true;
    this.tailGroup.add(tailMesh);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0.09);
    finShape.quadraticCurveTo(0.32, 0.30, 0.76, 0.14);
    finShape.quadraticCurveTo(0.62, -0.14, 0.02, -0.08);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.011,
      bevelSegments: 3
    });
    finGeo.rotateY(Math.PI / 2);
    finGeo.translate(-0.012, 0.01, -0.02);
    const finMesh = new THREE.Mesh(finGeo, this.finMat);
    finMesh.userData.noContour = true;
    this.tailGroup.add(finMesh);
    this.bodyPivot.add(this.tailGroup);

    // =========================================================================
    // BIG EXPRESSIVE CHIBI HEAD (perched softly forward & up for front camera)
    // =========================================================================
    this.headGroup.position.set(0, 0.65, 0.41);
    const headGeo = new THREE.SphereGeometry(0.45, 36, 32);
    headGeo.scale(1.08, 0.93, 0.96);
    const headMesh = new THREE.Mesh(headGeo, this.bodyMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData.interact = "axolotl";
    this.headGroup.add(headMesh);

    // Glossy Kawaii Eyes with clean open/closed blink groups (ZERO white-dot bleed-through!)
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x160f26,
      roughness: 0.05
    });
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x5c2b48 });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.178, 0.03, 0.372);
      eyeGroup.rotation.y = side * 0.24;

      // Open eye group (completely hidden during blink/sleep so catchlights NEVER poke through)
      const openGroup = new THREE.Group();
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.102, 20, 18), this.irisRingMat);
      iris.scale.set(1, 1.12, 0.62);
      iris.userData.noContour = true;

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 18), eyeMat);
      pupil.scale.set(1, 1.12, 0.66);
      pupil.position.z = 0.015;
      pupil.userData.noContour = true;

      const sp1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), sparkleMat);
      sp1.scale.set(1, 1, 0.36);
      sp1.position.set(-0.028, 0.036, 0.062);
      sp1.userData.noContour = true;
      const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), sparkleMat);
      sp2.scale.set(1, 1, 0.36);
      sp2.position.set(0.026, -0.024, 0.064);
      sp2.userData.noContour = true;

      openGroup.add(iris, pupil, sp1, sp2);
      this.eyeOpenGroups.push(openGroup);

      // Closed eyelid group (smooth full body-colored lid dome + cute curved lash line)
      const closedGroup = new THREE.Group();
      const lidDome = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), this.bodyMat);
      lidDome.scale.set(1.03, 1.13, 0.64);
      lidDome.position.z = 0.008;
      lidDome.userData.noContour = true;

      const lashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.085, -0.005, 0.064),
        new THREE.Vector3(-0.04, -0.032, 0.078),
        new THREE.Vector3(0, -0.038, 0.082),
        new THREE.Vector3(0.04, -0.032, 0.078),
        new THREE.Vector3(0.085, -0.005, 0.064)
      ]);
      const lashLine = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 14, 0.013, 8, false), lashMat);
      lashLine.userData.noContour = true;

      closedGroup.add(lidDome, lashLine);
      closedGroup.visible = false;
      this.eyeClosedGroups.push(closedGroup);

      eyeGroup.add(openGroup, closedGroup);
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

    // 3 Pairs of Lush Feathered 3D Gills — straighter & more horizontal, yet soft & natural!
    const gillConfigs: [number, number, number][] = [
      [0.17, 0.21, -0.02],
      [0.01, 0.02, -0.04],
      [-0.14, -0.15, -0.02]
    ];
    for (const side of [-1, 1]) {
      const list = side === -1 ? this.leftGills : this.rightGills;
      for (const [gy, rz, zOff] of gillConfigs) {
        const stalkGroup = new THREE.Group();
        stalkGroup.position.set(side * 0.43, gy, zOff);
        stalkGroup.rotation.z = side * rz;
        stalkGroup.rotation.y = -side * 0.14;

        const stalkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.15, 0.015, -0.015),
          new THREE.Vector3(side * 0.30, 0.004, -0.035)
        ]);
        const stalk = new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 10, 0.032, 10, false), this.gillMat);
        stalk.castShadow = true;
        stalkGroup.add(stalk);

        // Plump feathered fronds along the stalk
        for (let f = 0; f < 4; f++) {
          const frac = 0.24 + f * 0.23;
          const pt = stalkCurve.getPoint(frac);
          const frondGeo = new THREE.CapsuleGeometry(0.022, 0.072, 6, 10);
          for (const dir of [-1, 1]) {
            const frond = new THREE.Mesh(frondGeo, this.gillMat);
            frond.position.set(pt.x, pt.y + dir * 0.046, pt.z);
            frond.rotation.z = side * dir * 0.36;
            frond.castShadow = true;
            stalkGroup.add(frond);
          }
        }
        // Soft rounded gill tip
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), this.gillMat);
        tip.position.copy(stalkCurve.getPoint(1));
        stalkGroup.add(tip);

        this.headGroup.add(stalkGroup);
        list.push(stalkGroup);
      }
    }

    this.bodyPivot.add(this.headGroup);

    // Gentle magical sparkles drifting AROUND the axolotl
    this.buildAmbientSparkles();

    // All 8 cute fitted 3D pet-style outfits + 8 accessories
    this.buildFullOutfits();
    this.buildAccessories();
    this.setColor("pink");
  }

  /** Builds a smooth Lathe shell aligned to the horizontal four-legged torso. */
  private makeTorsoShell(
    profile: [number, number][],
    radialSegments: number,
    mat: THREE.Material
  ): THREE.Mesh {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, radialSegments);
    geo.scale(1.06, 1.0, 0.86);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(AxolotlModel.TORSO_POS);
    mesh.rotation.x = AxolotlModel.TORSO_ROT_X;
    return mesh;
  }

  /** Builds one cute stubby axolotl leg with rounded paw pad and 3 tiny toes, pivoted at shoulder/hip. */
  private makeAxolotlLeg(isFront: boolean, side: -1 | 1): THREE.Group {
    const pivot = new THREE.Group();
    const yPivot = isFront ? 0.25 : 0.23;
    const xPivot = side * (isFront ? 0.23 : 0.25);
    const zPivot = isFront ? 0.20 : -0.22;
    pivot.position.set(xPivot, yPivot, zPivot);

    const shaftLen = isFront ? 0.11 : 0.095;
    const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, shaftLen, 10, 14), this.bodyMat);
    shaft.position.set(side * 0.015, -shaftLen * 0.9, 0);
    shaft.rotation.z = -side * 0.12;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    shaft.userData.interact = "axolotl";
    pivot.add(shaft);

    const pawY = isFront ? -0.195 : -0.175;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 12), this.bodyMat);
    paw.scale.set(1.04, 0.62, 1.26);
    paw.position.set(side * 0.028, pawY, 0.028);
    paw.castShadow = true;
    paw.receiveShadow = true;
    pivot.add(paw);

    // 3 tiny cute rounded toes fanning at the front of each paw
    const toeGeo = new THREE.SphereGeometry(0.024, 10, 10);
    for (const tIdx of [-1, 0, 1]) {
      const toe = new THREE.Mesh(toeGeo, this.bodyMat);
      toe.position.set(
        side * 0.028 + tIdx * 0.042,
        pawY - 0.012,
        0.098 - Math.abs(tIdx) * 0.012
      );
      toe.scale.set(0.95, 0.78, 1.15);
      pivot.add(toe);
    }

    return pivot;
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
      const rad = 0.72 + (i % 3) * 0.16;
      const height = 0.24 + (i % 4) * 0.24;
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
    // 1. COZY HOODIE (Mikina — Fitted Four-Legged Pet Hoodie)
    // -------------------------------------------------------------------------
    const hoodieBody = new THREE.Group();
    const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x7be0d0, roughness: 0.65 });
    const creamRibMat = new THREE.MeshStandardMaterial({ color: 0xfef9f0, roughness: 0.72 });

    const hoodieShell = this.makeTorsoShell(
      [
        [0.255, -0.25],
        [0.298, -0.10],
        [0.30, 0.08],
        [0.28, 0.21],
        [0.235, 0.30]
      ],
      34,
      hoodieMat
    );
    hoodieShell.castShadow = true;
    hoodieBody.add(hoodieShell);

    // Cream ribbed collar & back hem aligned with horizontal torso
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.034, 12, 28), creamRibMat);
    hoodieCollar.scale.set(1.06, 0.86, 1);
    hoodieCollar.position.set(0, 0.41, 0.28);
    hoodieCollar.rotation.x = -0.16;

    const hoodieHem = new THREE.Mesh(new THREE.TorusGeometry(0.258, 0.032, 12, 28), creamRibMat);
    hoodieHem.scale.set(1.06, 0.86, 1);
    hoodieHem.position.set(0, 0.32, -0.26);
    hoodieHem.rotation.x = -0.16;
    hoodieBody.add(hoodieCollar, hoodieHem);

    // Cute folded plush hood resting behind neck on upper back
    const foldedHood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), hoodieMat);
    foldedHood.scale.set(1.18, 0.58, 0.92);
    foldedHood.position.set(0, 0.60, 0.08);
    foldedHood.castShadow = true;
    hoodieBody.add(foldedHood);

    // Cute back pocket & front cream drawstrings
    const backPocket = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.06, 0.16, 4, 0.025), hoodieMat);
    backPocket.position.set(0, 0.60, -0.10);
    backPocket.rotation.x = -0.16;
    hoodieBody.add(backPocket);

    for (const s of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.11, 6, 8), creamRibMat);
      cord.position.set(s * 0.075, 0.33, 0.34);
      cord.rotation.x = 0.22;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), creamRibMat);
      pom.position.set(s * 0.075, 0.25, 0.355);
      hoodieBody.add(cord, pom);

      // Cozy front-leg cuffs
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.024, 10, 18), creamRibMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(s * 0.24, 0.17, 0.20);
      hoodieBody.add(cuff);
    }

    this.bodyPivot.add(hoodieBody);
    this.registerOutfit("hoodie", [hoodieBody]);

    // -------------------------------------------------------------------------
    // 2. DENIM OVERALLS (Lacláče — Fitted Four-Legged Pet Overalls)
    // -------------------------------------------------------------------------
    const overallsBody = new THREE.Group();
    const teeMat = new THREE.MeshStandardMaterial({ color: 0xffe4d6, roughness: 0.6 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.6 });
    const denimMat = new THREE.MeshStandardMaterial({ color: 0x4b83d6, roughness: 0.74 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 });

    // Striped tee on front half of torso
    const tee = this.makeTorsoShell(
      [
        [0.296, 0.0],
        [0.285, 0.16],
        [0.238, 0.29]
      ],
      32,
      teeMat
    );
    tee.castShadow = true;
    overallsBody.add(tee);

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.022, 10, 28), stripeMat);
    stripe.scale.set(1.06, 0.86, 1);
    stripe.position.set(0, 0.39, 0.14);
    stripe.rotation.x = -0.16;
    overallsBody.add(stripe);

    // Blue denim overalls wrapping mid-to-back torso
    const shorts = this.makeTorsoShell(
      [
        [0.248, -0.28],
        [0.298, -0.14],
        [0.304, 0.02]
      ],
      34,
      denimMat
    );
    shorts.castShadow = true;
    overallsBody.add(shorts);

    // Cute denim pocket patch on top of back
    const backDenimPocket = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.04, 0.16, 3, 0.016), denimMat);
    backDenimPocket.position.set(0, 0.61, -0.12);
    backDenimPocket.rotation.x = -0.16;
    overallsBody.add(backDenimPocket);

    for (const s of [-1, 1]) {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 0.59, -0.02),
        new THREE.Vector3(s * 0.15, 0.60, 0.14),
        new THREE.Vector3(s * 0.12, 0.51, 0.28)
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.026, 8, false), denimMat);
      strap.castShadow = true;
      overallsBody.add(strap);

      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), brassMat);
      btn.position.set(s * 0.14, 0.61, 0.02);
      overallsBody.add(btn);

      // Cute rolled denim cuffs on back legs
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.024, 10, 18), denimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(s * 0.26, 0.16, -0.22);
      overallsBody.add(cuff);
    }

    this.bodyPivot.add(overallsBody);
    this.registerOutfit("overalls", [overallsBody]);

    // -------------------------------------------------------------------------
    // 3. SUMMER SUNDRESS (Letní šatičky — Cute Pet Floral Dress)
    // -------------------------------------------------------------------------
    const sunBody = new THREE.Group();
    const floralTex = makeFloralSundressTexture();
    const sunMat = new THREE.MeshStandardMaterial({
      map: floralTex,
      roughness: 0.48,
      side: THREE.DoubleSide
    });
    const laceMat = new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.55 });

    // Fitted floral bodice hugging front torso
    const sunBodice = this.makeTorsoShell(
      [
        [0.298, -0.02],
        [0.292, 0.12],
        [0.242, 0.28]
      ],
      34,
      sunMat
    );
    sunBodice.castShadow = true;
    sunBody.add(sunBodice);

    // Flared pleated floral pet-skirt draping over the back & sides
    const sunSkirtGeo = makePleatedSkirtGeometry(
      [
        [0.37, -0.34],
        [0.34, -0.20],
        [0.305, -0.04]
      ],
      40,
      12,
      0.024
    );
    sunSkirtGeo.scale(1.08, 1.0, 0.88);
    const sunSkirt = new THREE.Mesh(sunSkirtGeo, sunMat);
    sunSkirt.position.copy(AxolotlModel.TORSO_POS);
    sunSkirt.rotation.x = AxolotlModel.TORSO_ROT_X;
    sunSkirt.castShadow = true;
    sunBody.add(sunSkirt);

    // Scalloped white lace trim around the back skirt hem
    const sunHem = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.02, 10, 32), laceMat);
    sunHem.scale.set(1.08, 0.88, 1);
    sunHem.position.set(0, 0.305, -0.35);
    sunHem.rotation.x = -0.16;
    sunBody.add(sunHem);

    // Sunny butter-yellow ribbon sash + big sculpted bow on top of the back
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 });
    const sunSash = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.026, 10, 30), yellowMat);
    sunSash.scale.set(1.06, 0.86, 1);
    sunSash.position.set(0, 0.36, -0.04);
    sunSash.rotation.x = -0.16;
    sunBody.add(sunSash);

    const sunBow = makeSculptedBow(0xfacc15, 1.05, true);
    sunBow.position.set(0, 0.63, -0.08);
    sunBow.rotation.x = -Math.PI / 2 + 0.16;
    sunBody.add(sunBow);

    this.bodyPivot.add(sunBody);
    this.registerOutfit("sundress", [sunBody]);

    // -------------------------------------------------------------------------
    // 4. WEDDING DRESS (Svatební šaty — Fitted Pet Gown, Tiara + Flowing Veil)
    // -------------------------------------------------------------------------
    const wedBody = new THREE.Group();
    const satinMat = new THREE.MeshStandardMaterial({
      color: 0xfef4ea,
      roughness: 0.34,
      side: THREE.DoubleSide
    });
    const roseRibbonMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.32 });
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.14, metalness: 0.12 });

    const wedBodice = this.makeTorsoShell(
      [
        [0.298, 0.0],
        [0.292, 0.14],
        [0.242, 0.29]
      ],
      36,
      satinMat
    );
    wedBodice.castShadow = true;
    wedBody.add(wedBodice);

    // Flared ivory pleated pet-gown skirt around the back torso
    const wedSkirtGeo = makePleatedSkirtGeometry(
      [
        [0.40, -0.37],
        [0.37, -0.22],
        [0.32, -0.08],
        [0.30, 0.02]
      ],
      48,
      14,
      0.036
    );
    wedSkirtGeo.scale(1.08, 1.0, 0.88);
    const wedSkirt = new THREE.Mesh(wedSkirtGeo, satinMat);
    wedSkirt.position.copy(AxolotlModel.TORSO_POS);
    wedSkirt.rotation.x = AxolotlModel.TORSO_ROT_X;
    wedSkirt.castShadow = true;
    wedSkirt.receiveShadow = true;
    wedBody.add(wedSkirt);

    // Pearl necklace trim around the neck collar
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), pearlMat);
      p.position.set(
        Math.cos(a) * 0.255,
        0.415 + Math.sin(a) * 0.21,
        0.285 - Math.sin(a) * 0.03
      );
      wedBody.add(p);
    }

    // Puffy princess shoulder sleeves over front shoulders
    for (const s of [-1, 1]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), satinMat);
      puff.scale.set(1.0, 0.9, 1.05);
      puff.position.set(s * 0.26, 0.34, 0.19);
      puff.castShadow = true;
      wedBody.add(puff);
    }

    // Rose-pink satin waist sash + sculpted bow on top of the back
    const wedSash = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.028, 12, 32), roseRibbonMat);
    wedSash.scale.set(1.06, 0.86, 1);
    wedSash.position.set(0, 0.365, -0.02);
    wedSash.rotation.x = -0.16;
    wedBody.add(wedSash);

    const wedBackBow = makeSculptedBow(0xf48fb1, 1.08, true);
    wedBackBow.position.set(0, 0.635, -0.06);
    wedBackBow.rotation.x = -Math.PI / 2 + 0.16;
    wedBody.add(wedBackBow);

    // Delicate gold & pearl tiara + sheer tulle veil flowing gracefully above back
    const wedHead = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6c959, metalness: 0.72, roughness: 0.24 });
    const tiaraCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.35, 0.14),
      new THREE.Vector3(-0.08, 0.44, 0.19),
      new THREE.Vector3(0.0, 0.47, 0.21),
      new THREE.Vector3(0.08, 0.44, 0.19),
      new THREE.Vector3(0.15, 0.35, 0.14)
    ]);
    const tiaraBand = new THREE.Mesh(new THREE.TubeGeometry(tiaraCurve, 18, 0.015, 8, false), goldMat);
    wedHead.add(tiaraBand);
    const roseMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.2, metalness: 0.1 });
    for (let i = 0; i < 5; i++) {
      const pt = tiaraCurve.getPoint(0.15 + i * 0.175);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(i === 2 ? 0.03 : 0.02, 12, 10),
        i % 2 === 1 ? roseMat : pearlMat
      );
      gem.position.set(pt.x, pt.y + 0.022, pt.z + 0.008);
      wedHead.add(gem);
    }

    const veilMat = new THREE.MeshStandardMaterial({
      color: 0xfffaff,
      roughness: 0.3,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const veilGeo = new THREE.CylinderGeometry(0.14, 0.38, 0.72, 24, 10, true, Math.PI * 0.68, Math.PI * 0.64);
    const vPos = veilGeo.attributes.position;
    for (let i = 0; i < vPos.count; i++) {
      const vx = vPos.getX(i);
      const vy = vPos.getY(i);
      const vz = vPos.getZ(i);
      const t = (0.36 - vy) / 0.72;
      const angle = Math.atan2(vx, vz);
      const ripple = Math.sin(angle * 10) * 0.022 * t;
      vPos.setX(i, vx + Math.sin(angle) * ripple);
      vPos.setZ(i, vz - t * 0.14 + Math.cos(angle) * ripple);
    }
    veilGeo.computeVertexNormals();
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.position.set(0, 0.18, -0.34);
    veil.rotation.x = 0.72;
    veil.userData.noContour = true;
    wedHead.add(veil);

    this.bodyPivot.add(wedBody);
    this.headGroup.add(wedHead);
    this.registerOutfit("wedding_dress", [wedBody, wedHead]);

    // -------------------------------------------------------------------------
    // 5. FORMAL TUXEDO (Slavnostní oblek — Sleek Four-Legged Pet Tuxedo)
    // -------------------------------------------------------------------------
    const tuxBody = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.54 });
    const lapelMat = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.28 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

    const jacket = this.makeTorsoShell(
      [
        [0.25, -0.26],
        [0.298, -0.10],
        [0.30, 0.08],
        [0.28, 0.21],
        [0.235, 0.30]
      ],
      34,
      suitMat
    );
    jacket.castShadow = true;
    tuxBody.add(jacket);

    // Crisp white dress shirt collar + front chest V
    const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 16), shirtMat);
    shirtV.rotation.x = Math.PI - 0.35;
    shirtV.scale.set(1, 1, 0.38);
    shirtV.position.set(0, 0.34, 0.325);
    tuxBody.add(shirtV);

    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.20, 0.036, 3, 0.014), lapelMat);
      lapel.position.set(s * 0.085, 0.36, 0.325);
      lapel.rotation.z = s * 0.28;
      lapel.rotation.x = -0.35;
      tuxBody.add(lapel);

      const sl = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.025, 10, 18), suitMat);
      sl.rotation.x = Math.PI / 2;
      sl.position.set(s * 0.24, 0.18, 0.20);
      tuxBody.add(sl);
    }

    // Two little brass buttons on the back & crimson bow tie at front neck
    for (let i = 0; i < 2; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), brassMat);
      btn.position.set(0, 0.61 - i * 0.018, 0.06 - i * 0.12);
      tuxBody.add(btn);
    }
    const bowTie = makeSculptedBow(0xf43f5e, 0.92, false);
    bowTie.position.set(0, 0.415, 0.345);
    tuxBody.add(bowTie);

    this.bodyPivot.add(tuxBody);
    this.registerOutfit("tuxedo", [tuxBody]);

    // -------------------------------------------------------------------------
    // 6. HALLOWEEN PUMPKIN COSTUME (Dýňový kostým — Plump 4-Legged Pumpkin)
    // -------------------------------------------------------------------------
    const pumpBody = new THREE.Group();
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.48 });
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x3b1d0a });

    const pumpGeo = new THREE.SphereGeometry(0.37, 36, 24);
    const pPos = pumpGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      const z = pPos.getZ(i);
      const angle = Math.atan2(y, x);
      const rib = 1 + 0.075 * Math.abs(Math.sin(angle * 5));
      pPos.setX(i, x * rib * 0.94);
      pPos.setY(i, y * rib * 0.78);
      pPos.setZ(i, z * 1.12);
    }
    pumpGeo.computeVertexNormals();
    const pumpMesh = new THREE.Mesh(pumpGeo, pumpMat);
    pumpMesh.position.set(0, 0.37, -0.02);
    pumpMesh.rotation.x = -0.14;
    pumpMesh.castShadow = true;
    pumpBody.add(pumpMesh);

    // Cute smiling jack-o'-lantern face on both flanks
    for (const side of [-1, 1]) {
      const jEye1 = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.052, 3), faceMat);
      jEye1.position.set(side * 0.365, 0.42, 0.06);
      jEye1.rotation.y = side * Math.PI / 2;
      const jEye2 = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.052, 3), faceMat);
      jEye2.position.set(side * 0.365, 0.42, -0.08);
      jEye2.rotation.y = side * Math.PI / 2;
      pumpBody.add(jEye1, jEye2);
    }

    // Green leafy collar around neck
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.19, 10), leafMat);
      leaf.scale.set(1, 1, 0.35);
      leaf.position.set(Math.cos(a) * 0.24, 0.42 + Math.sin(a) * 0.20, 0.26);
      leaf.rotation.z = -Math.cos(a) * 1.1;
      leaf.rotation.x = 0.6;
      leaf.castShadow = true;
      pumpBody.add(leaf);
    }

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
    // 7. WIZARD / WITCH CAPE (Čarodějnický plášť — Starry Four-Legged Cloak)
    // -------------------------------------------------------------------------
    const wizBody = new THREE.Group();
    const robeMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      roughness: 0.46,
      side: THREE.DoubleSide
    });
    const wizGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.55,
      roughness: 0.28
    });

    const robeGeo = makePleatedSkirtGeometry(
      [
        [0.37, -0.34],
        [0.34, -0.16],
        [0.305, 0.06],
        [0.265, 0.22],
        [0.235, 0.30]
      ],
      40,
      10,
      0.02
    );
    robeGeo.scale(1.08, 1.0, 0.88);
    const robe = new THREE.Mesh(robeGeo, robeMat);
    robe.position.copy(AxolotlModel.TORSO_POS);
    robe.rotation.x = AxolotlModel.TORSO_ROT_X;
    robe.castShadow = true;
    wizBody.add(robe);

    const wizCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 10, 28), wizGoldMat);
    wizCollar.scale.set(1.06, 0.86, 1);
    wizCollar.position.set(0, 0.41, 0.28);
    wizCollar.rotation.x = -0.16;

    const wizHem = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.022, 10, 32), wizGoldMat);
    wizHem.scale.set(1.08, 0.88, 1);
    wizHem.position.set(0, 0.305, -0.35);
    wizHem.rotation.x = -0.16;
    wizBody.add(wizCollar, wizHem);

    // Golden stars decorating the starry cloak
    const starSpots: [number, number, number][] = [
      [0, 0.62, 0.04],
      [-0.24, 0.52, -0.06],
      [0.24, 0.52, -0.06],
      [-0.18, 0.55, -0.22],
      [0.18, 0.55, -0.22],
      [0, 0.58, -0.18]
    ];
    for (const [sx, sy, sz] of starSpots) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), wizGoldMat);
      st.position.set(sx, sy, sz);
      wizBody.add(st);
    }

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
    // 8. BAT COSTUME (Netopýří kostým — Four-Legged Bat Onesie + Back Wings)
    // -------------------------------------------------------------------------
    const batBody = new THREE.Group();
    const batMat = new THREE.MeshStandardMaterial({ color: 0x3b1759, roughness: 0.55 });
    const batBellyMat = new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.58 });

    const onesie = this.makeTorsoShell(
      [
        [0.245, -0.28],
        [0.298, -0.12],
        [0.30, 0.08],
        [0.28, 0.21],
        [0.235, 0.30]
      ],
      34,
      batMat
    );
    onesie.castShadow = true;
    batBody.add(onesie);

    const batBelly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), batBellyMat);
    batBelly.scale.set(0.88, 0.45, 1.25);
    batBelly.position.set(0, 0.19, 0.02);
    batBelly.rotation.x = -0.16;
    batBody.add(batBelly);

    // Sculpted scalloped bat wings perched cleanly on top of the horizontal back
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.08);
    wingShape.quadraticCurveTo(0.26, 0.28, 0.54, 0.22);
    wingShape.quadraticCurveTo(0.46, 0.02, 0.38, -0.05);
    wingShape.quadraticCurveTo(0.28, 0.04, 0.22, -0.09);
    wingShape.quadraticCurveTo(0.13, 0.02, 0.0, -0.10);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3
    });

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, batMat);
      wing.scale.x = s;
      wing.position.set(s * 0.12, 0.58, -0.04);
      wing.rotation.set(-0.25, -s * 0.28, s * 0.18);
      wing.castShadow = true;
      batBody.add(wing);
    }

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
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.08 });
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
    const gogGlass = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65, roughness: 0.08 });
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

    // 7. Cozy Knitted Scarf (snug around neck of four-legged body)
    const scarfGroup = new THREE.Group();
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.72 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.056, 14, 28), scarfMat);
    ring.scale.set(1.06, 0.88, 1);
    ring.position.set(0, 0.43, 0.29);
    ring.rotation.x = -0.25;
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.10, 0.21, 0.05, 3, 0.02), scarfMat);
    tail.position.set(0.14, 0.30, 0.35);
    tail.rotation.z = 0.18;
    tail.rotation.x = -0.2;
    scarfGroup.add(ring, tail);
    scarfGroup.visible = false;
    this.bodyPivot.add(scarfGroup);
    this.accessoryMeshes.set("scarf", scarfGroup);

    // 8. Cute Rounded Backpack (resting neatly on top of horizontal back)
    const packGroup = new THREE.Group();
    const packMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 });
    const packMain = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.16, 0.30, 4, 0.058), packMat);
    const packPocket = new THREE.Mesh(
      new RoundedBoxGeometry(0.22, 0.06, 0.14, 4, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    packPocket.position.set(0, 0.085, -0.05);
    packGroup.add(packMain, packPocket);
    packGroup.position.set(0, 0.62, -0.06);
    packGroup.rotation.x = -0.16;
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
    const scales = [0.76, 0.82, 0.90, 0.98, 1.05];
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

    // Natural eye blinking — open eye group (including white catchlights) hides completely when closed!
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && activeMood !== "sleep") {
      this.blinkDuration = 0.14;
      this.blinkTimer = 2.4 + Math.random() * 2.6;
    }
    if (this.blinkDuration > 0) this.blinkDuration -= dt;
    const eyesClosed =
      this.forceBlink !== null ? this.forceBlink : activeMood === "sleep" || this.blinkDuration > 0;
    for (let i = 0; i < this.eyeOpenGroups.length; i++) {
      this.eyeOpenGroups[i].visible = !eyesClosed;
      this.eyeClosedGroups[i].visible = eyesClosed;
    }

    // Soft gill & tail idle sway (gently horizontal gills!)
    const gillSpeed = activeMood === "happy" || activeMood === "dance" || activeMood === "swim" ? 7.5 : 2.6;
    this.leftGills.forEach((g, i) => {
      g.rotation.y = 0.14 + Math.sin(elapsed * gillSpeed + i * 0.5) * 0.09;
    });
    this.rightGills.forEach((g, i) => {
      g.rotation.y = -0.14 - Math.sin(elapsed * gillSpeed + i * 0.5) * 0.09;
    });

    const tailSpeed = activeMood === "walk" || activeMood === "swim" ? 9.5 : activeMood === "happy" ? 11 : 3.2;
    this.tailGroup.rotation.y = Math.sin(elapsed * tailSpeed) * (activeMood === "sleep" ? 0.05 : 0.28);

    // Reset default four-legged transforms
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);
    this.headGroup.rotation.set(0, 0, 0);
    for (const paw of this.paws) paw.rotation.set(0, 0, 0);

    if (activeMood === "walk") {
      // Lively, smooth four-legged diagonal trot (FL+BR together, FR+BL opposite)
      const cycle = elapsed * 10.5;
      const swing = Math.sin(cycle) * 0.48;
      this.bodyPivot.position.y = Math.abs(Math.sin(cycle)) * 0.065;
      this.bodyPivot.rotation.z = Math.sin(cycle) * 0.055;
      this.headGroup.rotation.z = -Math.sin(cycle) * 0.04;
      this.paws[0].rotation.x = swing;  // front-left
      this.paws[1].rotation.x = -swing; // front-right
      this.paws[2].rotation.x = -swing; // back-left
      this.paws[3].rotation.x = swing;  // back-right
    } else if (activeMood === "swim") {
      // Happy 4-paw swimming paddle
      const cycle = elapsed * 7.2;
      const paddle = Math.sin(cycle) * 0.58;
      this.bodyPivot.position.y = 0.08 + Math.sin(cycle * 0.6) * 0.06;
      this.bodyPivot.rotation.x = 0.08 + Math.sin(cycle * 0.5) * 0.06;
      this.bodyPivot.rotation.z = Math.sin(cycle * 0.8) * 0.07;
      this.paws[0].rotation.x = 0.4 + paddle;
      this.paws[1].rotation.x = 0.4 - paddle;
      this.paws[2].rotation.x = 0.45 - paddle;
      this.paws[3].rotation.x = 0.45 + paddle;
    } else if (activeMood === "twirl") {
      this.twirlProgress = Math.min(1, this.twirlProgress + dt * 1.35);
      const ease = 1 - Math.pow(1 - this.twirlProgress, 3);
      this.bodyPivot.rotation.y = ease * Math.PI * 2;
      this.bodyPivot.position.y = Math.sin(this.twirlProgress * Math.PI) * 0.22;
      this.paws[0].rotation.x = -0.35;
      this.paws[1].rotation.x = -0.35;
      this.paws[2].rotation.x = 0.35;
      this.paws[3].rotation.x = 0.35;
    } else if (activeMood === "dig") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8)) * 0.035;
      this.bodyPivot.rotation.x = 0.12;
      this.headGroup.rotation.x = 0.18 + Math.sin(elapsed * 12) * 0.08;
      this.paws[0].rotation.x = -0.75 + Math.sin(elapsed * 14) * 0.45;
      this.paws[1].rotation.x = -0.75 - Math.sin(elapsed * 14) * 0.45;
    } else if (activeMood === "happy") {
      const hop = Math.abs(Math.sin(elapsed * 8.5));
      this.bodyPivot.position.y = hop * 0.18;
      this.bodyPivot.rotation.x = -hop * 0.14;
      this.headGroup.rotation.z = Math.sin(elapsed * 8.5) * 0.12;
      this.paws[0].rotation.x = -hop * 0.45;
      this.paws[1].rotation.x = -hop * 0.45;
      this.paws[2].rotation.x = hop * 0.32;
      this.paws[3].rotation.x = hop * 0.32;
    } else if (activeMood === "wave") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.05;
      this.bodyPivot.rotation.x = -0.10;
      this.paws[1].rotation.x = -1.25;
      this.paws[1].rotation.z = -0.55 + Math.sin(elapsed * 12) * 0.35;
      this.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.1;
    } else if (activeMood === "chomp") {
      this.headGroup.rotation.x = Math.sin(elapsed * 15) * 0.16;
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.05;
    } else if (activeMood === "dance" || activeMood === "sing") {
      const bounce = Math.abs(Math.sin(elapsed * 7.2));
      this.bodyPivot.position.y = bounce * 0.13;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 7.2) * 0.11;
      this.headGroup.rotation.y = Math.sin(elapsed * 3.6) * 0.18;
      this.paws[0].rotation.x = -0.25 + Math.sin(elapsed * 7.2) * 0.35;
      this.paws[1].rotation.x = -0.25 - Math.sin(elapsed * 7.2) * 0.35;
    } else if (activeMood === "sleep") {
      const breath = 1 + Math.sin(elapsed * 1.8) * 0.028;
      this.bodyPivot.scale.set(breath, 1 / Math.sqrt(breath), breath);
      this.bodyPivot.position.y = -0.04 + Math.sin(elapsed * 1.8) * 0.012;
      this.headGroup.rotation.x = 0.24;
      this.headGroup.rotation.z = 0.14;
      for (const paw of this.paws) paw.rotation.x = 0.22;
    } else {
      // Gentle breathing idle on all four cute paws
      const breath = Math.sin(elapsed * 2.2);
      this.bodyPivot.position.y = breath * 0.014;
      this.headGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.03;
    }
  }
}
