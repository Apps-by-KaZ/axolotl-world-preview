import * as THREE from "three";
import { AXOLOTL_COLORS, type AccessoryId, type AccessorySlot, type ColorId } from "../state/GameState";

export type AxolotlMood = "idle" | "walk" | "happy" | "chomp" | "sleep" | "dance" | "sing";

export class EggModel {
  readonly group = new THREE.Group();
  private eggMesh: THREE.Mesh;
  private eggMat: THREE.MeshPhysicalMaterial;
  private crackGroup = new THREE.Group();
  private sparkleRing: THREE.Group;
  private wobbleTime = 0;

  constructor() {
    // Cozy woven nest
    const nestMat = new THREE.MeshStandardMaterial({ color: 0xe6c29f, roughness: 0.85 });
    const nestRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 14, 32), nestMat);
    nestRing.rotation.x = Math.PI / 2;
    nestRing.position.y = 0.14;
    nestRing.castShadow = true;
    nestRing.receiveShadow = true;
    this.group.add(nestRing);

    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.9 });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.16, 24), cushionMat);
    cushion.position.y = 0.09;
    cushion.receiveShadow = true;
    this.group.add(cushion);

    // Translucent glowing pearl egg
    const eggGeo = new THREE.SphereGeometry(0.46, 32, 28);
    eggGeo.scale(0.88, 1.16, 0.88);
    this.eggMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd6e8,
      emissive: 0xff8fab,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
      transmission: 0.18,
      transparent: true,
      opacity: 0.96
    });
    this.eggMesh = new THREE.Mesh(eggGeo, this.eggMat);
    this.eggMesh.position.y = 0.62;
    this.eggMesh.castShadow = true;
    this.eggMesh.userData.interact = "egg";
    this.group.add(this.eggMesh);

    // Cute pastel spots on the egg
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, roughness: 0.35 });
    const spotPositions: [number, number, number, number][] = [
      [0.24, 0.12, 0.28, 0.09],
      [-0.22, -0.05, 0.3, 0.08],
      [0.12, -0.2, 0.34, 0.07],
      [-0.18, 0.22, -0.24, 0.08]
    ];
    for (const [x, y, z, r] of spotPositions) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), spotMat);
      spot.position.set(x, y, z);
      spot.scale.set(1, 1, 0.45);
      spot.userData.interact = "egg";
      this.eggMesh.add(spot);
    }

    // Crack lines revealed on taps
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x5c374c });
    for (let i = 0; i < 3; i++) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), crackMat);
      crack.position.set((i - 1) * 0.11, 0.06 + (i % 2) * 0.08, 0.4);
      crack.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
      crack.visible = false;
      this.crackGroup.add(crack);
    }
    this.eggMesh.add(this.crackGroup);

    // Floating sparkle ring around egg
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
    this.eggMat.emissiveIntensity = 0.22 + Math.sin(elapsed * 3.2) * 0.1;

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
  private eyeGroups: THREE.Group[] = [];

  private bodyMat: THREE.MeshPhysicalMaterial;
  private bellyMat: THREE.MeshStandardMaterial;
  private gillMat: THREE.MeshPhysicalMaterial;
  private finMat: THREE.MeshPhysicalMaterial;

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
    this.root.add(this.bodyPivot);

    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffb3cf,
      roughness: 0.4,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.25
    });

    this.bellyMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ef,
      roughness: 0.55
    });

    this.gillMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5f9e,
      roughness: 0.35,
      clearcoat: 0.3
    });

    this.finMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8fab,
      roughness: 0.25,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });

    // Plump rounded torso
    const torsoGeo = new THREE.SphereGeometry(0.42, 28, 24);
    torsoGeo.scale(0.95, 0.86, 1.18);
    const torso = new THREE.Mesh(torsoGeo, this.bodyMat);
    torso.position.set(0, 0.45, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData.interact = "axolotl";
    this.bodyPivot.add(torso);

    // Soft belly patch
    const bellyGeo = new THREE.SphereGeometry(0.32, 20, 18);
    bellyGeo.scale(0.85, 0.65, 1.05);
    const belly = new THREE.Mesh(bellyGeo, this.bellyMat);
    belly.position.set(0, 0.36, 0.1);
    this.bodyPivot.add(belly);

    // 4 cute little paws
    const pawGeo = new THREE.CapsuleGeometry(0.085, 0.14, 8, 12);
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

    // Wagging tail + translucent fin
    this.tailGroup.position.set(0, 0.42, -0.42);
    const tailGeo = new THREE.ConeGeometry(0.24, 0.78, 18);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.scale(0.85, 0.85, 1);
    const tailMesh = new THREE.Mesh(tailGeo, this.bodyMat);
    tailMesh.position.set(0, 0, -0.34);
    tailMesh.castShadow = true;
    this.tailGroup.add(tailMesh);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0.12);
    finShape.quadraticCurveTo(0.32, 0.36, 0.72, 0.08);
    finShape.quadraticCurveTo(0.45, -0.18, 0, -0.1);
    const finGeo = new THREE.ShapeGeometry(finShape, 16);
    finGeo.rotateY(Math.PI / 2);
    const tailFin = new THREE.Mesh(finGeo, this.finMat);
    tailFin.position.set(0, 0.04, -0.02);
    this.tailGroup.add(tailFin);
    this.bodyPivot.add(this.tailGroup);

    // Big round expressive head (inspired by the daughter's drawing!)
    this.headGroup.position.set(0, 0.86, 0.22);
    const headGeo = new THREE.SphereGeometry(0.49, 32, 28);
    headGeo.scale(1.12, 0.94, 0.98);
    const headMesh = new THREE.Mesh(headGeo, this.bodyMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData.interact = "axolotl";
    this.headGroup.add(headMesh);

    // Big sparkling 3D eyes with catchlights + eyelids
    const irisMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1423, roughness: 0.08, clearcoat: 1.0 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xff7aa2, roughness: 0.6, transparent: true, opacity: 0.55 });

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.21, 0.05, 0.41);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), irisMat);
      iris.scale.set(1, 1.08, 0.65);
      eyeGroup.add(iris);

      // Big primary catchlight & secondary sparkle
      const shine1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), whiteMat);
      shine1.position.set(side * 0.025, 0.042, 0.068);
      eyeGroup.add(shine1);

      const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), whiteMat);
      shine2.position.set(-side * 0.03, -0.03, 0.068);
      eyeGroup.add(shine2);

      // Eyelid for blinking & sleeping
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.122, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        this.bodyMat
      );
      lid.scale.set(1.02, 1.1, 0.72);
      lid.rotation.x = -Math.PI * 0.55;
      lid.visible = false;
      eyeGroup.add(lid);
      this.eyelids.push(lid);

      this.eyeGroups.push(eyeGroup);
      this.headGroup.add(eyeGroup);

      // Rosy cheek blush
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), blushMat);
      blush.scale.set(1.3, 0.75, 0.4);
      blush.position.set(side * 0.31, -0.08, 0.36);
      this.headGroup.add(blush);
    }

    // Cute "w" smile (exact match to her drawing!)
    const smileMat = new THREE.MeshStandardMaterial({ color: 0x5c2a42, roughness: 0.4 });
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 8, 16, Math.PI), smileMat);
      arc.position.set(side * 0.04, -0.075, 0.465);
      arc.rotation.z = Math.PI;
      this.headGroup.add(arc);
    }

    // 6 Animated Feathery Gills (3 per side)
    const gillAngles = [0.46, 0.05, -0.36];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const gill = new THREE.Group();
        gill.position.set(side * 0.48, 0.14 - i * 0.14, 0.04 - i * 0.05);
        gill.rotation.z = side * (gillAngles[i] - 0.18);
        gill.rotation.y = -side * 0.25;

        const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 8, 10), this.gillMat);
        stalk.rotation.z = Math.PI / 2;
        stalk.position.x = side * 0.14;
        stalk.castShadow = true;
        gill.add(stalk);

        // Soft feathery fronds along each gill
        for (let f = 0; f < 3; f++) {
          const frond = new THREE.Mesh(new THREE.SphereGeometry(0.058 - f * 0.008, 10, 10), this.gillMat);
          frond.scale.set(0.85, 1.35, 0.75);
          frond.position.set(side * (0.1 + f * 0.085), 0.06, 0);
          gill.add(frond);
        }

        if (side === -1) this.leftGills.push(gill);
        else this.rightGills.push(gill);
        this.headGroup.add(gill);
      }
    }

    this.bodyPivot.add(this.headGroup);

    // Build all 7 wearable 3D accessories
    this.buildAccessories();

    // Floating Star Halo (unlocked at stage 4: Hvězda!)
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
    // 1. Ribbon Bow (Mašlička)
    const bow = new THREE.Group();
    const bowMat = new THREE.MeshPhysicalMaterial({ color: 0xff4d8d, roughness: 0.3, clearcoat: 0.4 });
    const leftLoop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), bowMat);
    leftLoop.scale.set(1.3, 0.85, 0.6);
    leftLoop.position.set(-0.11, 0, 0);
    const rightLoop = leftLoop.clone();
    rightLoop.position.set(0.11, 0, 0);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), bowMat);
    bow.add(leftLoop, rightLoop, knot);
    bow.position.set(0.2, 0.44, 0.14);
    bow.rotation.z = -0.35;
    bow.visible = false;
    this.headGroup.add(bow);
    this.accessoryMeshes.set("bow", bow);

    // 2. Crown (Korunka)
    const crown = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.22, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.12, 18), goldMat);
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
    crown.position.set(0, 0.49, 0.04);
    crown.visible = false;
    this.headGroup.add(crown);
    this.accessoryMeshes.set("crown", crown);

    // 3. Cozy Hat (Klobouček)
    const hat = new THREE.Group();
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.5 });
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

    // 4. Sunglasses (Sluneční brýle)
    const shades = new THREE.Group();
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, roughness: 0.1, metalness: 0.4, clearcoat: 1 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.6 });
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

    // 5. Swim Goggles (Potápěčské brýle)
    const goggles = new THREE.Group();
    const gFrameMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 });
    const gGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.08 });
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

    // 6. Backpack (Batůžek)
    const pack = new THREE.Group();
    const packMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 });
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

    // 7. Star Cape (Hvězdný plášť)
    const cape = new THREE.Group();
    const capeMat = new THREE.MeshPhysicalMaterial({
      color: 0x6d28d9,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      clearcoat: 0.35,
      side: THREE.DoubleSide
    });
    const capeGeo = new THREE.CylinderGeometry(0.22, 0.46, 0.62, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 0.46, -0.18);
    capeMesh.rotation.x = 0.26;
    cape.add(capeMesh);

    const starMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 0.6 });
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
  }

  setStage(stage: number): void {
    const scales = [0.6, 0.72, 0.86, 1.0, 1.14];
    this.targetScale = scales[Math.max(0, Math.min(4, stage))] ?? 0.86;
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
    // Smooth stage growth scaling
    this.currentScale += (this.targetScale - this.currentScale) * Math.min(1, dt * 5);
    this.root.scale.setScalar(this.currentScale);

    // Rainbow shimmer color cycling
    if (this.isRainbow) {
      const h = (elapsed * 0.12) % 1;
      this.bodyMat.color.setHSL(h, 0.75, 0.82);
      this.gillMat.color.setHSL((h + 0.18) % 1, 0.88, 0.64);
      this.finMat.color.setHSL((h + 0.18) % 1, 0.85, 0.7);
    }

    // Mood timer
    if (this.mood !== "sleep" && this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) {
        this.mood = "idle";
      }
    }

    const activeMood: AxolotlMood = isWalking && this.mood !== "sleep" ? "walk" : this.mood;

    // Blinking (or closed eyes while sleeping)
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

    // Star halo spin
    if (this.starHalo.visible) {
      this.starHalo.rotation.y = elapsed * 1.4;
      this.starHalo.position.y = 0.64 + Math.sin(elapsed * 3) * 0.035;
    }

    // Feathery gill gentle sway
    const gillSpeed = activeMood === "happy" || activeMood === "dance" || activeMood === "sing" ? 8.0 : 2.6;
    const gillAmp = activeMood === "sleep" ? 0.03 : 0.11;
    this.leftGills.forEach((g, idx) => {
      g.rotation.y = 0.25 + Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });
    this.rightGills.forEach((g, idx) => {
      g.rotation.y = -0.25 - Math.sin(elapsed * gillSpeed + idx * 0.7) * gillAmp;
    });

    // Tail wag
    const tailSpeed = activeMood === "walk" ? 9 : activeMood === "happy" || activeMood === "dance" ? 11 : activeMood === "sleep" ? 1.2 : 3.2;
    const tailAmp = activeMood === "sleep" ? 0.08 : 0.28;
    this.tailGroup.rotation.y = Math.sin(elapsed * tailSpeed) * tailAmp;

    // Body, head & paws motion by mood
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);

    if (activeMood === "walk") {
      const hop = Math.abs(Math.sin(elapsed * 11)) * 0.11;
      this.bodyPivot.position.y = hop;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 11) * 0.09;
      this.paws[0].rotation.x = Math.sin(elapsed * 11) * 0.55;
      this.paws[1].rotation.x = -Math.sin(elapsed * 11) * 0.55;
      this.paws[2].rotation.x = -Math.sin(elapsed * 11) * 0.55;
      this.paws[3].rotation.x = Math.sin(elapsed * 11) * 0.55;
    } else if (activeMood === "happy") {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.24;
      this.headGroup.rotation.z = Math.sin(elapsed * 9) * 0.16;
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
      // Gentle breathing idle
      this.bodyPivot.position.y = Math.sin(elapsed * 2.4) * 0.028;
      this.headGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
      for (const p of this.paws) p.rotation.x = 0;
    }
  }
}
