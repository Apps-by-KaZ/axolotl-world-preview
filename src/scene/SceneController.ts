import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CameraMode, GameStateData, RoomId, TimeOfDay } from "../state/GameState";
import { AxolotlModel, EggModel } from "./AxolotlModel";
import { buildWorld, ROOM_META, type DoorId, type WorldRefs } from "./WorldBuilder";
import { addSoftContours } from "./Contours";
import { EffectsManager, type FoodType } from "./EffectsManager";

export interface SceneCallbacks {
  onEggTap: () => void;
  onBubblePop: () => void;
  onObjectInteract: (obj: string) => void;
  onStepSound: () => void;
  onTourStep: (stepIndex: number | null) => void;
}

interface TourStop {
  camPos: THREE.Vector3;
  target: THREE.Vector3;
  duration: number;
}

const TOUR_STOPS: TourStop[] = [
  // 0. Welcome 360° overview of the cozy dollhouse
  { camPos: new THREE.Vector3(10.2, 8.6, 10.8), target: new THREE.Vector3(0, 0.65, 0), duration: 2.8 },
  // 1. Bathroom
  { camPos: new THREE.Vector3(-4.6, 4.3, 7.1), target: new THREE.Vector3(-2.45, 0.55, 2.45), duration: 2.6 },
  // 2. Dining
  { camPos: new THREE.Vector3(4.6, 4.3, 7.1), target: new THREE.Vector3(2.45, 0.55, 2.45), duration: 2.5 },
  // 3. Bedroom
  { camPos: new THREE.Vector3(-4.9, 4.1, 2.1), target: new THREE.Vector3(-2.45, 0.55, -2.45), duration: 2.5 },
  // 4. Playroom & Closed Expansion Doors
  { camPos: new THREE.Vector3(5.2, 4.2, 2.1), target: new THREE.Vector3(2.45, 0.55, -2.45), duration: 2.7 }
];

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

  // Camera programmatic transitions (room switch / recenter / tour)
  private desiredCamPos = new THREE.Vector3(-4.6, 4.3, 7.1);
  private desiredTarget = new THREE.Vector3(-2.45, 0.55, 2.45);
  private camLerpActive = false;

  // Cinematic 3D Intro Tour state
  private tourActive = false;
  private tourStepIndex = 0;
  private tourStepElapsed = 0;

  // Axolotl 3D walking state
  private axoPos = new THREE.Vector3(-2.3, 0.04, 3.0);
  private walkTarget: THREE.Vector3 | null = null;
  private stepSoundTimer = 0;

  // Day/Night smooth blend
  private nightMix = 0;
  private targetNightMix = 0;
  private zzzTimer = 0;

  // Interactive animations
  private carZoomTimer = 0;
  private carAngle = 0;
  private radioPulseTimer = 0;
  private plushieBounceTimer = 0;
  private doorShakeTimers: Record<DoorId, number> = {
    door_pool: 0,
    door_garden: 0,
    door_balcony: 0,
    door_playground: 0
  };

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
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xa5e1ff);

    // Real PBR Environment Reflections (eliminates flat paper look!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.copy(this.desiredCamPos);

    // STRICT ZERO-INERTIA KID-PROOF ORBIT CONTROLS!
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false; // Zero drift/coasting when finger lifts!
    this.controls.enablePan = false; // Kids can never pan away & get lost!
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 3.6;
    this.controls.maxDistance = 17.5;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.22;
    this.controls.target.copy(this.desiredTarget);
    this.controls.addEventListener("start", () => {
      this.camLerpActive = false;
    });

    // Soft Studio + Warm Sunlight Rig
    this.hemiLight = new THREE.HemisphereLight(0xfff1dc, 0xd8b4c8, 0.62);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8cc, 1.05);
    this.dirLight.position.set(7.5, 13.0, 8.5);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 36;
    const d = 8.5;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0004;
    this.scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0xb8c8e8, 0.3);
    this.fillLight.position.set(-8, 6, -6);
    this.scene.add(this.fillLight);

    this.world = buildWorld();
    this.scene.add(this.world.root);
    addSoftContours(this.world.root);

    this.egg = new EggModel();
    this.egg.group.position.set(-2.3, 0.04, 3.0);
    addSoftContours(this.egg.group);
    this.scene.add(this.egg.group);

    this.axolotl = new AxolotlModel();
    this.axolotl.root.position.copy(this.axoPos);
    addSoftContours(this.axolotl.root);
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

  startIntroTour(): void {
    this.tourActive = true;
    this.tourStepIndex = 0;
    this.tourStepElapsed = 0;
    this.controls.enabled = false;
    this.desiredCamPos.copy(TOUR_STOPS[0].camPos);
    this.desiredTarget.copy(TOUR_STOPS[0].target);
    this.camLerpActive = true;
    if (this.currentStage > 0) this.axolotl.triggerMood("wave", 3.0);
    this.callbacks.onTourStep(0);
  }

  stopIntroTour(returnRoom: RoomId, mode: CameraMode): void {
    if (!this.tourActive) return;
    this.tourActive = false;
    this.controls.enabled = true;
    this.callbacks.onTourStep(null);
    this.focusRoom(returnRoom, mode, false);
  }

  recenterCamera(room: RoomId, mode: CameraMode): void {
    this.focusRoom(room, mode, false);
  }

  focusRoom(room: RoomId, mode: CameraMode, moveAxolotl = true): void {
    if (mode === "panorama") {
      this.desiredTarget.set(0, 0.55, 0);
      this.desiredCamPos.set(10.0, 8.6, 10.6);
      this.camLerpActive = true;
      return;
    }

    const meta = ROOM_META[room];
    this.desiredTarget.copy(meta.center);
    this.desiredCamPos.copy(meta.cameraOffset);
    this.camLerpActive = true;

    if (moveAxolotl && this.currentStage > 0) {
      if (this.axolotl.mood === "sleep" && room !== "bedroom") {
        this.axolotl.mood = "idle";
      }
      const spot =
        room === "bathroom"
          ? new THREE.Vector3(-2.3, 0.04, 3.0)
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

  triggerDoorKnock(doorId: DoorId): void {
    this.doorShakeTimers[doorId] = 0.7;
    const door = this.world.doors[doorId];
    if (door) {
      const worldPos = new THREE.Vector3();
      door.getWorldPosition(worldPos);
      this.effects.spawnBurst(worldPos.add(new THREE.Vector3(0, 0.4, 0)), 0xfde047, 12);
    }
  }

  /** Projects a 3D world point (e.g. Egg or room floor center) to 2D viewport pixel coordinates for the ? finger guide! */
  getWorldScreenPos(target: "egg" | "floor"): { x: number; y: number } {
    const v =
      target === "egg"
        ? this.egg.group.position.clone().add(new THREE.Vector3(0, 0.65, 0))
        : this.axoPos.clone().add(new THREE.Vector3(0.7, 0.1, 0.5));
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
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
    this.axolotl.root.rotation.y = Math.PI;
    this.walkTarget = null;

    const platePos = new THREE.Vector3(2.6, 1.05, 1.8);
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
    this.effects.spawnMusicNotes(new THREE.Vector3(3.9, 0.5, -3.7), 4);
  }

  performHug(): void {
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnHearts(this.axoPos, 10);
  }

  performPlushie(): void {
    this.plushieBounceTimer = 2.0;
    this.axolotl.triggerMood("happy", 2.2);
    this.effects.spawnHearts(new THREE.Vector3(1.05, 0.4, -3.5), 7);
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

  capturePostcard(title: string, stageLabel: string, stars: number): string {
    this.renderer.render(this.scene, this.camera);

    const out = document.createElement("canvas");
    out.width = 1200;
    out.height = 900;
    const ctx = out.getContext("2d")!;

    const bg = ctx.createLinearGradient(0, 0, 1200, 900);
    bg.addColorStop(0, "#fce7f3");
    bg.addColorStop(0.5, "#e0f2fe");
    bg.addColorStop(1, "#fef3c7");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 900);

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
    ctx.fillText("Apps by KaZ · Axo Paxo · My Sweet Axolotl", 52, 874);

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
    if (this.tourActive) return;
    const dist = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    if (dist > 10) return;

    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    if (this.effects.minigameBubbles.length > 0) {
      const bubbleHits = this.raycaster.intersectObjects(this.effects.minigameBubbles, false);
      if (bubbleHits.length > 0) {
        this.effects.popBubbleMesh(bubbleHits[0].object as THREE.Mesh);
        this.callbacks.onBubblePop();
        return;
      }
    }

    if (this.currentStage === 0) {
      const eggHits = this.raycaster.intersectObject(this.egg.group, true);
      if (eggHits.length > 0) {
        this.callbacks.onEggTap();
        return;
      }
    }

    const worldHits = this.raycaster.intersectObjects([this.world.root, this.axolotl.root], true);
    for (const hit of worldHits) {
      const tag = hit.object.userData?.interact as string | undefined;
      if (tag) {
        this.callbacks.onObjectInteract(tag);
        return;
      }
    }

    if (this.currentStage > 0) {
      const floorHits = this.raycaster.intersectObjects(this.world.walkableFloors, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        if (this.axolotl.mood === "sleep") this.axolotl.mood = "idle";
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

    // Cinematic 3D Intro Tour choreography
    if (this.tourActive) {
      const stop = TOUR_STOPS[this.tourStepIndex];
      this.tourStepElapsed += dt;
      if (this.tourStepElapsed >= stop.duration) {
        this.tourStepElapsed = 0;
        this.tourStepIndex += 1;
        if (this.tourStepIndex >= TOUR_STOPS.length) {
          this.tourActive = false;
          this.controls.enabled = true;
          this.callbacks.onTourStep(null);
          this.focusRoom("bathroom", "room", false);
        } else {
          const next = TOUR_STOPS[this.tourStepIndex];
          this.desiredCamPos.copy(next.camPos);
          this.desiredTarget.copy(next.target);
          this.camLerpActive = true;
          this.callbacks.onTourStep(this.tourStepIndex);
        }
      }
    }

    // Smooth camera glide only during programmatic switches or intro tour
    if (this.camLerpActive) {
      const speed = this.tourActive ? 2.6 : 5.5;
      const alpha = Math.min(1, dt * speed);
      this.camera.position.lerp(this.desiredCamPos, alpha);
      this.controls.target.lerp(this.desiredTarget, alpha);
      if (
        !this.tourActive &&
        this.camera.position.distanceTo(this.desiredCamPos) < 0.05 &&
        this.controls.target.distanceTo(this.desiredTarget) < 0.05
      ) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredTarget);
        this.camLerpActive = false;
      }
    }
    this.controls.update();

    // Smooth Day / Night Sky Dome & Lighting Crossfade
    this.nightMix += (this.targetNightMix - this.nightMix) * Math.min(1, dt * 2.5);
    (this.world.nightSkyMesh.material as THREE.MeshBasicMaterial).opacity = this.nightMix;

    this.dirLight.intensity = THREE.MathUtils.lerp(1.05, 0.22, this.nightMix);
    this.dirLight.color.setHex(this.nightMix > 0.5 ? 0x8b7fd6 : 0xffe8cc);
    this.hemiLight.color.setHex(this.nightMix > 0.5 ? 0x9a8ad8 : 0xfff1dc);
    this.hemiLight.groundColor.setHex(this.nightMix > 0.5 ? 0x3b2a5c : 0xd8b4c8);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.88, 0.8, this.nightMix);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.62, 0.3, this.nightMix);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.42, 0.12, this.nightMix);
    this.world.bedsideLampLight.intensity = THREE.MathUtils.lerp(0.3, 4.2, this.nightMix);
    this.world.bedsideLampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.45, this.nightMix);

    this.world.sunGroup.visible = this.nightMix < 0.65;
    this.world.sunGroup.position.y = THREE.MathUtils.lerp(4.5, -2.0, this.nightMix);
    this.world.moonGroup.visible = this.nightMix > 0.35;
    this.world.moonGroup.position.y = THREE.MathUtils.lerp(-1.5, 3.9, this.nightMix);
    this.world.starsGroup.visible = this.nightMix > 0.35;
    this.world.starsGroup.rotation.y = elapsed * 0.04;

    this.world.cloudsGroup.rotation.y = elapsed * 0.02;
    this.world.waterMesh.position.y = 0.785 + Math.sin(elapsed * 2.8) * 0.015;

    // Gentle ambient floating sparkle motes
    this.world.ambientMotes.children.forEach((m) => {
      const ph = (m.userData.phase as number) || 0;
      m.position.y += Math.sin(elapsed * 1.4 + ph) * dt * 0.14;
    });

    // Door knock jiggle animation for all 4 closed 3D expansion doors
    (Object.keys(this.doorShakeTimers) as DoorId[]).forEach((id) => {
      if (this.doorShakeTimers[id] > 0) {
        this.doorShakeTimers[id] = Math.max(0, this.doorShakeTimers[id] - dt);
        const leaf = this.world.doors[id]?.userData?.doorLeaf as THREE.Group | undefined;
        if (leaf) {
          const decay = this.doorShakeTimers[id] / 0.7;
          leaf.rotation.y = Math.sin(elapsed * 42) * 0.1 * decay;
          leaf.rotation.z = Math.sin(elapsed * 32) * 0.035 * decay;
          if (this.doorShakeTimers[id] === 0) leaf.rotation.set(0, 0, 0);
        }
      }
    });

    // Retro Radio pulse
    if (this.radioPulseTimer > 0) {
      this.radioPulseTimer -= dt;
      const pulse = 1 + Math.sin(elapsed * 18) * 0.14;
      for (const sp of this.world.radioSpeakers) sp.scale.set(pulse, 1, pulse);
      this.world.radioGroup.rotation.z = Math.sin(elapsed * 12) * 0.05;
    } else {
      for (const sp of this.world.radioSpeakers) sp.scale.set(1, 1, 1);
      this.world.radioGroup.rotation.z = 0;
    }

    // Plushie bounce
    if (this.plushieBounceTimer > 0) {
      this.plushieBounceTimer -= dt;
      this.world.plushieGroup.position.y = 0.04 + Math.abs(Math.sin(elapsed * 10)) * 0.2;
    } else {
      this.world.plushieGroup.position.y = 0.04;
    }

    // Toy Car zoom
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

    // Axolotl 3D walking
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
