import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { CameraMode, GameStateData, RoomId, TimeOfDay } from "../state/GameState";
import { AxolotlModel, EggModel } from "./AxolotlModel";
import { buildWorld, ROOM_META, type WorldRefs } from "./WorldBuilder";
import { EffectsManager, type FoodType } from "./EffectsManager";

export interface SceneCallbacks {
  onEggTap: () => void;
  onBubblePop: () => void;
  onObjectInteract: (obj: string) => void;
  onStepSound: () => void;
}

export class SceneController {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private world: WorldRefs;
  private axolotl: AxolotlModel;
  private egg: EggModel;
  readonly effects: EffectsManager;

  private callbacks: SceneCallbacks;
  private clock = new THREE.Clock();
  private rafId = 0;

  // Camera smooth transition targets
  private desiredCamPos = new THREE.Vector3(-4.2, 4.4, 6.9);
  private desiredTarget = new THREE.Vector3(-2.45, 0.7, 2.45);
  private camLerpActive = false;

  // Axolotl 3D walking state
  private axoPos = new THREE.Vector3(-2.45, 0.04, 2.85);
  private walkTarget: THREE.Vector3 | null = null;
  private stepSoundTimer = 0;

  // Day/Night smooth blend (0 = day, 1 = night)
  private nightMix = 0;
  private targetNightMix = 0;
  private zzzTimer = 0;

  // Interactive toy car & radio animations
  private carZoomTimer = 0;
  private carAngle = 0;
  private radioPulseTimer = 0;
  private plushieBounceTimer = 0;

  // Pointer drag vs click detection
  private pointerDownPos = new THREE.Vector2();
  private raycaster = new THREE.Raycaster();
  private currentStage = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: SceneCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc7ecff);
    this.scene.fog = new THREE.FogExp2(0xc7ecff, 0.015);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.copy(this.desiredCamPos);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 20;
    this.controls.maxPolarAngle = Math.PI * 0.47; // Keep camera gracefully above island underside
    this.controls.minPolarAngle = 0.25;
    this.controls.target.copy(this.desiredTarget);
    this.controls.addEventListener("start", () => {
      // User grabbed the camera to orbit 360° manually -> stop auto camera glide
      this.camLerpActive = false;
    });

    // Studio + Sun/Moon Hemisphere Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xfffbeb, 0xfbcfe8, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    this.dirLight.position.set(7.5, 12.5, 8.5);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 36;
    const d = 8.5;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    this.fillLight.position.set(-8, 6, -6);
    this.scene.add(this.fillLight);

    // Build 3D World, Egg, Axolotl & Effects
    this.world = buildWorld();
    this.scene.add(this.world.root);

    this.egg = new EggModel();
    this.egg.group.position.set(-2.45, 0.04, 2.75);
    this.scene.add(this.egg.group);

    this.axolotl = new AxolotlModel();
    this.axolotl.root.position.copy(this.axoPos);
    this.scene.add(this.axolotl.root);

    this.effects = new EffectsManager();
    this.scene.add(this.effects.group);

    window.addEventListener("resize", this.onResize);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);

    this.animate();
  }

  syncState(state: GameStateData): void {
    this.currentStage = state.stage;
    this.egg.group.visible = state.stage === 0;
    this.axolotl.root.visible = state.stage > 0;
    this.axolotl.setColor(state.colorId);
    this.axolotl.setStage(state.stage);
    this.axolotl.setEquipped(state.equipped);
    this.targetNightMix = state.timeOfDay === "night" ? 1 : 0;
  }

  focusRoom(room: RoomId, mode: CameraMode, moveAxolotl = true): void {
    if (mode === "panorama") {
      this.desiredTarget.set(0, 0.6, 0);
      this.desiredCamPos.set(9.8, 8.8, 10.6);
      this.camLerpActive = true;
      return;
    }

    const meta = ROOM_META[room];
    this.desiredTarget.set(meta.center.x, 0.72, meta.center.z);
    this.desiredCamPos.copy(meta.cameraOffset);
    this.camLerpActive = true;

    if (moveAxolotl && this.currentStage > 0) {
      if (this.axolotl.mood === "sleep" && room !== "bedroom") {
        this.axolotl.mood = "idle";
      }
      // Smoothly place axolotl in the chosen room's cozy spot
      const spot =
        room === "bathroom"
          ? new THREE.Vector3(-2.35, 0.04, 3.05)
          : room === "dining"
            ? this.world.diningSpot.clone()
            : room === "bedroom"
              ? new THREE.Vector3(-2.45, 0.04, -1.65)
              : this.world.playSpot.clone();
      this.axoPos.copy(spot);
      this.axolotl.root.position.copy(spot);
      this.walkTarget = null;
    }
  }

  triggerEggTap(taps: number, hatched: boolean): void {
    this.egg.triggerWobble(taps);
    this.effects.spawnBurst(this.egg.group.position, hatched ? 0xfde047 : 0xf472b6, hatched ? 30 : 8);
    if (hatched) {
      this.axoPos.copy(this.egg.group.position);
      this.axolotl.root.position.copy(this.axoPos);
      this.axolotl.triggerMood("happy", 2.6);
    }
  }

  performSoap(): void {
    this.axolotl.mood = "idle";
    this.axoPos.copy(this.world.tubSpot);
    this.axolotl.root.position.copy(this.axoPos);
    this.walkTarget = null;
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnSoapFoam(this.axoPos);
  }

  performShower(): void {
    this.axolotl.mood = "idle";
    this.axoPos.copy(this.world.tubSpot);
    this.axolotl.root.position.copy(this.axoPos);
    this.walkTarget = null;
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnShowerSpray(this.axoPos);
  }

  performFeed(food: FoodType): void {
    this.axolotl.mood = "idle";
    this.axoPos.copy(this.world.diningSpot);
    this.axolotl.root.position.copy(this.axoPos);
    this.axolotl.root.rotation.y = Math.PI; // Face table
    this.walkTarget = null;

    const platePos = new THREE.Vector3(2.8, 1.05, 1.75);
    const mouthPos = this.axoPos.clone().add(new THREE.Vector3(0, 0.85, 0));
    this.effects.spawnFlyingFood(food, platePos, mouthPos, () => {
      this.axolotl.triggerMood("chomp", 1.8);
      this.effects.spawnHearts(this.axoPos, 5);
    });
  }

  performSleep(tod: TimeOfDay): void {
    this.targetNightMix = tod === "night" ? 1 : 0;
    if (tod === "night") {
      this.axoPos.copy(this.world.bedSpot);
      this.axolotl.root.position.copy(this.axoPos);
      this.axolotl.root.rotation.y = 0;
      this.walkTarget = null;
      this.axolotl.mood = "sleep";
      this.effects.spawnZzz(this.axoPos);
    } else {
      this.axoPos.set(-2.45, 0.04, -1.55);
      this.axolotl.root.position.copy(this.axoPos);
      this.axolotl.triggerMood("happy", 2.0);
      this.effects.spawnBurst(this.axoPos, 0xffe066, 12);
    }
  }

  performMusic(): void {
    this.axolotl.mood = "idle";
    this.radioPulseTimer = 3.2;
    this.axolotl.triggerMood("dance", 3.0);
    this.effects.spawnMusicNotes(this.axoPos, 8);
    this.effects.spawnMusicNotes(new THREE.Vector3(3.8, 0.5, -3.8), 4);
  }

  performHug(): void {
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnHearts(this.axoPos, 10);
  }

  performPlushie(): void {
    this.plushieBounceTimer = 2.0;
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnHearts(new THREE.Vector3(1.1, 0.4, -3.5), 7);
    this.walkTarget = new THREE.Vector3(1.45, 0.04, -3.15);
  }

  performToyCar(): void {
    this.carZoomTimer = 3.0;
    this.axolotl.triggerMood("happy", 1.8);
  }

  performSingNote(): void {
    this.axolotl.triggerMood("sing", 1.2);
    this.effects.spawnMusicNotes(this.axoPos, 4);
  }

  startBubbleMinigame(): void {
    this.effects.startBubbleGame(this.axoPos);
  }

  stopBubbleMinigame(): void {
    this.effects.stopBubbleGame();
  }

  getAxolotlPosition(): THREE.Vector3 {
    return this.axoPos.clone();
  }

  capturePostcard(title: string, stageLabel: string, stars: number): string {
    // Render one fresh frame before reading canvas
    this.renderer.render(this.scene, this.camera);

    const out = document.createElement("canvas");
    out.width = 1200;
    out.height = 900;
    const ctx = out.getContext("2d")!;

    // Soft pastel gradient frame
    const bg = ctx.createLinearGradient(0, 0, 1200, 900);
    bg.addColorStop(0, "#fce7f3");
    bg.addColorStop(0.5, "#e0f2fe");
    bg.addColorStop(1, "#fef3c7");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 900);

    // Draw live 3D canvas nicely cropped & centered inside rounded card
    const pad = 36;
    const cardW = 1200 - pad * 2;
    const cardH = 740;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, pad, cardW, cardH, 32);
    ctx.clip();

    const srcW = this.canvas.width;
    const srcH = this.canvas.height;
    const srcAspect = srcW / Math.max(1, srcH);
    const dstAspect = cardW / cardH;
    let sx = 0, sy = 0, sw = srcW, sh = srcH;
    if (srcAspect > dstAspect) {
      sw = srcH * dstAspect;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / dstAspect;
      sy = (srcH - sh) / 2;
    }
    ctx.drawImage(this.canvas, sx, sy, sw, sh, pad, pad, cardW, cardH);
    ctx.restore();

    // Footer ribbon with title, stage badge & prestige stars
    ctx.fillStyle = "#581c87";
    ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
    ctx.fillText(`✨ ${title}`, 52, 838);

    const starText = "⭐".repeat(stars);
    ctx.fillStyle = "#db2777";
    ctx.font = "bold 30px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`${stageLabel} · ${starText}`, 1148, 838);

    ctx.fillStyle = "#64748b";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Apps by KaZ · 3D Axolotl World", 52, 874);

    return out.toDataURL("image/png");
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private onPointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos.set(ev.clientX, ev.clientY);
  };

  private onPointerUp = (ev: PointerEvent): void => {
    const dist = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    if (dist > 10) return; // User was orbiting the 360° camera

    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    // 1. Check 3D Bubble Pop minigame bubbles first!
    if (this.effects.minigameBubbles.length > 0) {
      const bubbleHits = this.raycaster.intersectObjects(this.effects.minigameBubbles, false);
      if (bubbleHits.length > 0) {
        this.effects.popBubbleMesh(bubbleHits[0].object as THREE.Mesh);
        this.callbacks.onBubblePop();
        return;
      }
    }

    // 2. Check Egg tap if stage === 0
    if (this.currentStage === 0) {
      const eggHits = this.raycaster.intersectObject(this.egg.group, true);
      if (eggHits.length > 0) {
        this.callbacks.onEggTap();
        return;
      }
    }

    // 3. Check interactive 3D furniture & axolotl
    const worldHits = this.raycaster.intersectObjects([this.world.root, this.axolotl.root], true);
    for (const hit of worldHits) {
      const tag = hit.object.userData?.interact as string | undefined;
      if (tag) {
        this.callbacks.onObjectInteract(tag);
        return;
      }
    }

    // 4. Check walkable 3D floors for Toca-Boca-style 3D movement!
    if (this.currentStage > 0) {
      const floorHits = this.raycaster.intersectObjects(this.world.walkableFloors, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        if (this.axolotl.mood === "sleep") this.axolotl.mood = "idle";
        // Clamp slightly away from walls
        const clampedX = Math.max(-4.35, Math.min(4.35, pt.x));
        const clampedZ = Math.max(-4.35, Math.min(4.35, pt.z));
        this.walkTarget = new THREE.Vector3(clampedX, 0.04, clampedZ);
        this.effects.spawnFloorRipple(this.walkTarget);
      }
    }
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Smooth camera glide when switching rooms or Panorama
    if (this.camLerpActive) {
      const alpha = Math.min(1, dt * 4.5);
      this.camera.position.lerp(this.desiredCamPos, alpha);
      this.controls.target.lerp(this.desiredTarget, alpha);
      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.06 &&
        this.controls.target.distanceTo(this.desiredTarget) < 0.06
      ) {
        this.camLerpActive = false;
      }
    }
    this.controls.update();

    // Smooth Day / Night lighting & 3D sky transition
    this.nightMix += (this.targetNightMix - this.nightMix) * Math.min(1, dt * 2.5);
    const dayBg = new THREE.Color(0xc7ecff);
    const nightBg = new THREE.Color(0x17183b);
    const blendedBg = dayBg.lerp(nightBg, this.nightMix);
    (this.scene.background as THREE.Color).copy(blendedBg);
    (this.scene.fog as THREE.FogExp2).color.copy(blendedBg);

    this.dirLight.intensity = THREE.MathUtils.lerp(1.45, 0.42, this.nightMix);
    this.dirLight.color.setHex(this.nightMix > 0.5 ? 0xa5b4fc : 0xfff7ed);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.48, this.nightMix);
    this.world.bedsideLampLight.intensity = THREE.MathUtils.lerp(0.25, 2.2, this.nightMix);
    this.world.bedsideLampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0.2, 1.35, this.nightMix);

    this.world.sunGroup.visible = this.nightMix < 0.65;
    this.world.sunGroup.position.y = THREE.MathUtils.lerp(4.4, -2.0, this.nightMix);
    this.world.moonGroup.visible = this.nightMix > 0.35;
    this.world.moonGroup.position.y = THREE.MathUtils.lerp(-1.5, 3.8, this.nightMix);
    this.world.starsGroup.visible = this.nightMix > 0.4;
    this.world.starsGroup.rotation.y = elapsed * 0.04;

    // Drift 3D clouds
    this.world.cloudsGroup.rotation.y = elapsed * 0.025;

    // Shimmer bathtub water
    this.world.waterMesh.position.y = 0.73 + Math.sin(elapsed * 2.8) * 0.015;

    // Retro Radio speaker pulse
    if (this.radioPulseTimer > 0) {
      this.radioPulseTimer -= dt;
      const pulse = 1 + Math.sin(elapsed * 18) * 0.14;
      for (const sp of this.world.radioSpeakers) sp.scale.set(pulse, 1, pulse);
      this.world.radioGroup.rotation.z = Math.sin(elapsed * 12) * 0.05;
    } else {
      for (const sp of this.world.radioSpeakers) sp.scale.set(1, 1, 1);
      this.world.radioGroup.rotation.z = 0;
    }

    // Plushie cuddle bounce
    if (this.plushieBounceTimer > 0) {
      this.plushieBounceTimer -= dt;
      this.world.plushieGroup.position.y = 0.04 + Math.abs(Math.sin(elapsed * 10)) * 0.2;
    } else {
      this.world.plushieGroup.position.y = 0.04;
    }

    // Toy Car zooming circle in Playroom!
    if (this.carZoomTimer > 0) {
      this.carZoomTimer -= dt;
      this.carAngle += dt * 3.4;
      const r = 1.05;
      const cx = Math.cos(this.carAngle) * r;
      const cz = 0.15 + Math.sin(this.carAngle) * r;
      this.world.toyCarGroup.position.set(cx, 0.04, cz);
      this.world.toyCarGroup.rotation.y = -this.carAngle + Math.PI / 2;
      for (const w of this.world.toyCarWheels) w.rotation.z -= dt * 12;
    }

    // 3D Axolotl walking movement
    let isWalking = false;
    if (this.walkTarget && this.currentStage > 0) {
      const diff = new THREE.Vector3().subVectors(this.walkTarget, this.axoPos);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.08) {
        isWalking = true;
        const speed = 2.4;
        const step = Math.min(dist, speed * dt);
        diff.normalize();
        this.axoPos.addScaledVector(diff, step);
        this.axolotl.root.position.copy(this.axoPos);

        const targetYaw = Math.atan2(diff.x, diff.z);
        let deltaYaw = targetYaw - this.axolotl.root.rotation.y;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        this.axolotl.root.rotation.y += deltaYaw * Math.min(1, dt * 10);

        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.28;
          this.callbacks.onStepSound();
        }
      } else {
        this.walkTarget = null;
      }
    }

    // Periodic Zzz while sleeping
    if (this.axolotl.mood === "sleep" && this.currentStage > 0) {
      this.zzzTimer -= dt;
      if (this.zzzTimer <= 0) {
        this.zzzTimer = 1.6;
        this.effects.spawnZzz(this.axoPos);
      }
    }

    this.egg.update(dt, elapsed);
    this.axolotl.update(dt, elapsed, isWalking);
    this.effects.update(dt, elapsed);

    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
