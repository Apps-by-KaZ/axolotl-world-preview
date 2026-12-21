import * as THREE from "three";
import { AXOLOTL_COLORS, type AccessoryId, type AccessorySlot, type ColorId } from "../state/GameState";
import { makeSoftShadowTexture } from "./ProceduralTextures";

export type AxolotlMood = "idle" | "walk" | "happy" | "chomp" | "sleep" | "dance" | "sing" | "wave";

export class EggModel {
  readonly group = new THREE.Group();
  private eggMesh: THREE.Mesh;
  private eggMat: THREE.MeshPhysicalMaterial;
  private crackGroup = new THREE.Group();
  private sparkleRing: THREE.Group;
  private wobbleTime = 0;

  constructor() {
    // Grounded soft contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 1.65),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.group.add(shadow);

    // Cozy braided woven nest
    const nestMat = new THREE.MeshStandardMaterial({ color: 0xdfb184, roughness: 0.85 });
    const nestRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 16, 36), nestMat);
    nestRing.rotation.x = Math.PI / 2;
    nestRing.position.y = 0.15;
    nestRing.castShadow = true;
    nestRing.receiveShadow = true;
    this.group.add(nestRing);

    const cushionMat = new THREE.MeshPhysicalMaterial({ color: 0xfff0f6, roughness: 0.85, sheen: 0.4 });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.16, 28), cushionMat);
    cushion.position.y = 0.09;
    cushion.receiveShadow = true;
    this.group.add(cushion);

    // Translucent glossy pearl egg
    const eggGeo = new THREE.SphereGeometry(0.46, 36, 32);
    eggGeo.scale(0.88, 1.16, 0.88);
    this.eggMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd6e8,
      emissive: 0xff8fab,
      emissiveIntensity: 0.22,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.1,
      transparent: true,
      opacity: 0.96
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

    this.sparkleRing = new THREE.Group();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffd166,
      emissiveIntensity: 0.7,
      roughness: 0.2
    });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), starMat);
      star.position.set(Math.cos(angle) * 0.72, 0.65 + Math.sin(i * 2) * 0.14, Math.sin(angle) * 0.72);
      this.sparkleRing.add(star);
    }
    this.group.add(this.sparkleRing);
  }

  triggerWobble(taps: number): void {
    this.wobbleTime = 0.65;
    this.crackGroup.children.forEach((child, idx) => {
      child.visible = idx < taps;
    });
  }

  update(dt: number, elapsed: number): void {
    this.sparkleRing.rotation.y = elapsed * 0.9;
    this.eggMat.emissiveIntensity = 0.2 + Math.sin(elapsed * 3.2) * 0.1;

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

  private accessoryMeshes = new Map<AccessoryId, THREE.Object3D>();
  private starHalo: THREE.Group;

  private isRainbow = false;
  private targetScale = 0.8;
  private currentScale = 0.8;

  private blinkTimer = 3.0;
  private blinkDuration = 0;

  mood: AxolotlMood = "idle";
  private moodTimer = 0;

  constructor() {
    // Soft contact shadow directly under axolotl
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({ map: makeSoftShadowTexture(), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.root.add(shadow);

    this.root.add(this.bodyPivot);

    // Upgraded velvety-glossy Pixar toy MeshPhysicalMaterial!
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffb3cf,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      sheen: 0.35,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xffffff),
      envMapIntensity: 0.95
    });

    this.bellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe4ef,
      roughness: 0.5,
      sheen: 0.3,
      sheenColor: new THREE.Color(0xffffff)
    });

    this.gillMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5f9e,
      roughness: 0.32,
      clearcoat: 0.38,
      sheen: 0.35,
      envMapIntensity: 1.0
    });

    this.finMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8fab,
      roughness: 0.2,
      clearcoat: 0.5,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide
    });

    this.irisRingMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.15,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.25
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
    const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x160f24, roughness: 0.04, clearcoat: 1.0, envMapIntensity: 1.5 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xff6b9d, roughness: 0.55, transparent: true, opacity: 0.58 });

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
    this.buildAccessories();

    this.starHalo = new THREE.Group();
    this.starHalo.position.set(0, 0.64, 0);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffc300,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.4
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), haloMat);
      star.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
      this.starHalo.add(star);
    }
    this.starHalo.visible = false;
    this.headGroup.add(this.starHalo);
  }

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
    bow.position.set(0.2, 0.44, 0.14);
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
        new THREE.MeshStandardMaterial({ color: gemColors[i], emissive: gemColors[i], emissiveIntensity: 0.4 })
      );
      gem.position.set(Math.cos(angle) * 0.19, 0.01, Math.sin(angle) * 0.19);
      crown.add(gem);
    }
    crown.position.set(0, 0.49, 0.04);
    crown.visible = false;
    this.headGroup.add(crown);
    this.accessoryMeshes.set("crown", crown);

    // 3. Cozy Hat
    const hat = new THREE.Group();
    const hatMat = new THREE.MeshPhysicalMaterial({ color: 0x7c3aed, roughness: 0.55, sheen: 0.4 });
    const hatBandMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 24), hatMat);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.24, 20), hatMat);
    top.position.y = 0.13;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.235, 0.06, 20), hatBandMat);
    ribbon.position.y = 0.05;
    hat.add(brim, top, ribbon);
    hat.position.set(0, 0.46, 0.02);
    hat.rotation.x = -0.08;
    hat.visible = false;
    this.headGroup.add(hat);
    this.accessoryMeshes.set("hat", hat);

    // 4. Sunglasses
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

    // 5. Swim Goggles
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

    // 6. Backpack
    const pack = new THREE.Group();
    const packMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.45, sheen: 0.3 });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });
    const mainBag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.18), packMat);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), pocketMat);
    pocket.position.set(0, -0.06, -0.11);
    pack.add(mainBag, pocket);
    pack.position.set(0, 0.58, -0.34);
    pack.rotation.x = -0.22;
    pack.visible = false;
    this.bodyPivot.add(pack);
    this.accessoryMeshes.set("backpack", pack);

    // 7. Star Cape
    const cape = new THREE.Group();
    const capeMat = new THREE.MeshPhysicalMaterial({
      color: 0x6d28d9,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      clearcoat: 0.35,
      sheen: 0.5,
      side: THREE.DoubleSide
    });
    const capeGeo = new THREE.CylinderGeometry(0.22, 0.46, 0.62, 18, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 0.46, -0.18);
    capeMesh.rotation.x = 0.26;
    cape.add(capeMesh);

    const starMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 0.65 });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.042), starMat);
      s.position.set((i - 1.5) * 0.13, 0.36 + (i % 2) * 0.12, -0.44 - (i % 2) * 0.05);
      cape.add(s);
    }
    cape.visible = false;
    this.bodyPivot.add(cape);
    this.accessoryMeshes.set("starcape", cape);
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
    const scales = [0.65, 0.76, 0.88, 1.0, 1.14];
    this.targetScale = scales[Math.max(0, Math.min(4, stage))] ?? 0.88;
    this.starHalo.visible = stage >= 4;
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
  }

  update(dt: number, elapsed: number, isWalking: boolean): void {
    this.currentScale += (this.targetScale - this.currentScale) * Math.min(1, dt * 5);
    this.root.scale.setScalar(this.currentScale);

    if (this.isRainbow) {
      const h = (elapsed * 0.12) % 1;
      this.bodyMat.color.setHSL(h, 0.75, 0.82);
      this.gillMat.color.setHSL((h + 0.18) % 1, 0.88, 0.64);
      this.finMat.color.setHSL((h + 0.18) % 1, 0.85, 0.7);
    }

    if (this.mood !== "sleep" && this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.mood = "idle";
    }

    const activeMood: AxolotlMood = isWalking && this.mood !== "sleep" ? "walk" : this.mood;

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

    if (this.starHalo.visible) {
      this.starHalo.rotation.y = elapsed * 1.4;
      this.starHalo.position.y = 0.64 + Math.sin(elapsed * 3) * 0.035;
    }

    const gillSpeed = activeMood === "happy" || activeMood === "dance" || activeMood === "sing" || activeMood === "wave" ? 8.0 : 2.6;
    const gillAmp = activeMood === "sleep" ? 0.03 : 0.11;
    this.leftGills.forEach((g, idx) => {
      g.rotation.y = 0.25 + Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });
    this.rightGills.forEach((g, idx) => {
      g.rotation.y = -0.25 - Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });

    const tailSpeed = activeMood === "walk" ? 9 : activeMood === "happy" || activeMood === "dance" ? 11 : activeMood === "sleep" ? 1.2 : 3.2;
    const tailAmp = activeMood === "sleep" ? 0.08 : 0.28;
    this.tailGroup.rotation.y = Math.sin(elapsed * tailSpeed) * tailAmp;

    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    for (const p of this.paws) p.rotation.x = 0;

    if (activeMood === "walk") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.11;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 11) * 0.09;
      this.paws[0].rotation.x = Math.sin(elapsed * 11) * 0.55;
      this.paws[1].rotation.x = -Math.sin(elapsed * 11) * 0.55;
      this.paws[2].rotation.x = -Math.sin(elapsed * 11) * 0.55;
      this.paws[3].rotation.x = Math.sin(elapsed * 11) * 0.55;
    } else if (activeMood === "happy") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.24;
      this.headGroup.rotation.z = Math.sin(elapsed * 9) * 0.16;
    } else if (activeMood === "wave") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.1;
      this.paws[1].rotation.x = -1.3 + Math.sin(elapsed * 14) * 0.45;
      this.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.12;
    } else if (activeMood === "chomp") {
      this.headGroup.rotation.x = Math.sin(elapsed * 18) * 0.16;
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.08;
    } else if (activeMood === "dance" || activeMood === "sing") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.18;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 7.5) * 0.18;
      this.headGroup.rotation.y = Math.sin(elapsed * 3.8) * 0.22;
    } else if (activeMood === "sleep") {
      this.bodyPivot.position.y = Math.sin(elapsed * 1.6) * 0.02;
      this.headGroup.rotation.x = 0.22;
      this.headGroup.rotation.z = 0.12;
    } else {
      this.bodyPivot.position.y = Math.sin(elapsed * 2.4) * 0.028;
      this.headGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
    }
  }
}
