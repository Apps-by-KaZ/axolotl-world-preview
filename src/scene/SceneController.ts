import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CameraMode, GameStateData, RoomId, TimeOfDay } from "../state/GameState";
import { AxolotlModel, EggModel } from "./AxolotlModel";
import {
  buildWorld,
  resolveWorldCollision,
  ROOM_META,
  type DoorId,
  type WorldRefs
} from "./WorldBuilder";
import { addSoftContours } from "./Contours";
import { ScreenSpaceOutlinePass } from "./OutlinePass";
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

interface ArcHop {
  start: THREE.Vector3;
  end: THREE.Vector3;
  height: number;
  t: number;
  duration: number;
  onLand?: () => void;
}

interface SlideAnim {
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  duration: number;
  onDone?: () => void;
}

const OVERVIEW_CAM = new THREE.Vector3(0.4, 15.2, 15.6);
const OVERVIEW_TARGET = new THREE.Vector3(0.0, 0.45, -1.1);

const TOUR_STOPS: TourStop[] = [
  { camPos: OVERVIEW_CAM.clone(), target: OVERVIEW_TARGET.clone(), duration: 2.8 },
  { camPos: ROOM_META.bathroom.cameraOffset.clone(), target: ROOM_META.bathroom.center.clone(), duration: 2.4 },
  { camPos: ROOM_META.garden.cameraOffset.clone(), target: ROOM_META.garden.center.clone(), duration: 2.4 },
  { camPos: ROOM_META.wardrobe.cameraOffset.clone(), target: ROOM_META.wardrobe.center.clone(), duration: 2.4 },
  { camPos: ROOM_META.pool.cameraOffset.clone(), target: ROOM_META.pool.center.clone(), duration: 2.5 }
];

// Room adjacency graph & doorway waypoints for smooth multi-room walking!
const ROOM_EDGES: Record<RoomId, { to: RoomId; via: THREE.Vector3 }[]> = {
  bathroom: [
    { to: "dining", via: new THREE.Vector3(0, 0.04, 3.8) },
    { to: "bedroom", via: new THREE.Vector3(-1.15, 0.04, 0) }
  ],
  dining: [
    { to: "bathroom", via: new THREE.Vector3(0, 0.04, 3.8) },
    { to: "playroom", via: new THREE.Vector3(1.15, 0.04, 0) },
    { to: "garden", via: new THREE.Vector3(4.92, 0.04, 2.45) }
  ],
  bedroom: [
    { to: "bathroom", via: new THREE.Vector3(-1.15, 0.04, 0) },
    { to: "playroom", via: new THREE.Vector3(0, 0.04, -1.1) },
    { to: "wardrobe", via: new THREE.Vector3(-4.92, 0.04, -2.45) }
  ],
  playroom: [
    { to: "dining", via: new THREE.Vector3(1.15, 0.04, 0) },
    { to: "bedroom", via: new THREE.Vector3(0, 0.04, -1.1) },
    { to: "pool", via: new THREE.Vector3(2.45, 0.04, -4.92) }
  ],
  wardrobe: [{ to: "bedroom", via: new THREE.Vector3(-4.92, 0.04, -2.45) }],
  pool: [{ to: "playroom", via: new THREE.Vector3(2.45, 0.04, -4.92) }],
  garden: [{ to: "dining", via: new THREE.Vector3(4.92, 0.04, 2.45) }]
};

function detectRoomAt(pos: THREE.Vector3): RoomId {
  if (pos.x < -4.92) return "wardrobe";
  if (pos.x > 4.92) return "garden";
  if (pos.z < -4.92) return "pool";
  if (pos.x < 0 && pos.z >= 0) return "bathroom";
  if (pos.x >= 0 && pos.z >= 0) return "dining";
  if (pos.x < 0 && pos.z < 0) return "bedroom";
  return "playroom";
}

function buildRoomPath(from: RoomId, to: RoomId): THREE.Vector3[] {
  if (from === to) return [ROOM_META[to].walkSpot.clone()];
  const queue: { room: RoomId; pts: THREE.Vector3[] }[] = [{ room: from, pts: [] }];
  const visited = new Set<RoomId>([from]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of ROOM_EDGES[cur.room]) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      const nextPts = [...cur.pts, ROOM_META[cur.room].walkSpot.clone(), edge.via.clone()];
      if (edge.to === to) {
        nextPts.push(ROOM_META[to].walkSpot.clone());
        return nextPts;
      }
      queue.push({ room: edge.to, pts: nextPts });
    }
  }
  return [ROOM_META[to].walkSpot.clone()];
}

/** 2D segment-to-segment intersection check for accurate 360° wall cutaway! */
function segmentsIntersect2D(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number
): boolean {
  const ccw = (p1x: number, p1z: number, p2x: number, p2z: number, p3x: number, p3z: number) =>
    (p3z - p1z) * (p2x - p1x) > (p2z - p1z) * (p3x - p1x);
  return (
    ccw(ax, az, cx, cz, dx, dz) !== ccw(bx, bz, cx, cz, dx, dz) &&
    ccw(ax, az, bx, bz, cx, cz) !== ccw(ax, az, bx, bz, dx, dz)
  );
}

export class SceneController {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private outlinePass: ScreenSpaceOutlinePass;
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

  // Camera state
  private cameraMode: CameraMode = "overview";
  private desiredCamPos = OVERVIEW_CAM.clone();
  private desiredTarget = OVERVIEW_TARGET.clone();
  private camLerpActive = false;

  // Intro Tour
  private tourActive = false;
  private tourStepIndex = 0;
  private tourStepElapsed = 0;

  // Axolotl movement & smooth animation queue
  private axoPos = new THREE.Vector3(-2.25, 0.04, 3.15);
  private walkQueue: THREE.Vector3[] = [];
  private onWalkComplete: (() => void) | null = null;
  private activeHop: ArcHop | null = null;
  private activeSlide: SlideAnim | null = null;
  private swimmingActive = false;
  private swimAngle = 0;
  private swimRippleTimer = 0;
  private stepSoundTimer = 0;
  private inSpecialSpot = false; // true when in tub, on bed, in pool, in sandbox, or on slide

  // Day/Night smooth blend
  private nightMix = 0;
  private targetNightMix = 0;
  private zzzTimer = 0;

  // Interactive prop animations
  private carZoomTimer = 0;
  private carAngle = 0;
  private radioPulseTimer = 0;
  private plushieBounceTimer = 0;
  private beachBallBounceTimer = 0;
  private previewUnlockDoors = true;
  private doorShakeTimers: Record<DoorId, number> = {
    door_spa: 0,
    door_wardrobe: 0,
    door_pool: 0,
    door_garden: 0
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
    this.outlinePass = new ScreenSpaceOutlinePass(window.innerWidth, window.innerHeight, this.renderer.getPixelRatio());
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.90;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9cd6f5);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
    this.camera.position.copy(this.desiredCamPos);

    // STRICT ZERO-INERTIA KID-PROOF ORBIT CONTROLS!
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.target.copy(this.desiredTarget);
    this.applyControlLimits("overview");
    this.controls.addEventListener("start", () => {
      this.camLerpActive = false;
    });

    // Cozy Warm Pastel Lighting Rig (never washed-out white!)
    this.hemiLight = new THREE.HemisphereLight(0xfff3de, 0x8c7399, 0.34);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8c8, 1.52);
    this.dirLight.position.set(10.5, 15.5, 9.5);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 42;
    const d = 19.0;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0x9bb5e8, 0.20);
    this.fillLight.position.set(-9, 7, -7);
    this.scene.add(this.fillLight);

    this.world = buildWorld();
    this.scene.add(this.world.root);
    addSoftContours(this.world.root);

    this.egg = new EggModel();
    this.egg.group.position.set(-2.15, 0.04, 3.1);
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

  private applyControlLimits(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === "overview") {
      this.controls.minDistance = 10.0;
      this.controls.maxDistance = 24.5;
      this.controls.minPolarAngle = 0.42;
      this.controls.maxPolarAngle = 0.94;
    } else {
      // Intimate inside-room 360° orbit!
      this.controls.minDistance = 2.6;
      this.controls.maxDistance = 6.2;
      this.controls.minPolarAngle = 0.22;
      this.controls.maxPolarAngle = 1.06;
    }
  }

  syncState(state: GameStateData): void {
    this.currentStage = state.stage;
    this.previewUnlockDoors = state.previewUnlockDoors;
    this.egg.group.visible = state.stage === 0;
    this.axolotl.root.visible = state.stage > 0;
    this.axolotl.setColor(state.colorId);
    this.axolotl.setStage(state.stage);
    this.axolotl.setOutfit(state.equippedOutfit);
    this.axolotl.setEquipped(state.equipped);
    this.targetNightMix = state.timeOfDay === "night" ? 1 : 0;
  }

  startIntroTour(): void {
    this.tourActive = true;
    this.tourStepIndex = 0;
    this.tourStepElapsed = 0;
    this.controls.enabled = false;
    this.applyControlLimits("overview");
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

  focusRoom(room: RoomId, mode: CameraMode, walkAxolotl = true, instant = false): void {
    this.applyControlLimits(mode);

    if (mode === "overview") {
      this.desiredTarget.copy(OVERVIEW_TARGET);
      this.desiredCamPos.copy(OVERVIEW_CAM);
      if (instant) {
        this.camera.position.copy(OVERVIEW_CAM);
        this.controls.target.copy(OVERVIEW_TARGET);
        this.camLerpActive = false;
      } else {
        this.camLerpActive = true;
      }
      return;
    }

    const meta = ROOM_META[room];
    this.desiredTarget.copy(meta.center);
    this.desiredCamPos.copy(meta.cameraOffset);
    if (instant) {
      this.camera.position.copy(meta.cameraOffset);
      this.controls.target.copy(meta.center);
      this.camLerpActive = false;
      if (walkAxolotl && this.currentStage > 0) {
        this.axoPos.copy(meta.walkSpot);
        this.axolotl.root.position.copy(meta.walkSpot);
        this.walkQueue = [];
      }
      return;
    }
    this.camLerpActive = true;

    if (walkAxolotl && this.currentStage > 0) {
      this.exitSpecialSpot(() => {
        const currentRoom = detectRoomAt(this.axoPos);
        const path = buildRoomPath(currentRoom, room);
        // If target room is multiple rooms away, begin smoothly right at its doorway so the child immediately sees the axolotl walk through the door into the room!
        if (path.length > 3) {
          const entryDoor = path[path.length - 2];
          this.axoPos.copy(entryDoor);
          this.axolotl.root.position.copy(entryDoor);
          this.walkQueue = [path[path.length - 1]];
        } else {
          this.walkQueue = path;
        }
        this.onWalkComplete = null;
      });
    }
  }

  /** Helper: if axolotl is currently inside tub/bed/pool/sandbox, smoothly hop out onto safe floor first! */
  private exitSpecialSpot(then: () => void): void {
    this.swimmingActive = false;
    this.activeSlide = null;
    if (this.axolotl.mood === "sleep" || this.axolotl.mood === "swim" || this.axolotl.mood === "dig") {
      this.axolotl.mood = "idle";
    }
    if (!this.inSpecialSpot) {
      then();
      return;
    }
    const safePos = resolveWorldCollision(new THREE.Vector3(this.axoPos.x, 0.04, this.axoPos.z), this.world.walkRects, this.world.obstacles);
    this.inSpecialSpot = false;
    this.activeHop = {
      start: this.axoPos.clone(),
      end: safePos,
      height: 0.45,
      t: 0,
      duration: 0.42,
      onLand: then
    };
  }

  triggerDoorKnock(doorId: DoorId): void {
    this.doorShakeTimers[doorId] = 0.7;
    const door = this.world.doors[doorId];
    if (door) {
      const worldPos = new THREE.Vector3();
      door.getWorldPosition(worldPos);
      this.effects.spawnBurst(worldPos.add(new THREE.Vector3(0, 0.4, 0)), 0xfde047, 10);
    }
  }

  getWorldScreenPos(target: "egg" | "floor"): { x: number; y: number } {
    const v =
      target === "egg"
        ? this.egg.group.position.clone().add(new THREE.Vector3(0, 0.65, 0))
        : this.axoPos.clone().add(new THREE.Vector3(0.6, 0.1, 0.4));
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

  /** Smooth walk to tub rim -> parabolic hop into tub -> growing soap bubbles! */
  performSoap(): void {
    const doBubble = () => {
      this.inSpecialSpot = true;
      this.axolotl.triggerMood("happy", 2.4);
      this.effects.spawnSoapFoam(this.world.tubSpot);
    };
    if (this.axoPos.distanceTo(this.world.tubSpot) < 0.35) {
      doBubble();
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "bathroom");
      path[path.length - 1] = this.world.tubApproachSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.activeHop = {
          start: this.axoPos.clone(),
          end: this.world.tubSpot.clone(),
          height: 0.72,
          t: 0,
          duration: 0.52,
          onLand: doBubble
        };
      };
    });
  }

  /** Smooth walk to tub rim -> parabolic hop into tub -> continuous animated shower stream! */
  performShower(): void {
    const doShower = () => {
      this.inSpecialSpot = true;
      this.axolotl.triggerMood("happy", 2.6);
      this.effects.startShowerStream(this.world.tubSpot, 2.2);
    };
    if (this.axoPos.distanceTo(this.world.tubSpot) < 0.35) {
      doShower();
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "bathroom");
      path[path.length - 1] = this.world.tubApproachSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.activeHop = {
          start: this.axoPos.clone(),
          end: this.world.tubSpot.clone(),
          height: 0.72,
          t: 0,
          duration: 0.52,
          onLand: doShower
        };
      };
    });
  }

  /** Smooth walk to dining table -> arc food to mouth -> happy chomp! */
  performFeed(food: FoodType): void {
    const eatNow = () => {
      this.axolotl.root.rotation.y = Math.PI;
      const platePos = new THREE.Vector3(2.6, 1.05, 1.8);
      const mouthPos = this.axoPos.clone().add(new THREE.Vector3(0, 0.85, 0));
      this.effects.spawnFlyingFood(food, platePos, mouthPos, () => {
        this.axolotl.triggerMood("chomp", 1.9);
        this.effects.spawnHearts(this.axoPos, 5);
        this.effects.spawnBurst(this.axoPos, 0xfde047, 10);
      });
    };
    if (this.axoPos.distanceTo(this.world.diningSpot) < 0.35) {
      eatNow();
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "dining");
      path[path.length - 1] = this.world.diningSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = eatNow;
    });
  }

  /** Smooth walk to bedside -> parabolic hop onto cozy bed -> slow breathing sleep! */
  performSleep(tod: TimeOfDay): void {
    this.targetNightMix = tod === "night" ? 1 : 0;
    if (tod === "night") {
      const sleepNow = () => {
        this.inSpecialSpot = true;
        this.axolotl.root.rotation.y = 0;
        this.axolotl.mood = "sleep";
        this.effects.spawnZzz(this.world.bedSpot);
      };
      if (this.axoPos.distanceTo(this.world.bedSpot) < 0.35) {
        sleepNow();
        return;
      }
      this.exitSpecialSpot(() => {
        const path = buildRoomPath(detectRoomAt(this.axoPos), "bedroom");
        path[path.length - 1] = this.world.bedApproachSpot.clone();
        this.walkQueue = path;
        this.onWalkComplete = () => {
          this.activeHop = {
            start: this.axoPos.clone(),
            end: this.world.bedSpot.clone(),
            height: 0.72,
            t: 0,
            duration: 0.55,
            onLand: sleepNow
          };
        };
      });
    } else {
      this.exitSpecialSpot(() => {
        this.axolotl.triggerMood("happy", 2.0);
        this.effects.spawnBurst(this.axoPos, 0xffe066, 12);
      });
    }
  }

  performMusic(): void {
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
    this.exitSpecialSpot(() => {
      const pt = resolveWorldCollision(new THREE.Vector3(1.75, 0.04, -2.95), this.world.walkRects, this.world.obstacles);
      this.walkQueue = [pt];
      this.onWalkComplete = null;
    });
  }

  performToyCar(): void {
    this.carZoomTimer = 3.0;
    this.axolotl.triggerMood("happy", 1.8);
  }

  performTwirl(): void {
    this.axolotl.triggerMood("twirl", 1.4);
    this.effects.spawnBurst(this.axoPos, 0xf472b6, 14);
  }

  /** Smooth dive into the Swimming Pool & buoyant oval swim with water ripples! */
  performSwim(): void {
    const startSwimming = () => {
      this.inSpecialSpot = true;
      this.swimmingActive = true;
      this.axolotl.mood = "swim";
      this.effects.spawnWaterSplash(this.world.poolSwimCenter, 0.25);
    };
    if (this.swimmingActive) {
      this.effects.spawnWaterSplash(this.axoPos, 0.25);
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "pool");
      path[path.length - 1] = this.world.poolDeckSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.activeHop = {
          start: this.axoPos.clone(),
          end: this.world.poolSwimCenter.clone(),
          height: 0.75,
          t: 0,
          duration: 0.55,
          onLand: startSwimming
        };
      };
    });
  }

  performSplash(): void {
    this.beachBallBounceTimer = 2.0;
    this.effects.spawnWaterSplash(this.swimmingActive ? this.axoPos : this.world.poolSwimCenter, 0.25);
    if (!this.swimmingActive) this.performSwim();
  }

  /** Smooth hop into Garden Sandbox with digging wiggle & sand puffs! */
  performSandbox(): void {
    const digNow = () => {
      this.inSpecialSpot = true;
      this.axolotl.triggerMood("dig", 2.8);
      this.effects.spawnSandPuffs(this.world.sandboxSpot);
      this.effects.spawnHearts(this.world.sandboxSpot, 5);
    };
    if (this.axoPos.distanceTo(this.world.sandboxSpot) < 0.35) {
      digNow();
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "garden");
      path[path.length - 1] = this.world.sandboxApproachSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.activeHop = {
          start: this.axoPos.clone(),
          end: this.world.sandboxSpot.clone(),
          height: 0.65,
          t: 0,
          duration: 0.5,
          onLand: digNow
        };
      };
    });
  }

  /** Smooth hop up to climbing frame platform -> joyful slide down the pink slide! */
  performSlide(): void {
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "garden");
      path[path.length - 1] = this.world.slideStartSpot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.inSpecialSpot = true;
        this.activeHop = {
          start: this.axoPos.clone(),
          end: this.world.slideTopSpot.clone(),
          height: 0.9,
          t: 0,
          duration: 0.58,
          onLand: () => {
            this.axolotl.root.rotation.y = -Math.PI / 2;
            this.axolotl.triggerMood("happy", 1.8);
            this.activeSlide = {
              start: this.world.slideTopSpot.clone(),
              end: this.world.slideEndSpot.clone(),
              t: 0,
              duration: 0.85,
              onDone: () => {
                this.inSpecialSpot = false;
                this.axolotl.triggerMood("happy", 1.8);
                this.effects.spawnBurst(this.world.slideEndSpot, 0xfde047, 16);
              }
            };
          }
        };
      };
    });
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

  /** Dynamically lowers any wall sitting between camera & room center/axolotl so 360° NEVER blocks view! */
  private updateCutawayWalls(dt: number): void {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const tgtX = this.controls.target.x;
    const tgtZ = this.controls.target.z;
    const axoX = this.axoPos.x;
    const axoZ = this.axoPos.z;

    for (const wall of this.world.cutawayWalls) {
      let targetScaleY = this.cameraMode === "overview" ? wall.overviewScale : 1.0;

      if (this.cameraMode === "room") {
        // Check if wall intersects either camera->target OR camera->axolotl sightline
        const blocksTarget = segmentsIntersect2D(camX, camZ, tgtX, tgtZ, wall.ax, wall.az, wall.bx, wall.bz);
        const blocksAxo = segmentsIntersect2D(camX, camZ, axoX, axoZ, wall.ax, wall.az, wall.bx, wall.bz);
        if (blocksTarget || blocksAxo) {
          targetScaleY = 0.14;
        }
      }

      wall.group.scale.y += (targetScaleY - wall.group.scale.y) * Math.min(1, dt * 11);
    }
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
    this.outlinePass.resize(window.innerWidth, window.innerHeight, this.renderer.getPixelRatio());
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
        const safePt = resolveWorldCollision(
          new THREE.Vector3(pt.x, 0.04, pt.z),
          this.world.walkRects,
          this.world.obstacles
        );
        this.exitSpecialSpot(() => {
          this.walkQueue = [safePt];
          this.onWalkComplete = null;
          this.effects.spawnFloorRipple(safePt);
        });
      }
    }
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Intro Tour choreography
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
          this.focusRoom("bathroom", "overview", false);
        } else {
          const next = TOUR_STOPS[this.tourStepIndex];
          this.desiredCamPos.copy(next.camPos);
          this.desiredTarget.copy(next.target);
          this.camLerpActive = true;
          this.applyControlLimits(this.tourStepIndex === 0 ? "overview" : "room");
          this.callbacks.onTourStep(this.tourStepIndex);
        }
      }
    }

    // Smooth camera ease-in during room zoom / overview switch / tour
    if (this.camLerpActive) {
      const speed = this.tourActive ? 2.6 : 5.2;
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

    // Dynamic 360° Wall Cutaway!
    this.updateCutawayWalls(dt);

    // Day / Night crossfade (cozy warm pastel day <-> lavender twilight night!)
    this.nightMix += (this.targetNightMix - this.nightMix) * Math.min(1, dt * 2.5);
    (this.world.nightSkyMesh.material as THREE.MeshBasicMaterial).opacity = this.nightMix;

    this.dirLight.intensity = THREE.MathUtils.lerp(1.52, 0.24, this.nightMix);
    this.dirLight.color.setHex(this.nightMix > 0.5 ? 0x8b7fd6 : 0xffe6c8);
    this.hemiLight.color.setHex(this.nightMix > 0.5 ? 0x9a8ad8 : 0xfff0da);
    this.hemiLight.groundColor.setHex(this.nightMix > 0.5 ? 0x3b2a5c : 0x8c7399);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.90, 0.80, this.nightMix);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.34, 0.22, this.nightMix);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.22, 0.10, this.nightMix);
    this.world.bedsideLampLight.intensity = THREE.MathUtils.lerp(0.3, 4.2, this.nightMix);
    this.world.bedsideLampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.45, this.nightMix);

    this.world.sunGroup.visible = this.nightMix < 0.65;
    this.world.sunGroup.position.y = THREE.MathUtils.lerp(5.2, -2.0, this.nightMix);
    this.world.moonGroup.visible = this.nightMix > 0.35;
    this.world.moonGroup.position.y = THREE.MathUtils.lerp(-1.5, 4.4, this.nightMix);
    this.world.starsGroup.visible = this.nightMix > 0.35;
    this.world.starsGroup.rotation.y = elapsed * 0.04;
    this.world.cloudsGroup.rotation.y = elapsed * 0.018;

    // Gentle animated water surfaces & floating pool toys!
    this.world.waterMesh.position.y = 0.785 + Math.sin(elapsed * 2.8) * 0.014;
    this.world.poolWaterMesh.position.y = 0.18 + Math.sin(elapsed * 2.4) * 0.016;
    this.world.floatieGroup.position.y = 0.27 + Math.sin(elapsed * 2.2) * 0.025;
    this.world.floatieGroup.rotation.y = elapsed * 0.25;

    if (this.beachBallBounceTimer > 0) {
      this.beachBallBounceTimer -= dt;
      this.world.beachBallMesh.position.y = 0.32 + Math.abs(Math.sin(elapsed * 9)) * 0.45;
      this.world.beachBallMesh.rotation.x += dt * 4;
    } else {
      this.world.beachBallMesh.position.y = 0.32 + Math.sin(elapsed * 2.6 + 1.2) * 0.025;
    }

    this.world.ambientMotes.children.forEach((m) => {
      const ph = (m.userData.phase as number) || 0;
      m.position.y += Math.sin(elapsed * 1.4 + ph) * dt * 0.14;
    });

    // Smoothly swing open preview-unlocked expansion doors OR jiggle when locked!
    const doorList: DoorId[] = ["door_spa", "door_wardrobe", "door_pool", "door_garden"];
    for (const id of doorList) {
      const hinge = this.world.doors[id]?.userData?.doorLeaf as THREE.Group | undefined;
      if (!hinge) continue;
      if (this.doorShakeTimers[id] > 0) {
        this.doorShakeTimers[id] = Math.max(0, this.doorShakeTimers[id] - dt);
        const decay = this.doorShakeTimers[id] / 0.7;
        hinge.rotation.y = Math.sin(elapsed * 42) * 0.1 * decay;
      } else {
        const shouldOpen = this.previewUnlockDoors && id !== "door_spa";
        const targetRot = shouldOpen ? -1.42 : 0;
        hinge.rotation.y += (targetRot - hinge.rotation.y) * Math.min(1, dt * 6);
      }
    }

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

    // --- AXOLOTL SMOOTH MOTION ENGINE (Hop / Slide / Swim / Collision-Safe Walk) ---
    let isWalking = false;

    if (this.activeHop) {
      this.activeHop.t += dt / this.activeHop.duration;
      const t = Math.min(1, this.activeHop.t);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.axoPos.lerpVectors(this.activeHop.start, this.activeHop.end, ease);
      this.axoPos.y += Math.sin(t * Math.PI) * this.activeHop.height;
      this.axolotl.root.position.copy(this.axoPos);
      if (t >= 1) {
        const done = this.activeHop.onLand;
        this.axoPos.copy(this.activeHop.end);
        this.axolotl.root.position.copy(this.axoPos);
        this.activeHop = null;
        done?.();
      }
    } else if (this.activeSlide) {
      this.activeSlide.t += dt / this.activeSlide.duration;
      const t = Math.min(1, this.activeSlide.t);
      const ease = t * t * (3 - 2 * t);
      this.axoPos.lerpVectors(this.activeSlide.start, this.activeSlide.end, ease);
      this.axolotl.root.position.copy(this.axoPos);
      if (t >= 1) {
        const done = this.activeSlide.onDone;
        this.activeSlide = null;
        done?.();
      }
    } else if (this.swimmingActive && this.currentStage > 0) {
      this.swimAngle += dt * 1.15;
      const cx = this.world.poolSwimCenter.x + Math.cos(this.swimAngle) * 0.72;
      const cz = this.world.poolSwimCenter.z + Math.sin(this.swimAngle * 1.2) * 0.62;
      const dx = cx - this.axoPos.x;
      const dz = cz - this.axoPos.z;
      this.axoPos.set(cx, 0.14 + Math.sin(elapsed * 3.5) * 0.03, cz);
      this.axolotl.root.position.copy(this.axoPos);
      const yaw = Math.atan2(dx, dz);
      let dYaw = yaw - this.axolotl.root.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.axolotl.root.rotation.y += dYaw * Math.min(1, dt * 8);

      this.swimRippleTimer -= dt;
      if (this.swimRippleTimer <= 0) {
        this.swimRippleTimer = 0.55;
        this.effects.spawnWaterRipple(this.axoPos, 0.25, 0xe0f2fe, 2.2);
      }
    } else if (this.walkQueue.length > 0 && this.currentStage > 0) {
      const target = this.walkQueue[0];
      const diff = new THREE.Vector3().subVectors(target, this.axoPos);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.1) {
        isWalking = true;
        const speed = 4.6;
        const step = Math.min(dist, speed * dt);
        diff.normalize();
        const candidate = this.axoPos.clone().addScaledVector(diff, step);
        candidate.y = 0.04;
        const resolved = resolveWorldCollision(candidate, this.world.walkRects, this.world.obstacles);
        this.axoPos.copy(resolved);
        this.axolotl.root.position.copy(this.axoPos);

        const targetYaw = Math.atan2(diff.x, diff.z);
        let deltaYaw = targetYaw - this.axolotl.root.rotation.y;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        this.axolotl.root.rotation.y += deltaYaw * Math.min(1, dt * 11);

        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.26;
          this.callbacks.onStepSound();
        }
      } else {
        this.walkQueue.shift();
        if (this.walkQueue.length === 0 && this.onWalkComplete) {
          const cb = this.onWalkComplete;
          this.onWalkComplete = null;
          cb();
        }
      }
    }

    if (this.axolotl.mood === "sleep" && this.currentStage > 0) {
      this.zzzTimer -= dt;
      if (this.zzzTimer <= 0) {
        this.zzzTimer = 1.65;
        this.effects.spawnZzz(this.axoPos);
      }
    }

    this.egg.update(dt, elapsed);
    this.axolotl.update(dt, elapsed, isWalking);
    this.effects.update(dt, elapsed);

    this.outlinePass.render(this.renderer, this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.outlinePass.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
