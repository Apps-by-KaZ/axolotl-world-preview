import * as THREE from "three";
import {
  AXOLOTL_COLORS,
  type AccessoryId,
  type AccessorySlot,
  type ColorId,
  type OutfitId
} from "../state/GameState";
import { makeSoftShadowTexture } from "./ProceduralTextures";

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

  // Delicate 4-point diamond sparkle glint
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

    // Cozy braided woven nest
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

    // Translucent glossy pearl egg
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
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), crackMat);
      crack.position.set((i - 1) * 0.11, 0.06 + (i % 2) * 0.08, 0.4);
      crack.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
      crack.visible = false;
      this.crackGroup.add(crack);
    }
    this.eggMesh.add(this.crackGroup);

    // Gentle floating glitters around the nest (not circling above like dizzy stars)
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
  private paws: THREE.Mesh[] = [];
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
    // Grounded soft contact shadow directly under axolotl
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 1.38),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false, opacity: 0.78 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.userData.noContour = true;
    this.root.add(shadow);

    this.root.add(this.bodyPivot);

    // Velvety-glossy Pixar toy MeshPhysicalMaterial
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7a8c4,
      roughness: 0.4,
      metalness: 0.02,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      sheen: 0.38,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0xfff5f8),
      envMapIntensity: 0.85
    });

    this.bellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe3ee,
      roughness: 0.48,
      sheen: 0.3,
      sheenColor: new THREE.Color(0xffffff)
    });

    this.gillMat = new THREE.MeshPhysicalMaterial({
      color: 0xf25c96,
      roughness: 0.32,
      clearcoat: 0.4,
      sheen: 0.35,
      envMapIntensity: 0.9
    });

    this.finMat = new THREE.MeshPhysicalMaterial({
      color: 0xf484a3,
      roughness: 0.22,
      clearcoat: 0.48,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide
    });

    this.irisRingMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.15,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.22
    });

    // Plump rounded torso
    const torsoGeo = new THREE.SphereGeometry(0.42, 32, 28);
    torsoGeo.scale(0.96, 0.86, 1.18);
    const torso = new THREE.Mesh(torsoGeo, this.bodyMat);
    torso.position.set(0, 0.45, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData.interact = "axolotl";
    this.bodyPivot.add(torso);

    const bellyGeo = new THREE.SphereGeometry(0.32, 24, 20);
    bellyGeo.scale(0.85, 0.65, 1.05);
    const belly = new THREE.Mesh(bellyGeo, this.bellyMat);
    belly.position.set(0, 0.36, 0.1);
    this.bodyPivot.add(belly);

    // 4 cute little paws
    const pawGeo = new THREE.CapsuleGeometry(0.088, 0.14, 10, 14);
    const pawCoords: [number, number, number, number][] = [
      [-0.28, 0.19, 0.24, 0.25],
      [0.28, 0.19, 0.24, -0.25],
      [-0.28, 0.19, -0.22, 0.2],
      [0.28, 0.19, -0.22, -0.2]
    ];
    for (const [x, y, z, rz] of pawCoords) {
      const paw = new THREE.Mesh(pawGeo, this.bodyMat);
      paw.position.set(x, y, z);
      paw.rotation.z = rz;
      paw.castShadow = true;
      this.paws.push(paw);
      this.bodyPivot.add(paw);
    }

    // Wagging tail + translucent dorsal/tail fin
    this.tailGroup.position.set(0, 0.42, -0.42);
    const tailGeo = new THREE.ConeGeometry(0.24, 0.8, 22);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.scale(0.85, 0.85, 1);
    const tailMesh = new THREE.Mesh(tailGeo, this.bodyMat);
    tailMesh.position.set(0, 0, -0.34);
    tailMesh.castShadow = true;
    this.tailGroup.add(tailMesh);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0.12);
    finShape.quadraticCurveTo(0.34, 0.38, 0.74, 0.08);
    finShape.quadraticCurveTo(0.45, -0.18, 0, -0.1);
    const finGeo = new THREE.ShapeGeometry(finShape, 20);
    finGeo.rotateY(Math.PI / 2);
    const tailFin = new THREE.Mesh(finGeo, this.finMat);
    tailFin.position.set(0, 0.04, -0.02);
    this.tailGroup.add(tailFin);
    this.bodyPivot.add(this.tailGroup);

    // Big round expressive head
    this.headGroup.position.set(0, 0.86, 0.22);
    const headGeo = new THREE.SphereGeometry(0.49, 36, 32);
    headGeo.scale(1.12, 0.94, 0.98);
    const headMesh = new THREE.Mesh(headGeo, this.bodyMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData.interact = "axolotl";
    this.headGroup.add(headMesh);

    // Multi-layered sparkling 3D eyes with subtle iris ring & dual catchlights
    const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x160f24, roughness: 0.04, clearcoat: 1.0, envMapIntensity: 1.4 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xff6b9d, roughness: 0.55, transparent: true, opacity: 0.55 });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.21, 0.05, 0.41);

      const irisRing = new THREE.Mesh(new THREE.SphereGeometry(0.122, 22, 22), this.irisRingMat);
      irisRing.scale.set(1, 1.08, 0.52);
      eyeGroup.add(irisRing);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 22), pupilMat);
      pupil.scale.set(1, 1.08, 0.65);
      pupil.position.z = 0.014;
      eyeGroup.add(pupil);

      const shine1 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), whiteMat);
      shine1.position.set(side * 0.028, 0.045, 0.08);
      eyeGroup.add(shine1);

      const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), whiteMat);
      shine2.position.set(-side * 0.03, -0.032, 0.078);
      eyeGroup.add(shine2);

      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        this.bodyMat
      );
      lid.scale.set(1.02, 1.1, 0.72);
      lid.rotation.x = -Math.PI * 0.55;
      lid.visible = false;
      eyeGroup.add(lid);
      this.eyelids.push(lid);

      this.headGroup.add(eyeGroup);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), blushMat);
      blush.scale.set(1.35, 0.75, 0.35);
      blush.position.set(side * 0.31, -0.08, 0.365);
      this.headGroup.add(blush);
    }

    // Cute "w" smile
    const smileMat = new THREE.MeshStandardMaterial({ color: 0x5c2a42, roughness: 0.4 });
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 10, 18, Math.PI), smileMat);
      arc.position.set(side * 0.04, -0.075, 0.468);
      arc.rotation.z = Math.PI;
      this.headGroup.add(arc);
    }

    // 6 Sculpted Feathery Gills (3 per side)
    const gillAngles = [0.46, 0.05, -0.36];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const gill = new THREE.Group();
        gill.position.set(side * 0.48, 0.14 - i * 0.14, 0.04 - i * 0.05);
        gill.rotation.z = side * (gillAngles[i] - 0.18);
        gill.rotation.y = -side * 0.25;

        const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.25, 8, 12), this.gillMat);
        stalk.rotation.z = Math.PI / 2;
        stalk.position.x = side * 0.14;
        stalk.castShadow = true;
        gill.add(stalk);

        for (let f = 0; f < 4; f++) {
          const frond = new THREE.Mesh(new THREE.SphereGeometry(0.056 - f * 0.006, 12, 10), this.gillMat);
          frond.scale.set(0.8, 1.45, 0.72);
          frond.position.set(side * (0.08 + f * 0.068), 0.062, 0);
          gill.add(frond);
        }

        if (side === -1) this.leftGills.push(gill);
        else this.rightGills.push(gill);
        this.headGroup.add(gill);
      }
    }

    this.bodyPivot.add(this.headGroup);
    this.buildFullOutfits();
    this.buildAccessories();
    this.buildAmbientSparkles();
  }

  /** Soft magical glitters floating AROUND the axolotl's body & space (NO dizzy stars above head!). */
  private buildAmbientSparkles(): void {
    const tints = [
      "rgba(255,236,179,0.92)",
      "rgba(255,204,230,0.92)",
      "rgba(186,230,253,0.92)",
      "rgba(233,213,255,0.92)"
    ];
    const texs = tints.map((c) => makeSparkleMoteTexture(c));
    for (let i = 0; i < 16; i++) {
      // Spread gently around the sides/back/front space, avoiding directly over the head
      const angle = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
      const radius = 0.65 + (i % 4) * 0.19;
      const height = 0.16 + ((i * 7) % 10) * 0.105;
      const basePos = new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      const mat = new THREE.SpriteMaterial({
        map: texs[i % texs.length],
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const sp = new THREE.Sprite(mat);
      const baseScale = 0.12 + (i % 3) * 0.045;
      sp.scale.set(baseScale, baseScale, 1);
      sp.position.copy(basePos);
      sp.userData.noContour = true;
      this.root.add(sp);
      this.ambientSparkles.push({
        sprite: sp,
        basePos,
        phase: i * 0.93,
        speed: 1.05 + (i % 4) * 0.28,
        baseScale
      });
    }
  }

  private registerOutfit(id: OutfitId, parts: THREE.Object3D[]): void {
    for (const p of parts) p.visible = false;
    this.outfitMeshes.set(id, parts);
  }

  /** Complete 3D full-body outfits covering the axolotl torso nicely! */
  private buildFullOutfits(): void {
    // --- 1. COZY PASTEL HOODIE (Mikina) ---
    const hoodie = new THREE.Group();
    const hoodieMat = new THREE.MeshPhysicalMaterial({ color: 0x6ee7b7, roughness: 0.72, sheen: 0.55, sheenColor: new THREE.Color(0xd1fae5) });
    const hoodieTrimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
    const hShellGeo = new THREE.SphereGeometry(0.455, 28, 24);
    hShellGeo.scale(1.0, 0.88, 1.18);
    const hShell = new THREE.Mesh(hShellGeo, hoodieMat);
    hShell.position.set(0, 0.46, 0.01);
    hShell.castShadow = true;
    hoodie.add(hShell);
    // Ribbed waist cuff
    const hCuff = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 10, 26), hoodieTrimMat);
    hCuff.rotation.x = Math.PI / 2;
    hCuff.scale.set(1.02, 1.15, 1);
    hCuff.position.set(0, 0.26, 0.01);
    hoodie.add(hCuff);
    // Fluffy hood resting behind neck
    const hHood = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.11, 12, 24, Math.PI * 1.25), hoodieMat);
    hHood.position.set(0, 0.68, -0.18);
    hHood.rotation.x = 0.55;
    hHood.rotation.z = -0.35;
    hoodie.add(hHood);
    // Front kangaroo pocket & drawstrings
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.08), hoodieTrimMat);
    pocket.position.set(0, 0.36, 0.46);
    hoodie.add(pocket);
    for (const s of [-1, 1]) {
      const str = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.14, 6, 8), hoodieTrimMat);
      str.position.set(s * 0.08, 0.56, 0.44);
      str.rotation.z = s * 0.12;
      hoodie.add(str);
    }
    this.bodyPivot.add(hoodie);
    this.registerOutfit("hoodie", [hoodie]);

    // --- 2. CUTE OVERALLS & STRIPED SHIRT (Lacláče) ---
    const overalls = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.65 });
    const denimMat = new THREE.MeshPhysicalMaterial({ color: 0x3b82f6, roughness: 0.78, sheen: 0.35 });
    const btnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.75 });
    const oShirtGeo = new THREE.SphereGeometry(0.445, 26, 22);
    oShirtGeo.scale(1.0, 0.87, 1.16);
    const oShirt = new THREE.Mesh(oShirtGeo, shirtMat);
    oShirt.position.set(0, 0.46, 0.01);
    oShirt.castShadow = true;
    overalls.add(oShirt);
    // Cute coral stripe band across chest
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 8, 28), stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.scale.set(1.0, 1.14, 1);
    stripe.position.set(0, 0.5, 0.01);
    overalls.add(stripe);
    // Lower denim shorts/pants shell
    const denimLower = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.41, 0.25, 26), denimMat);
    denimLower.scale.set(1.0, 1, 1.12);
    denimLower.position.set(0, 0.33, 0);
    denimLower.castShadow = true;
    overalls.add(denimLower);
    // Front bib + straps + gold buttons
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.09), denimMat);
    bib.position.set(0, 0.48, 0.45);
    overalls.add(bib);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.26), denimMat);
      strap.position.set(s * 0.14, 0.62, 0.18);
      strap.rotation.x = 0.25;
      overalls.add(strap);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), btnMat);
      btn.position.set(s * 0.11, 0.54, 0.5);
      overalls.add(btn);
    }
    this.bodyPivot.add(overalls);
    this.registerOutfit("overalls", [overalls]);

    // --- 3. PASTEL SUNDRESS (Letní šatičky) ---
    const sundress = new THREE.Group();
    const dressMat = new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.52, sheen: 0.55, sheenColor: new THREE.Color(0xffe4e6) });
    const ruffleMat = new THREE.MeshPhysicalMaterial({ color: 0xffe4e6, roughness: 0.5, sheen: 0.4 });
    const sBodiceGeo = new THREE.SphereGeometry(0.445, 26, 22);
    sBodiceGeo.scale(1.0, 0.85, 1.15);
    const sBodice = new THREE.Mesh(sBodiceGeo, dressMat);
    sBodice.position.set(0, 0.47, 0.01);
    sBodice.castShadow = true;
    sundress.add(sBodice);
    // Flared ruffled skirt
    const sSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.62, 0.34, 28), dressMat);
    sSkirt.scale.set(1.02, 1, 1.1);
    sSkirt.position.set(0, 0.31, -0.01);
    sSkirt.castShadow = true;
    sundress.add(sSkirt);
    const sHem = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.045, 10, 32), ruffleMat);
    sHem.rotation.x = Math.PI / 2;
    sHem.scale.set(1.02, 1.1, 1);
    sHem.position.set(0, 0.15, -0.01);
    sundress.add(sHem);
    // Puff sleeves & waist ribbon
    for (const s of [-1, 1]) {
      const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), ruffleMat);
      sleeve.position.set(s * 0.38, 0.54, 0.18);
      sundress.add(sleeve);
    }
    const sBelt = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 8, 28), ruffleMat);
    sBelt.rotation.x = Math.PI / 2;
    sBelt.scale.set(1.0, 1.14, 1);
    sBelt.position.set(0, 0.46, 0.01);
    sundress.add(sBelt);
    this.bodyPivot.add(sundress);
    this.registerOutfit("sundress", [sundress]);

    // --- 4. FLUFFY WEDDING / PRINCESS GOWN (Svatební šaty) ---
    const weddingBody = new THREE.Group();
    const satinMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbf4ee,
      roughness: 0.28,
      clearcoat: 0.32,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xffffff)
    });
    const tulleMat = new THREE.MeshPhysicalMaterial({
      color: 0xfce7f3,
      roughness: 0.42,
      sheen: 0.65,
      transparent: true,
      opacity: 0.92
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfff8f0, roughness: 0.15, clearcoat: 0.9, metalness: 0.1 });

    const wBodiceGeo = new THREE.SphereGeometry(0.45, 28, 24);
    wBodiceGeo.scale(1.0, 0.86, 1.14);
    const wBodice = new THREE.Mesh(wBodiceGeo, satinMat);
    wBodice.position.set(0, 0.48, 0.01);
    wBodice.castShadow = true;
    weddingBody.add(wBodice);

    // Multi-tiered voluminous tulle ballgown skirt
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 0.26, 32), satinMat);
    tier1.scale.set(1.02, 1, 1.12);
    tier1.position.set(0, 0.36, -0.02);
    tier1.castShadow = true;
    weddingBody.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.78, 0.24, 32), tulleMat);
    tier2.scale.set(1.04, 1, 1.14);
    tier2.position.set(0, 0.21, -0.03);
    tier2.castShadow = true;
    weddingBody.add(tier2);

    // Scalloped tulle ruffles & pearl waist belt
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), pearlMat);
      pearl.position.set(Math.cos(a) * 0.44, 0.49, Math.sin(a) * 0.5);
      weddingBody.add(pearl);
    }
    // Tiny pink rosebud accent at waist
    const rose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 }));
    rose.position.set(0, 0.49, 0.52);
    weddingBody.add(rose);
    this.bodyPivot.add(weddingBody);

    // Delicate translucent bridal veil & pearl headband on head!
    const weddingHead = new THREE.Group();
    const veilMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.25,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide
    });
    const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 0.75, 22, 1, true, Math.PI * 0.55, Math.PI * 0.9), veilMat);
    veil.position.set(0, 0.14, -0.25);
    veil.rotation.x = 0.28;
    weddingHead.add(veil);
    const tiaraBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 22), pearlMat);
    tiaraBand.rotation.x = Math.PI / 2 - 0.18;
    tiaraBand.position.set(0, 0.44, -0.02);
    weddingHead.add(tiaraBand);
    this.headGroup.add(weddingHead);
    this.registerOutfit("wedding_dress", [weddingBody, weddingHead]);

    // --- 5. CUTE FORMAL TUXEDO (Slavnostní oblek) ---
    const tux = new THREE.Group();
    const tuxMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.52, sheen: 0.35 });
    const whiteShirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const bowTieMat = new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.35, clearcoat: 0.35 });
    const tShellGeo = new THREE.SphereGeometry(0.452, 28, 24);
    tShellGeo.scale(1.0, 0.88, 1.17);
    const tShell = new THREE.Mesh(tShellGeo, tuxMat);
    tShell.position.set(0, 0.46, 0.01);
    tShell.castShadow = true;
    tux.add(tShell);
    // White shirt V-front
    const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 4), whiteShirtMat);
    shirtV.rotation.x = Math.PI;
    shirtV.rotation.y = Math.PI / 4;
    shirtV.position.set(0, 0.52, 0.46);
    tux.add(shirtV);
    // Oversized cute bow tie
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 10), bowTieMat);
      wing.rotation.z = s * Math.PI / 2;
      wing.position.set(s * 0.08, 0.64, 0.48);
      tux.add(wing);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), bowTieMat);
    knot.position.set(0, 0.64, 0.49);
    tux.add(knot);
    // Gold buttons
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), btnMat);
      b.position.set(0, 0.46 - i * 0.09, 0.52);
      tux.add(b);
    }
    this.bodyPivot.add(tux);
    this.registerOutfit("tuxedo", [tux]);

    // --- 6. HALLOWEEN PUMPKIN COSTUME (Dýňový kostým) ---
    const pumpkinBody = new THREE.Group();
    const pumpMat = new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.46, clearcoat: 0.25 });
    const leafCollarMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.8 });
    // Ribbed plump pumpkin suit
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), pumpMat);
      rib.scale.set(0.85, 1.05, 0.95);
      rib.position.set(Math.cos(a) * 0.2, 0.45, Math.sin(a) * 0.24);
      rib.castShadow = true;
      pumpkinBody.add(rib);
    }
    // Cute jack-o-lantern smile decal on front
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x431407 });
    for (const s of [-1, 1]) {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.06, 3), faceMat);
      tri.position.set(s * 0.1, 0.5, 0.51);
      pumpkinBody.add(tri);
    }
    // Green leafy collar ruff around neck
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 5), leafCollarMat);
      lf.position.set(Math.cos(a) * 0.34, 0.67, Math.sin(a) * 0.34);
      lf.rotation.x = Math.PI / 2 - 0.35;
      lf.rotation.z = -a;
      pumpkinBody.add(lf);
    }
    this.bodyPivot.add(pumpkinBody);

    // Cute pumpkin-stem beret cap on head!
    const pumpkinHead = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.08, 18), leafCollarMat);
    cap.position.set(0, 0.45, 0.02);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.18, 10), stemMat);
    stem.position.set(0, 0.56, 0.02);
    stem.rotation.z = 0.22;
    pumpkinHead.add(cap, stem);
    this.headGroup.add(pumpkinHead);
    this.registerOutfit("pumpkin", [pumpkinBody, pumpkinHead]);

    // --- 7. HALLOWEEN WITCH / WIZARD ROBE (Čarodějnický plášť) ---
    const wizardBody = new THREE.Group();
    const robeMat = new THREE.MeshPhysicalMaterial({ color: 0x4c1d95, roughness: 0.5, sheen: 0.55, sheenColor: new THREE.Color(0xc4b5fd) });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.7, emissive: 0xca8a04, emissiveIntensity: 0.25 });
    const wRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.64, 0.52, 28), robeMat);
    wRobe.scale.set(1.02, 1, 1.12);
    wRobe.position.set(0, 0.42, 0);
    wRobe.castShadow = true;
    wizardBody.add(wRobe);
    const wHem = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 30), goldTrimMat);
    wHem.rotation.x = Math.PI / 2;
    wHem.scale.set(1.02, 1.12, 1);
    wHem.position.set(0, 0.17, 0);
    wizardBody.add(wHem);
    // Tiny golden stars on robe
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.042), goldTrimMat);
      st.position.set(Math.cos(a) * 0.54, 0.34 + (i % 2) * 0.1, Math.sin(a) * 0.59);
      wizardBody.add(st);
    }
    this.bodyPivot.add(wizardBody);

    // Pointed starry wizard hat on head!
    const wizardHead = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.04, 26), robeMat);
    brim.position.set(0, 0.44, 0.02);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 20), robeMat);
    cone.position.set(0, 0.72, -0.02);
    cone.rotation.x = -0.18;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 22), goldTrimMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.set(0, 0.48, 0.01);
    wizardHead.add(brim, cone, hatBand);
    this.headGroup.add(wizardHead);
    this.registerOutfit("wizard", [wizardBody, wizardHead]);

    // --- 8. HALLOWEEN CUTE BAT COSTUME (Netopýří kostým) ---
    const batBody = new THREE.Group();
    const batMat = new THREE.MeshPhysicalMaterial({ color: 0x3b0764, roughness: 0.55, sheen: 0.45, sheenColor: new THREE.Color(0xa855f7) });
    const batAccentMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.5 });
    const bShellGeo = new THREE.SphereGeometry(0.45, 26, 22);
    bShellGeo.scale(1.0, 0.87, 1.16);
    const bShell = new THREE.Mesh(bShellGeo, batMat);
    bShell.position.set(0, 0.46, 0.01);
    bShell.castShadow = true;
    batBody.add(bShell);
    // Cute purple belly patch
    const bBelly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), batAccentMat);
    bBelly.scale.set(0.9, 0.8, 0.5);
    bBelly.position.set(0, 0.43, 0.43);
    batBody.add(bBelly);
    // Soft sculpted bat wings on back!
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.1);
    wingShape.quadraticCurveTo(0.28, 0.36, 0.56, 0.18);
    wingShape.quadraticCurveTo(0.42, -0.02, 0.38, -0.18);
    wingShape.quadraticCurveTo(0.24, -0.08, 0.16, -0.22);
    wingShape.quadraticCurveTo(0.08, -0.08, 0, -0.14);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 });
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, batMat);
      wing.position.set(s * 0.12, 0.54, -0.34);
      wing.scale.x = s;
      wing.rotation.y = s * -0.45;
      wing.castShadow = true;
      batBody.add(wing);
    }
    this.bodyPivot.add(batBody);

    // Adorable bat-ear headband!
    const batHead = new THREE.Group();
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), batMat);
      ear.position.set(s * 0.24, 0.5, 0.02);
      ear.rotation.z = s * -0.32;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), batAccentMat);
      inner.position.set(s * 0.24, 0.49, 0.06);
      inner.rotation.z = s * -0.32;
      batHead.add(ear, inner);
    }
    this.headGroup.add(batHead);
    this.registerOutfit("bat", [batBody, batHead]);
  }

  /** Cute accessories that layer cleanly ON TOP of any full outfit! */
  private buildAccessories(): void {
    // 1. Ribbon Bow
    const bow = new THREE.Group();
    const bowMat = new THREE.MeshPhysicalMaterial({ color: 0xff4d8d, roughness: 0.28, clearcoat: 0.5 });
    const leftLoop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 14), bowMat);
    leftLoop.scale.set(1.3, 0.85, 0.6);
    leftLoop.position.set(-0.11, 0, 0);
    const rightLoop = leftLoop.clone();
    rightLoop.position.set(0.11, 0, 0);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), bowMat);
    bow.add(leftLoop, rightLoop, knot);
    bow.position.set(0.22, 0.44, 0.16);
    bow.rotation.z = -0.35;
    bow.visible = false;
    this.headGroup.add(bow);
    this.accessoryMeshes.set("bow", bow);

    // 2. Crown
    const crown = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.18, metalness: 0.8 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.12, 20), goldMat);
    crown.add(band);
    const gemColors = [0xff4d8d, 0x38bdf8, 0xa855f7, 0x34d399, 0xfb923c];
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), goldMat);
      tip.position.set(Math.cos(angle) * 0.17, 0.1, Math.sin(angle) * 0.17);
      crown.add(tip);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 10, 10),
        new THREE.MeshStandardMaterial({ color: gemColors[i], emissive: gemColors[i], emissiveIntensity: 0.35 })
      );
      gem.position.set(Math.cos(angle) * 0.19, 0.01, Math.sin(angle) * 0.19);
      crown.add(gem);
    }
    crown.position.set(0, 0.5, 0.05);
    crown.visible = false;
    this.headGroup.add(crown);
    this.accessoryMeshes.set("crown", crown);

    // 3. Flower Wreath (Věneček)
    const wreath = new THREE.Group();
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.65 });
    const vine = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 8, 24), vineMat);
    vine.rotation.x = Math.PI / 2;
    wreath.add(vine);
    const fCols = [0xf472b6, 0xfde047, 0xc084fc, 0x38bdf8, 0xfb7185, 0xffffff];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: fCols[i % fCols.length], roughness: 0.4 }));
      fl.position.set(Math.cos(a) * 0.33, 0.02, Math.sin(a) * 0.33);
      wreath.add(fl);
    }
    wreath.position.set(0, 0.41, 0.02);
    wreath.rotation.x = -0.1;
    wreath.visible = false;
    this.headGroup.add(wreath);
    this.accessoryMeshes.set("flower_wreath", wreath);

    // 4. Star Clips (Hvězdičky)
    const clips = new THREE.Group();
    const clipMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.25 });
    for (const s of [-1, 1]) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), clipMat);
      star.scale.set(1, 1, 0.45);
      star.position.set(s * 0.3, 0.36, 0.24);
      clips.add(star);
    }
    clips.visible = false;
    this.headGroup.add(clips);
    this.accessoryMeshes.set("star_clips", clips);

    // 5. Sunglasses
    const shades = new THREE.Group();
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, roughness: 0.06, metalness: 0.5, clearcoat: 1 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.8 });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 20), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.2, 0, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 10, 20), rimMat);
      rim.position.set(side * 0.2, 0, 0);
      shades.add(lens, rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), rimMat);
    shades.add(bridge);
    shades.position.set(0, 0.06, 0.48);
    shades.visible = false;
    this.headGroup.add(shades);
    this.accessoryMeshes.set("sunglasses", shades);

    // 6. Swim Goggles
    const goggles = new THREE.Group();
    const gFrameMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 });
    const gGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1 });
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 12, 20), gFrameMat);
      ring.position.set(side * 0.2, 0, 0);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 18), gGlassMat);
      glass.rotation.x = Math.PI / 2;
      glass.position.set(side * 0.2, 0, 0);
      goggles.add(ring, glass);
    }
    const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), gFrameMat);
    goggles.add(gBridge);
    goggles.position.set(0, 0.06, 0.49);
    goggles.visible = false;
    this.headGroup.add(goggles);
    this.accessoryMeshes.set("goggles", goggles);

    // 7. Cozy Scarf (Šálka)
    const scarf = new THREE.Group();
    const scarfMat = new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.8, sheen: 0.45 });
    const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 10, 24), scarfMat);
    neckWrap.rotation.x = Math.PI / 2;
    neckWrap.position.set(0, 0.68, 0.12);
    const tailEnd = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.06), scarfMat);
    tailEnd.position.set(0.18, 0.54, 0.44);
    tailEnd.rotation.z = -0.18;
    scarf.add(neckWrap, tailEnd);
    scarf.visible = false;
    this.bodyPivot.add(scarf);
    this.accessoryMeshes.set("scarf", scarf);

    // 8. Backpack
    const pack = new THREE.Group();
    const packMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.45, sheen: 0.3 });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });
    const mainBag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.18), packMat);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), pocketMat);
    pocket.position.set(0, -0.06, -0.11);
    pack.add(mainBag, pocket);
    pack.position.set(0, 0.58, -0.38);
    pack.rotation.x = -0.22;
    pack.visible = false;
    this.bodyPivot.add(pack);
    this.accessoryMeshes.set("backpack", pack);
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
    const scales = [0.68, 0.78, 0.88, 0.98, 1.08];
    this.targetScale = scales[Math.max(0, Math.min(4, stage))] ?? 0.88;
  }

  setOutfit(outfitId: OutfitId): void {
    for (const [id, parts] of this.outfitMeshes.entries()) {
      const show = id === outfitId;
      for (const p of parts) p.visible = show;
    }
  }

  setEquipped(equipped: Partial<Record<AccessorySlot, AccessoryId>>): void {
    const activeSet = new Set(Object.values(equipped).filter(Boolean));
    for (const [id, obj] of this.accessoryMeshes.entries()) {
      obj.visible = activeSet.has(id);
    }
  }

  triggerMood(mood: AxolotlMood, duration = 2.0): void {
    this.mood = mood;
    this.moodTimer = duration;
    if (mood === "twirl") this.twirlProgress = 0;
  }

  update(dt: number, elapsed: number, isWalking: boolean): void {
    this.currentScale += (this.targetScale - this.currentScale) * Math.min(1, dt * 5);
    this.root.scale.setScalar(this.currentScale);

    if (this.isRainbow) {
      const h = (elapsed * 0.12) % 1;
      this.bodyMat.color.setHSL(h, 0.7, 0.8);
      this.gillMat.color.setHSL((h + 0.18) % 1, 0.82, 0.62);
      this.finMat.color.setHSL((h + 0.18) % 1, 0.8, 0.68);
    }

    if (this.mood !== "sleep" && this.mood !== "swim" && this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.mood = "idle";
    }

    const activeMood: AxolotlMood = isWalking && this.mood !== "sleep" && this.mood !== "swim" ? "walk" : this.mood;

    // Expressive natural blinking
    if (activeMood === "sleep") {
      for (const lid of this.eyelids) {
        lid.visible = true;
        lid.rotation.x = 0.15;
      }
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkDuration = 0.14;
        this.blinkTimer = 2.8 + Math.random() * 2.6;
      }
      if (this.blinkDuration > 0) {
        this.blinkDuration -= dt;
        for (const lid of this.eyelids) {
          lid.visible = true;
          lid.rotation.x = 0.12;
        }
      } else {
        for (const lid of this.eyelids) lid.visible = false;
      }
    }

    // Soft ambient sparkles gently drifting & twinkling AROUND the axolotl
    for (const s of this.ambientSparkles) {
      const t = elapsed * s.speed + s.phase;
      s.sprite.position.set(
        s.basePos.x + Math.sin(t * 0.65) * 0.14,
        s.basePos.y + Math.sin(t * 0.9) * 0.16,
        s.basePos.z + Math.cos(t * 0.55) * 0.14
      );
      const twinkle = 0.18 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.9));
      (s.sprite.material as THREE.SpriteMaterial).opacity = activeMood === "sleep" ? twinkle * 0.45 : twinkle;
      const sc = s.baseScale * (0.78 + 0.36 * Math.sin(t * 1.5));
      s.sprite.scale.set(sc, sc, 1);
    }

    // Feathery gill sway
    const gillSpeed =
      activeMood === "happy" || activeMood === "dance" || activeMood === "sing" || activeMood === "swim" ? 7.5 : 2.5;
    const gillAmp = activeMood === "sleep" ? 0.03 : 0.12;
    this.leftGills.forEach((g, idx) => {
      g.rotation.y = 0.25 + Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });
    this.rightGills.forEach((g, idx) => {
      g.rotation.y = -0.25 - Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });

    // Smooth tail wave
    const tailSpeed =
      activeMood === "swim" ? 10.5 : activeMood === "walk" ? 8.5 : activeMood === "happy" || activeMood === "dance" ? 10.5 : activeMood === "sleep" ? 1.1 : 3.0;
    const tailAmp = activeMood === "swim" ? 0.38 : activeMood === "sleep" ? 0.07 : 0.26;
    this.tailGroup.rotation.y = Math.sin(elapsed * tailSpeed) * tailAmp;

    // Reset pose cleanly before applying smooth animation
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);
    this.headGroup.rotation.set(0, 0, 0);
    for (const p of this.paws) p.rotation.x = 0;

    if (activeMood === "walk") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 10.5)) * 0.095;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 10.5) * 0.075;
      this.paws[0].rotation.x = Math.sin(elapsed * 10.5) * 0.55;
      this.paws[1].rotation.x = -Math.sin(elapsed * 10.5) * 0.55;
      this.paws[2].rotation.x = -Math.sin(elapsed * 10.5) * 0.55;
      this.paws[3].rotation.x = Math.sin(elapsed * 10.5) * 0.55;
    } else if (activeMood === "swim") {
      this.bodyPivot.position.y = Math.sin(elapsed * 3.8) * 0.06;
      this.bodyPivot.rotation.x = 0.14;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 5.2) * 0.1;
      this.paws[0].rotation.x = Math.sin(elapsed * 9) * 0.7;
      this.paws[1].rotation.x = -Math.sin(elapsed * 9) * 0.7;
      this.paws[2].rotation.x = -Math.sin(elapsed * 9) * 0.55;
      this.paws[3].rotation.x = Math.sin(elapsed * 9) * 0.55;
    } else if (activeMood === "twirl") {
      this.twirlProgress = Math.min(1, this.twirlProgress + dt * 1.35);
      const ease = 1 - Math.pow(1 - this.twirlProgress, 3);
      this.bodyPivot.rotation.y = ease * Math.PI * 2;
      this.bodyPivot.position.y = Math.sin(this.twirlProgress * Math.PI) * 0.24;
    } else if (activeMood === "dig") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8)) * 0.06;
      this.headGroup.rotation.x = 0.22 + Math.sin(elapsed * 12) * 0.12;
      this.paws[0].rotation.x = -0.8 + Math.sin(elapsed * 14) * 0.45;
      this.paws[1].rotation.x = -0.8 - Math.sin(elapsed * 14) * 0.45;
    } else if (activeMood === "happy") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8.5)) * 0.2;
      this.headGroup.rotation.z = Math.sin(elapsed * 8.5) * 0.14;
    } else if (activeMood === "wave") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.09;
      this.paws[1].rotation.x = -1.3 + Math.sin(elapsed * 13) * 0.42;
      this.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.12;
    } else if (activeMood === "chomp") {
      this.headGroup.rotation.x = Math.sin(elapsed * 15) * 0.18;
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.07;
    } else if (activeMood === "dance" || activeMood === "sing") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.16;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 7.2) * 0.15;
      this.headGroup.rotation.y = Math.sin(elapsed * 3.6) * 0.2;
    } else if (activeMood === "sleep") {
      const breath = 1 + Math.sin(elapsed * 1.8) * 0.028;
      this.bodyPivot.scale.set(breath, 1 / Math.sqrt(breath), breath);
      this.bodyPivot.position.y = Math.sin(elapsed * 1.8) * 0.015;
      this.headGroup.rotation.x = 0.24;
      this.headGroup.rotation.z = 0.14;
    } else {
      this.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.024;
      this.headGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.035;
    }
  }
}
