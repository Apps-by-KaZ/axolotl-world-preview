import { CHEST_SPOT } from "./GiftChest";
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
  DOOR_SPECS,
  type ObstacleCollider,
  type WalkRect,
  type WorldRefs,
  updateMirror
} from "./WorldBuilder";
import { addSoftContours } from "./Contours";
import {
  CHAIR_SEATS,
  FRIDGE_AXO_SPOT,
  FRIDGE_VIEW,
  SHOP_SPOTS,
  updateShop,
  friendReact,
  checkoutBasket,
  type FriendId,
  STOVE_AXO_SPOT,
  isFridgeOpen,
  setFridgeOpen,
  startCooking,
  updateKitchen,
  SHOP_OFFSET
} from "./KitchenShop";
import { updateTown, playGiftUnwrap, GIFT, type ToyKind } from "./Town";
import { ScreenSpaceOutlinePass } from "./OutlinePass";
import { EffectsManager, type FoodType } from "./EffectsManager";

export interface SceneCallbacks {
  onEggTap: () => void;
  onBubblePop: () => void;
  onObjectInteract: (obj: string) => void;
  onStepSound: () => void;
  onTourStep: (stepIndex: number | null) => void;
  onTourDismiss?: () => void;
  onRoomChanged?: (room: RoomId) => void;
  onFridgeChange?: (open: boolean) => void;
  onFriendGreet?: (id: FriendId) => void;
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

// Exact deterministic fixed Bird's-Eye Map pose (shows all 7 rooms + lush garden!)
export const MAP_CAM_POS = new THREE.Vector3(0.1, 15.8, 13.8);
export const MAP_CAM_TARGET = new THREE.Vector3(0.0, 0.35, 0.25);
const WALK_TARGET_Y = 0.62;
const DEFAULT_WALK_OFFSET = new THREE.Vector3(0, 1.55, 4.15);
const OVERVIEW_CAM = MAP_CAM_POS;
const OVERVIEW_TARGET = MAP_CAM_TARGET;

interface CameraTransition {
  startTimeMs: number;
  durationMs: number;
  fromPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPos: THREE.Vector3;
  toTarget: THREE.Vector3;
  toMode: CameraMode;
  dynamicAxoFollow: boolean;
  returnOffset: THREE.Vector3 | null;
}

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
    { to: "bedroom", via: new THREE.Vector3(-1.15, 0.04, 0) },
    { to: "pool", via: new THREE.Vector3(-4.92, 0.04, 2.45) }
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
    { to: "kumbal", via: new THREE.Vector3(2.45, 0.04, -4.92) }
  ],
  kumbal: [{ to: "playroom", via: new THREE.Vector3(2.45, 0.04, -4.92) }],
  wardrobe: [{ to: "bedroom", via: new THREE.Vector3(-4.92, 0.04, -2.45) }],
  pool: [{ to: "bathroom", via: new THREE.Vector3(-4.92, 0.04, 2.45) }],
  garden: [
    { to: "dining", via: new THREE.Vector3(4.92, 0.04, 2.45) },
    { to: "town", via: new THREE.Vector3(6.5, 0.04, -0.2) }
  ],
  // Outdoor Town: road from the garden gate, then a plaza with three walk-in buildings
  town: [
    { to: "garden", via: new THREE.Vector3(6.5, 0.04, -0.2) },
    { to: "shop", via: new THREE.Vector3(23.55, 0.04, -2.3) },
    { to: "gifthouse", via: new THREE.Vector3(28.5, 0.04, -2.3) },
    { to: "school", via: new THREE.Vector3(33.5, 0.04, -2.3) }
  ],
  shop: [{ to: "town", via: new THREE.Vector3(23.55, 0.04, -2.3) }],
  gifthouse: [{ to: "town", via: new THREE.Vector3(28.5, 0.04, -2.3) }],
  school: [{ to: "town", via: new THREE.Vector3(33.5, 0.04, -2.3) }]
};

function detectRoomAt(pos: THREE.Vector3): RoomId {
  if (pos.z < -4.92 && pos.x > -0.2) return "kumbal";
  if (pos.x < -4.92 && pos.z >= 0) return "pool";
  if (pos.x < -4.92) return "wardrobe";
  if (pos.x > 21 && pos.z < -2.6) return pos.x < 26 ? "shop" : pos.x < 30.95 ? "gifthouse" : "school";
  if (pos.x > 4.92 && pos.z < 0.1) return "town";
  if (pos.x > 10.2) return "town";
  if (pos.x > 4.92) return "garden";
  if (pos.x < 0 && pos.z >= 0) return "bathroom";
  if (pos.x >= 0 && pos.z >= 0) return "dining";
  if (pos.x < 0 && pos.z < 0) return "bedroom";
  return "playroom";
}

function buildRoomPath(from: RoomId, to: RoomId, finalSpot?: THREE.Vector3): THREE.Vector3[] {
  const dest = (finalSpot ?? ROOM_META[to].walkSpot).clone();
  if (from === to) return [dest];
  const queue: { room: RoomId; pts: THREE.Vector3[] }[] = [{ room: from, pts: [] }];
  const visited = new Set<RoomId>([from]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of ROOM_EDGES[cur.room]) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      const nextPts = [...cur.pts, edge.via.clone()];
      if (edge.to === to) {
        nextPts.push(dest);
        return nextPts;
      }
      // Pass through intermediate room walkSpot only when crossing 2+ rooms
      nextPts.push(ROOM_META[edge.to].walkSpot.clone());
      queue.push({ room: edge.to, pts: nextPts });
    }
  }
  return [dest];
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
  private cameraMode: CameraMode = "room";
  private savedWalkOffset = DEFAULT_WALK_OFFSET.clone();
  private camTransition: CameraTransition | null = null;
  private lastDetectedRoom: RoomId = "bathroom";
  private joyVec = new THREE.Vector2(0, 0);
  private keysPressed = new Set<string>();
  private mapPinGroup = new THREE.Group();
  private targetRingGroup = new THREE.Group();
  private pathDotsGroup = new THREE.Group();
  private pathDotMeshes: THREE.Mesh[] = [];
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
  private inspectView: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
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
  /** Interior doors start OPEN; each can be swung closed/open by tapping it or the Door button. */
  private doorOpen: Record<DoorId, boolean> = { door_spa: true, door_wardrobe: true, door_pool: true, door_garden: true };
  private doorColliders: Partial<Record<DoorId, ObstacleCollider>> = {};
  private doorRects: Partial<Record<DoorId, WalkRect>> = {};
  private doorShakeTimers: Record<DoorId, number> = {
    door_spa: 0,
    door_wardrobe: 0,
    door_pool: 0,
    door_garden: 0
  };

  private pointerDownPos = new THREE.Vector2();
  private canvasDragVec = new THREE.Vector2(0, 0);
  private dragPointerId: number | null = null;
  private dragTouchId: number | null = null;
  private dragActive = false;
  private eggDragTriggered = false;
  private touchRingEl: HTMLDivElement | null = null;
  private touchThumbEl: HTMLDivElement | null = null;
  private raycaster = new THREE.Raycaster();
  private currentStage = 0;
  private shadowDirty = true;
  private shadowFrameCounter = 0;
  private readonly _camForward = new THREE.Vector3();
  private readonly _camRight = new THREE.Vector3();
  private readonly _moveDir = new THREE.Vector3();
  private readonly _candidate = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, callbacks: SceneCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const isMobile = window.innerWidth <= 768 || navigator.maxTouchPoints > 0;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.outlinePass = new ScreenSpaceOutlinePass(window.innerWidth, window.innerHeight, this.renderer.getPixelRatio());
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.90;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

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
    this.controls.dampingFactor = 0;
    this.controls.enableRotate = false;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.target.copy(this.desiredTarget);
    const initTarget = new THREE.Vector3(this.axoPos.x, WALK_TARGET_Y, this.axoPos.z);
    this.desiredTarget.copy(initTarget);
    this.desiredCamPos.copy(initTarget).add(this.savedWalkOffset);
    this.camera.position.copy(this.desiredCamPos);
    this.controls.target.copy(this.desiredTarget);
    this.applyControlLimits("room");
    this.controls.addEventListener("start", () => {
      this.camLerpActive = false;
    });
    this.controls.addEventListener("change", () => {
      if (this.cameraMode === "room" && !this.camTransition && !this.tourActive) {
        this.savedWalkOffset.copy(this.camera.position).sub(this.controls.target);
      }
    });

    // Cozy Warm Pastel Lighting Rig (never washed-out white!)
    this.hemiLight = new THREE.HemisphereLight(0xfff3de, 0x8c7399, 0.34);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8c8, 1.52);
    this.dirLight.position.set(10.5, 15.5, 9.5);
    this.dirLight.castShadow = true;
    const shadowRes = isMobile ? 512 : 1024;
    this.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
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
    (window as unknown as Record<string, unknown>).__axoTest = { axolotl: this.axolotl, focusRoom: this.focusRoom.bind(this), scene: this };

    this.effects = new EffectsManager();
    this.scene.add(this.effects.group);

    this.buildNavigationOverlays();
    this.outlinePass.cacheSkipObjects(this.scene, [
      this.effects.group,
      this.mapPinGroup,
      this.targetRingGroup,
      this.pathDotsGroup
    ]);

    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);

    // Read-only debug telemetry for automated Playwright verification
    (window as unknown as Record<string, unknown>).__AXO_DEBUG__ = () => ({
      axoPos: { x: +this.axoPos.x.toFixed(4), y: +this.axoPos.y.toFixed(4), z: +this.axoPos.z.toFixed(4) },
      activeRoom: detectRoomAt(this.axoPos),
      cameraMode: this.cameraMode,
      camPos: { x: +this.camera.position.x.toFixed(4), y: +this.camera.position.y.toFixed(4), z: +this.camera.position.z.toFixed(4) },
      camTarget: { x: +this.controls.target.x.toFixed(4), y: +this.controls.target.y.toFixed(4), z: +this.controls.target.z.toFixed(4) },
      isTransitioning: Boolean(this.camTransition),
      walkQueueLen: this.walkQueue.length,
      doorOpen: { ...this.doorOpen },
      renderInfo: {
        calls: this.outlinePass.lastSceneCalls,
        triangles: this.outlinePass.lastSceneTriangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures
      }
    });
    this.initTouchRing();
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("lostpointercapture", this.onPointerCancel);
    canvas.addEventListener("touchstart", this.onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", this.onTouchMove, { passive: false });
    canvas.addEventListener("touchend", this.onTouchEnd, { passive: false });
    canvas.addEventListener("touchcancel", this.onTouchEnd, { passive: false });

    this.animate();
  }

  private applyControlLimits(mode: CameraMode): void {
    this.cameraMode = mode;
    this.controls.enableDamping = false;
    this.controls.dampingFactor = 0;
    this.controls.enableRotate = false;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    // Lock camera angle in both Walk mode (fixed friend-level front view) and Mapa mode (fixed bird's-eye)
    this.controls.enabled = false;
  }

  private buildNavigationOverlays(): void {
    // 1. Pulsing 3D Location Pin floating above axolotl in Mapa mode (skipOutlinePass = true!)
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, depthTest: false });
    const pinGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, depthTest: false });
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), pinMat);
    pinHead.position.y = 0.52;
    pinHead.renderOrder = 20;
    pinHead.userData.skipOutlinePass = true;
    const pinTip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 16), pinMat);
    pinTip.rotation.x = Math.PI;
    pinTip.position.y = 0.14;
    pinTip.renderOrder = 20;
    pinTip.userData.skipOutlinePass = true;
    const pinCenter = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
    pinCenter.position.set(0, 0.52, 0.26);
    pinCenter.renderOrder = 21;
    pinCenter.userData.skipOutlinePass = true;
    const pinHalo = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 32), pinGlowMat);
    pinHalo.rotation.x = -Math.PI / 2;
    pinHalo.position.y = -1.65;
    pinHalo.renderOrder = 19;
    pinHalo.userData.skipOutlinePass = true;
    this.mapPinGroup.add(pinHead, pinTip, pinCenter, pinHalo);
    this.mapPinGroup.visible = false;
    this.scene.add(this.mapPinGroup);

    // 2. Pulsing Floor Target Ring (visible when walking to a tapped spot or room!)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
    const innerRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.44, 32), ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.userData.skipOutlinePass = true;
    const innerRing = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.005;
    innerRing.userData.skipOutlinePass = true;
    this.targetRingGroup.add(outerRing, innerRing);
    this.targetRingGroup.visible = false;
    this.scene.add(this.targetRingGroup);

    // 3. Soft Glowing Dotted Route Trail for Mapa mode
    const dotGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95, depthTest: false });
    for (let i = 0; i < 36; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      dot.renderOrder = 18;
      dot.userData.skipOutlinePass = true;
      this.pathDotMeshes.push(dot);
      this.pathDotsGroup.add(dot);
    }
    this.scene.add(this.pathDotsGroup);
  }

  setJoystickVector(nx: number, nz: number): void {
    this.joyVec.set(nx, nz);
    if (Math.hypot(nx, nz) > 0.08) {
      this.walkQueue = [];
      this.onWalkComplete = null;
    }
  }

  getProjectedMapRoomPositions(): { id: RoomId; x: number; y: number; visible: boolean }[] {
    const rooms: RoomId[] = ["bathroom", "dining", "bedroom", "playroom", "wardrobe", "pool", "kumbal", "garden"];
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.updateMatrixWorld();
    return rooms.map((id) => {
      const p = ROOM_META[id].center.clone();
      p.y = 1.95;
      p.project(this.camera);
      const rawX = (p.x * 0.5 + 0.5) * w;
      const rawY = (-p.y * 0.5 + 0.5) * h;
      const visible = p.z >= -1 && p.z < 1;
      return {
        id,
        x: Math.max(54, Math.min(w - 54, rawX)),
        y: Math.max(76, Math.min(h - 102, rawY)),
        visible
      };
    });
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

  recenterCamera(_room: RoomId, mode: CameraMode): void {
    if (mode === "overview") {
      this.startCameraTransition("overview", false);
      return;
    }
    this.savedWalkOffset.copy(DEFAULT_WALK_OFFSET);
    this.startCameraTransition("room", false);
  }

  /**
   * Exact deterministic camera transition between Walk mode and fixed Bird's-Eye Mapa pose:
   * - Opening Mapa: snapshots exact current walk offset, eases over 0.72s to fixed MAP_CAM_POS/TARGET, and stops strictly!
   * - Closing Mapa: eases over 0.72s straight back to exact savedWalkOffset anchored on axolotl's current position, and stops strictly!
   */
  private startCameraTransition(toMode: CameraMode, instant: boolean): void {
    this.camLerpActive = false;
    if (toMode === "overview") {
      // Snapshot exact current walk-camera offset before flying up to Mapa
      if (this.cameraMode === "room" && !this.camTransition) {
        this.savedWalkOffset.copy(DEFAULT_WALK_OFFSET);
      }
      this.applyControlLimits("overview");
      const isPortrait = window.innerWidth < window.innerHeight;
      const mapPos = isPortrait ? new THREE.Vector3(0.0, 26.5, 21.5) : MAP_CAM_POS.clone();
      if (instant) {
        this.camTransition = null;
        this.camera.position.copy(mapPos);
        this.controls.target.copy(MAP_CAM_TARGET);
        this.controls.update();
        return;
      }
      this.camTransition = {
        startTimeMs: performance.now(),
        durationMs: 720,
        fromPos: this.camera.position.clone(),
        fromTarget: this.controls.target.clone(),
        toPos: mapPos,
        toTarget: MAP_CAM_TARGET.clone(),
        toMode: "overview",
        dynamicAxoFollow: false,
        returnOffset: null
      };
    } else {
      const target = new THREE.Vector3(this.axoPos.x, WALK_TARGET_Y, this.axoPos.z);
      const destPos = target.clone().add(this.savedWalkOffset);
      if (instant) {
        this.camTransition = null;
        this.applyControlLimits("room");
        this.camera.position.copy(destPos);
        this.controls.target.copy(target);
        this.controls.update();
        return;
      }
      this.controls.enabled = false;
      this.cameraMode = "room";
      this.camTransition = {
        startTimeMs: performance.now(),
        durationMs: 720,
        fromPos: this.camera.position.clone(),
        fromTarget: this.controls.target.clone(),
        toPos: destPos,
        toTarget: target,
        toMode: "room",
        dynamicAxoFollow: true,
        returnOffset: this.savedWalkOffset.clone()
      };
    }
  }

  focusRoom(room: RoomId, mode: CameraMode, walkAxolotl = true, instant = false): void {
    if (instant) {
      if (walkAxolotl && this.currentStage > 0) {
        const meta = ROOM_META[room];
        this.axoPos.copy(meta.walkSpot);
        this.axolotl.root.position.copy(meta.walkSpot);
        this.walkQueue = [];
        this.lastDetectedRoom = room;
      }
      this.startCameraTransition(mode, true);
      this.updateCutawayWalls(1.0);
      return;
    }

    // Only transition camera when mode actually changes!
    if (mode !== this.cameraMode || this.camTransition) {
      this.startCameraTransition(mode, false);
    }

    // Walk smoothly through open doorways to the target room (NEVER teleport!)
    if (walkAxolotl && this.currentStage > 0) {
      this.exitSpecialSpot(() => {
        const currentRoom = detectRoomAt(this.axoPos);
        const path = buildRoomPath(currentRoom, room);
        this.walkQueue = path;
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

  isDoorOpen(id: DoorId): boolean {
    return this.doorOpen[id];
  }

  /** Swing a door open or closed; a closed door blocks its doorway and gently nudges the axolotl out of it. */
  setDoorOpen(id: DoorId, open: boolean): void {
    if (this.doorOpen[id] === open) return;
    this.doorOpen[id] = open;
    const spec = DOOR_SPECS[id];
    const obs = this.world.obstacles;
    const existing = this.doorColliders[id];
    if (existing) {
      const i = obs.indexOf(existing);
      if (i >= 0) obs.splice(i, 1);
      delete this.doorColliders[id];
    }
    const rects = this.world.walkRects;
    const removed = this.doorRects[id];
    if (removed) {
      if (!rects.includes(removed)) rects.push(removed);
      delete this.doorRects[id];
    }
    if (open) return;
    // Remove the narrow doorway connector so even a big frame step can never tunnel through a closed door.
    const mid = (spec.min + spec.max) / 2;
    const cx = spec.axis === "x" ? spec.c : mid;
    const cz = spec.axis === "x" ? mid : spec.c;
    const conn = rects.find((r) => cx >= r.minX && cx <= r.maxX && cz >= r.minZ && cz <= r.maxZ && (r.maxX - r.minX) < 2.2 && (r.maxZ - r.minZ) < 2.2);
    if (conn) {
      rects.splice(rects.indexOf(conn), 1);
      this.doorRects[id] = conn;
    }
    const t = 0.11;
    const col: ObstacleCollider = spec.axis === "x"
      ? { kind: "box", minX: spec.c - t, maxX: spec.c + t, minZ: spec.min - 0.2, maxZ: spec.max + 0.2 }
      : { kind: "box", minX: spec.min - 0.2, maxX: spec.max + 0.2, minZ: spec.c - t, maxZ: spec.c + t };
    obs.push(col);
    this.doorColliders[id] = col;
    // Never trap the axolotl inside a closing doorway: step it aside to the nearer room.
    const p = this.axoPos;
    const along = spec.axis === "x" ? p.z : p.x;
    const across = spec.axis === "x" ? p.x : p.z;
    if (along >= spec.min - 0.45 && along <= spec.max + 0.45 && Math.abs(across - spec.c) < 0.6) {
      const target = across >= spec.c ? spec.pos : spec.neg;
      if (spec.axis === "x") p.x = target; else p.z = target;
      this.walkQueue.length = 0;
      const safe = resolveWorldCollision(new THREE.Vector3(p.x, 0.04, p.z), this.world.walkRects, this.world.obstacles);
      p.copy(safe);
      this.axolotl.root.position.copy(p);
    }
  }

  toggleDoor(id: DoorId): boolean {
    this.setDoorOpen(id, !this.doorOpen[id]);
    return this.doorOpen[id];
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
    this.closeFridge();
    this.performSit("south", eatNow);
  }

  /** Walk to a dining chair, hop up and sit facing the table. */
  performSit(which: "north" | "south", then?: () => void): void {
    const c = CHAIR_SEATS[which];
    const sitNow = () => {
      this.inSpecialSpot = true;
      this.axolotl.root.rotation.y = c.yaw;
      this.axolotl.triggerMood("happy", 1.2);
      then?.();
    };
    if (this.inSpecialSpot && this.axoPos.distanceTo(c.seat) < 0.2) {
      sitNow();
      return;
    }
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "dining");
      path[path.length - 1] = c.approach.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.activeHop = { start: this.axoPos.clone(), end: c.seat.clone(), height: 0.45, t: 0, duration: 0.45, onLand: sitNow };
      };
    });
  }

  /** Open the mini fridge: the door swings open and the camera frames the lit shelves straight on. */
  openFridge(): void {
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "dining");
      path[path.length - 1] = FRIDGE_AXO_SPOT.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.axolotl.root.rotation.y = Math.atan2(4.22 - this.axoPos.x, 0.44 - this.axoPos.z);
      };
    });
    setFridgeOpen(true);
    // Keep the swung-open garden door leaf out of the straight-on fridge view
    this.world.doors.door_garden.visible = false;
    if (this.cameraMode === "room") this.inspectView = { pos: FRIDGE_VIEW.pos.clone(), target: FRIDGE_VIEW.target.clone() };
    this.callbacks.onFridgeChange?.(true);
  }

  closeFridge(): void {
    const was = isFridgeOpen() || this.inspectView !== null;
    setFridgeOpen(false);
    this.inspectView = null;
    this.world.doors.door_garden.visible = true;
    if (was) this.callbacks.onFridgeChange?.(false);
  }

  /** Cook at the stove: walk up, burners glow and the pot steams happily. */
  performCook(): void {
    this.closeFridge();
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "dining");
      path[path.length - 1] = STOVE_AXO_SPOT.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.axolotl.root.rotation.y = Math.PI;
        startCooking();
        this.axolotl.triggerMood("happy", 2.2);
        this.effects.spawnBurst(new THREE.Vector3(3.22, 1.2, 0.42), 0xffffff, 10);
      };
    });
  }

  /** Instantly turn the walk camera around the axolotl by 45° (zero inertia). */
  rotateWalkView(dir: 1 | -1): void {
    this.savedWalkOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dir * Math.PI / 4);
  }

  /** Tap an animal friend: it hops, waves and sends hearts. */
  performShopFriend(id: FriendId): void {
    const p = friendReact(id);
    if (p) {
      this.effects.spawnHearts(p, 7);
      this.effects.spawnBurst(p, 0xf9a8d4, 10);
    }
    this.axolotl.triggerMood("happy", 1.6);
  }

  private carriedMesh: THREE.Group | null = null;
  private chestOpen = false;

  /** Open/close the Playroom Gift Chest lid; when open, mini gifts peek out inside. */
  setGiftChestOpen(open: boolean, previews: THREE.Group[] = []): void {
    this.chestOpen = open;
    const chest = this.world.giftChest;
    const peek = chest.userData.peek as THREE.Group;
    peek.clear();
    if (open) {
      previews.slice(0, 5).forEach((m, i) => {
        m.traverse((c) => { c.userData.noContour = true; c.castShadow = false; c.userData.interact = "gift_chest"; });
        const box = new THREE.Box3().setFromObject(m); const sz = box.getSize(new THREE.Vector3());
        const k = 0.24 / Math.max(0.01, sz.x, sz.y, sz.z); m.scale.multiplyScalar(k);
        m.position.set(-0.24 + (i % 3) * 0.24, 0.12 + Math.floor(i / 3) * 0.08, i >= 3 ? 0.08 : -0.04);
        m.rotation.y = (i - 2) * 0.35;
        peek.add(m);
      });
      this.effects.spawnBurst(chest.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xfde047, 14);
      this.effects.spawnBurst(chest.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xf9a8d4, 10);
    }
    this.shadowDirty = true;
  }

  /** Walk next to the Gift Chest, then run a callback. */
  walkToGiftChest(then: () => void): void {
    this.walkToSpot("playroom", CHEST_SPOT, Math.PI, then);
  }

  /** Show (or clear) the toy / goodie the axolotl carries along, floating right beside its paw. */
  setCarried(mesh: THREE.Group | null): void {
    if (this.carriedMesh) this.carriedMesh.removeFromParent();
    this.carriedMesh = mesh;
    if (mesh) {
      mesh.traverse((c) => { c.userData.noContour = true; c.castShadow = false; delete c.userData.interact; });
      this.scene.add(mesh);
      this.effects.spawnBurst(this.axoPos.clone().add(new THREE.Vector3(0.3, 0.6, 0)), 0xfde047, 10);
    }
    this.shadowDirty = true;
  }

  /** Walk to an exact spot inside a room, face a direction, then run a callback. */
  walkToSpot(room: RoomId, spot: THREE.Vector3, yaw: number, then: () => void): void {
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), room);
      path[path.length - 1] = spot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => { this.axolotl.root.rotation.y = yaw; then(); };
    });
  }

  /** Dárkovna: walk to the counter and unwrap today's gift with sparkles & confetti. */
  performGiftUnwrap(kind: ToyKind, onDone: () => void): void {
    this.walkToSpot("gifthouse", GIFT.spot, Math.PI, () => {
      const p = playGiftUnwrap(kind, () => { this.axolotl.triggerMood("twirl", 2.0); this.effects.spawnHearts(this.axoPos, 8); onDone(); });
      this.axolotl.triggerMood("happy", 2.6);
      for (const c of [0xf9a8d4, 0xfde047, 0xa5b4fc, 0x86efac]) this.effects.spawnBurst(p, c, 14);
      this.effects.spawnHearts(p, 6);
    });
  }

  /** Small sparkle when an item is popped into the basket. */
  performShopPick(): void {
    this.effects.spawnBurst(this.axoPos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xfde047, 8);
  }

  /** Walk to the checkout, scan the basket with a beep + sparkles. */
  performCheckout(onScan: (n: number) => void): void {
    const sp = SHOP_SPOTS.counter;
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "shop");
      path[path.length - 1] = sp.spot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.axolotl.root.rotation.y = sp.yaw;
        const n = checkoutBasket();
        this.axolotl.triggerMood("happy", 2.2);
        const scanner = new THREE.Vector3(9.1, 1.0, -2.95).add(SHOP_OFFSET);
        this.effects.spawnBurst(scanner, 0xf472b6, 18);
        this.effects.spawnHearts(this.axoPos, 6);
        onScan(n);
      };
    });
  }

  /** Browse the shop: walk to a display and admire / pick up a free cute item. */
  performShop(kind: keyof typeof SHOP_SPOTS): void {
    const sp = SHOP_SPOTS[kind];
    this.exitSpecialSpot(() => {
      const path = buildRoomPath(detectRoomAt(this.axoPos), "shop");
      path[path.length - 1] = sp.spot.clone();
      this.walkQueue = path;
      this.onWalkComplete = () => {
        this.axolotl.root.rotation.y = sp.yaw;
        this.axolotl.triggerMood(kind === "toys" ? "twirl" : "happy", 2.0);
        this.effects.spawnHearts(this.axoPos, 5);
        this.effects.spawnBurst(this.axoPos.clone().add(new THREE.Vector3(0, 0.8, 0)), kind === "snacks" ? 0xf9a8d4 : 0xfde047, 12);
      };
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
        // 3-ray front frustum fan (center, left, right) so no front/partition wall EVER blocks the lower friend-level camera!
        const blocksCenter =
          segmentsIntersect2D(camX, camZ, tgtX, tgtZ, wall.ax, wall.az, wall.bx, wall.bz) ||
          segmentsIntersect2D(camX, camZ, axoX, axoZ, wall.ax, wall.az, wall.bx, wall.bz);
        const blocksLeft = segmentsIntersect2D(camX - 0.85, camZ, axoX - 1.55, axoZ, wall.ax, wall.az, wall.bx, wall.bz);
        const blocksRight = segmentsIntersect2D(camX + 0.85, camZ, axoX + 1.55, axoZ, wall.ax, wall.az, wall.bx, wall.bz);
        if (blocksCenter || blocksLeft || blocksRight) {
          targetScaleY = 0.10;
        }
      }

      const prevScale = wall.group.scale.y;
      wall.group.scale.y += (targetScaleY - wall.group.scale.y) * Math.min(1, dt * 16);
      if (Math.abs(wall.group.scale.y - prevScale) > 0.004) this.shadowDirty = true;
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

  private onKeyDown = (ev: KeyboardEvent): void => {
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const k = ev.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
      this.keysPressed.add(k);
      this.walkQueue = [];
      this.onWalkComplete = null;
    }
  };

  private onKeyUp = (ev: KeyboardEvent): void => {
    this.keysPressed.delete(ev.key.toLowerCase());
  };

  private onWindowBlur = (): void => {
    this.keysPressed.clear();
    this.joyVec.set(0, 0);
    this.resetCanvasDrag();
  };

  private initTouchRing(): void {
    const host = this.canvas.parentElement ?? document.body;
    const ring = document.createElement("div");
    ring.className = "touch-drag-ring";
    const thumb = document.createElement("div");
    thumb.className = "touch-drag-thumb";
    ring.appendChild(thumb);
    host.appendChild(ring);
    this.touchRingEl = ring;
    this.touchThumbEl = thumb;
  }

  private showTouchRing(originX: number, originY: number, dx: number, dy: number): void {
    if (!this.touchRingEl || !this.touchThumbEl) return;
    const maxR = 52;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    this.touchRingEl.style.transform = `translate3d(${originX}px, ${originY}px, 0)`;
    this.touchThumbEl.style.transform = `translate3d(${dx * scale}px, ${dy * scale}px, 0)`;
    this.touchRingEl.classList.add("visible");
  }

  private hideTouchRing(): void {
    this.touchRingEl?.classList.remove("visible");
  }

  private resetCanvasDrag(): void {
    this.dragPointerId = null;
    this.dragTouchId = null;
    this.dragActive = false;
    this.eggDragTriggered = false;
    this.canvasDragVec.set(0, 0);
    this.hideTouchRing();
  }

  private updateDragFromCoords(clientX: number, clientY: number): void {
    const dx = clientX - this.pointerDownPos.x;
    const dy = clientY - this.pointerDownPos.y;
    const dist = Math.hypot(dx, dy);

    if (this.currentStage === 0) {
      if (dist > 14 && !this.eggDragTriggered) {
        this.eggDragTriggered = true;
        this.callbacks.onEggTap();
      }
      return;
    }

    if (this.cameraMode !== "room" || this.tourActive) return;

    if (dist > 10) {
      this.dragActive = true;
    }
    if (!this.dragActive) return;

    const maxR = 52;
    const mag = Math.min(1, dist / maxR);
    const nx = dist > 0.001 ? (dx / dist) * mag : 0;
    const nz = dist > 0.001 ? (dy / dist) * mag : 0;
    this.canvasDragVec.set(nx, nz);
    this.walkQueue = [];
    this.onWalkComplete = null;
    this.showTouchRing(this.pointerDownPos.x, this.pointerDownPos.y, dx, dy);
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.outlinePass.resize(window.innerWidth, window.innerHeight, this.renderer.getPixelRatio());
  };

  private onPointerDown = (ev: PointerEvent): void => {
    if (this.tourActive) {
      this.callbacks.onTourDismiss?.();
    }
    this.dragPointerId = ev.pointerId;
    this.dragActive = false;
    this.eggDragTriggered = false;
    this.pointerDownPos.set(ev.clientX, ev.clientY);
    try {
      this.canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Synthetic events in tests may not support pointer capture
    }
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if (this.dragPointerId !== ev.pointerId) return;
    this.updateDragFromCoords(ev.clientX, ev.clientY);
  };

  private onPointerCancel = (): void => {
    this.resetCanvasDrag();
  };

  private onTouchStart = (ev: TouchEvent): void => {
    if (ev.touches.length === 0) return;
    ev.preventDefault();
    if (this.tourActive) {
      this.callbacks.onTourDismiss?.();
    }
    if (this.dragPointerId !== null) return;
    const t = ev.changedTouches[0] ?? ev.touches[0];
    this.dragTouchId = t.identifier;
    this.dragActive = false;
    this.eggDragTriggered = false;
    this.pointerDownPos.set(t.clientX, t.clientY);
  };

  private onTouchMove = (ev: TouchEvent): void => {
    ev.preventDefault();
    if (this.dragPointerId !== null || this.dragTouchId === null) return;
    for (let i = 0; i < ev.touches.length; i++) {
      const t = ev.touches[i];
      if (t.identifier === this.dragTouchId) {
        this.updateDragFromCoords(t.clientX, t.clientY);
        return;
      }
    }
  };

  private onTouchEnd = (ev: TouchEvent): void => {
    if (this.dragPointerId !== null) return;
    if (this.dragTouchId === null) return;
    let matched: Touch | null = null;
    for (let i = 0; i < ev.changedTouches.length; i++) {
      if (ev.changedTouches[i].identifier === this.dragTouchId) {
        matched = ev.changedTouches[i];
        break;
      }
    }
    if (!matched) return;
    const wasDrag = this.dragActive || this.eggDragTriggered;
    const dist = Math.hypot(matched.clientX - this.pointerDownPos.x, matched.clientY - this.pointerDownPos.y);
    this.resetCanvasDrag();
    if (this.tourActive || wasDrag || dist > 10) return;
    this.handleCanvasTap(matched.clientX, matched.clientY);
  };

  private onPointerUp = (ev: PointerEvent): void => {
    if (this.dragPointerId !== null && ev.pointerId !== this.dragPointerId) return;
    const wasDrag = this.dragActive || this.eggDragTriggered;
    const dist = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    this.resetCanvasDrag();
    if (this.tourActive || wasDrag || dist > 10) return;
    this.handleCanvasTap(ev.clientX, ev.clientY);
  };

  private handleCanvasTap(clientX: number, clientY: number): void {

    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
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
          const fromRoom = detectRoomAt(this.axoPos);
          const toRoom = detectRoomAt(safePt);
          this.walkQueue = buildRoomPath(fromRoom, toRoom, safePt);
          this.onWalkComplete = null;
          this.effects.spawnFloorRipple(safePt);
        });
      }
    }
  }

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
          this.focusRoom("bathroom", "room", false);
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

    // 1. Finite Deterministic Camera Transition (Mapa ON <-> Walk Mode OFF) — exact stop at t=1.0!
    if (this.camTransition) {
      const tr = this.camTransition;
      const rawT = Math.min(1, Math.max(0, (performance.now() - tr.startTimeMs) / tr.durationMs));
      const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      if (tr.dynamicAxoFollow && tr.returnOffset) {
        tr.toTarget.set(this.axoPos.x, WALK_TARGET_Y, this.axoPos.z);
        tr.toPos.copy(tr.toTarget).add(tr.returnOffset);
      }

      this.camera.position.lerpVectors(tr.fromPos, tr.toPos, ease);
      this.controls.target.lerpVectors(tr.fromTarget, tr.toTarget, ease);

      if (rawT >= 1) {
        // Strict exact snap & clean stop (zero residual velocity, zero drift!)
        this.camera.position.copy(tr.toPos);
        this.controls.target.copy(tr.toTarget);
        const endMode = tr.toMode;
        this.camTransition = null;
        this.applyControlLimits(endMode);
      }
      this.camera.lookAt(this.controls.target);
    } else if (this.camLerpActive && this.tourActive) {
      const alpha = Math.min(1, dt * 2.6);
      this.camera.position.lerp(this.desiredCamPos, alpha);
      this.controls.target.lerp(this.desiredTarget, alpha);
      this.camera.lookAt(this.controls.target);
    } else if (this.cameraMode === "overview") {
      // Strictly hold exact fixed Mapa pose with zero drift
      if (window.innerWidth < window.innerHeight) {
        this.camera.position.set(0.0, 26.5, 21.5);
      } else {
        this.camera.position.copy(MAP_CAM_POS);
      }
      this.controls.target.copy(MAP_CAM_TARGET);
      this.camera.lookAt(MAP_CAM_TARGET);
    } else if (this.inspectView) {
      this.controls.target.copy(this.inspectView.target);
      this.camera.position.copy(this.inspectView.pos);
      this.camera.lookAt(this.controls.target);
    } else {
      // Strictly lock 1:1 to axolotl at friend-level front offset (ZERO inertia, ZERO drift!)
      this.controls.target.set(this.axoPos.x, WALK_TARGET_Y, this.axoPos.z);
      this.camera.position.copy(this.controls.target).add(this.savedWalkOffset);
      this.camera.lookAt(this.controls.target);
    }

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

    updateMirror(this.axoPos, dt);
    updateKitchen(dt, elapsed);
    // Gentle animated water surfaces & floating pool toys!
    this.world.waterMesh.position.y = 0.785 + Math.sin(elapsed * 2.8) * 0.014;
    this.world.poolWaterMesh.position.y = 0.16 + Math.sin(elapsed * 2.4) * 0.016;
    this.world.floatieGroup.position.y = 0.24 + Math.sin(elapsed * 2.2) * 0.025;
    this.world.floatieGroup.rotation.y = elapsed * 0.25;
    this.world.poolDuckGroup.position.y = 0.23 + Math.sin(elapsed * 2.5 + 0.8) * 0.024;
    this.world.poolDuckGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.45;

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

    {
      const lid = this.world.giftChest.userData.lid as THREE.Group;
      const tgt = this.chestOpen ? -1.4 : 0;
      lid.rotation.x += (tgt - lid.rotation.x) * Math.min(1, dt * 5);
      const peek = this.world.giftChest.userData.peek as THREE.Group;
      peek.children.forEach((c, i) => { c.position.y = 0.34 + Math.floor(i / 3) * 0.06 + Math.sin(elapsed * 2.4 + i) * 0.02; });
    }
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
        const shouldOpen = this.doorOpen[id];
        const padlock = this.world.doors[id]?.userData?.padlock as THREE.Group | undefined;
        if (padlock) padlock.visible = false;
        const targetRot = shouldOpen ? -1.52 : 0;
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

    // --- AXOLOTL SMOOTH MOTION ENGINE (Joystick / WASD / Tap-to-Walk / Hop / Slide / Swim) ---
    let isWalking = false;
    const prevAxoX = this.axoPos.x;
    const prevAxoZ = this.axoPos.z;

    // Combine Virtual Joystick + Floating Canvas Touch-Drag + Keyboard WASD / Arrow Keys
    let inputX = this.joyVec.x + this.canvasDragVec.x;
    let inputZ = this.joyVec.y + this.canvasDragVec.y;
    if (this.keysPressed.has("a") || this.keysPressed.has("arrowleft")) inputX -= 1;
    if (this.keysPressed.has("d") || this.keysPressed.has("arrowright")) inputX += 1;
    if (this.keysPressed.has("w") || this.keysPressed.has("arrowup")) inputZ -= 1;
    if (this.keysPressed.has("s") || this.keysPressed.has("arrowdown")) inputZ += 1;
    const inputMag = Math.hypot(inputX, inputZ);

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
      const cx = this.world.poolSwimCenter.x + Math.cos(this.swimAngle) * 0.88;
      const cz = this.world.poolSwimCenter.z + Math.sin(this.swimAngle * 1.2) * 0.82;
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
    } else if (inputMag > 0.08 && this.currentStage > 0 && !this.tourActive) {
      if (this.inspectView || isFridgeOpen()) this.closeFridge();
      if (this.inSpecialSpot) {
        this.exitSpecialSpot(() => {});
      } else {
        isWalking = true;
        const clampedMag = Math.min(1, inputMag);
        const nx = inputX / inputMag;
        const nz = inputZ / inputMag;

        // Camera-relative ground forward & right vectors (zero-GC pre-allocated vectors!)
        const camForward = this._camForward;
        this.camera.getWorldDirection(camForward);
        camForward.y = 0;
        if (camForward.lengthSq() < 0.0001) camForward.set(0, 0, -1);
        camForward.normalize();
        const camRight = this._camRight.crossVectors(camForward, THREE.Object3D.DEFAULT_UP).normalize();

        const moveDir = this._moveDir
          .set(0, 0, 0)
          .addScaledVector(camRight, nx)
          .addScaledVector(camForward, -nz);
        if (moveDir.lengthSq() > 0.0001) moveDir.normalize();
        // Snap to clean straight directions (up/down/left/right) when the push is close to one
        {
          const ang = Math.atan2(moveDir.x, moveDir.z);
          const q = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
          if (Math.abs(ang - q) < 0.42) moveDir.set(Math.sin(q), 0, Math.cos(q));
        }

        const speed = 5.0 * clampedMag;
        const candidate = this._candidate.set(
          this.axoPos.x + moveDir.x * speed * dt,
          0.04,
          this.axoPos.z + moveDir.z * speed * dt
        );
        // Smooth wall sliding: try full step, and if blocked on one axis let the other axis glide!
        let resolved = resolveWorldCollision(candidate, this.world.walkRects, this.world.obstacles);
        if (Math.hypot(resolved.x - this.axoPos.x, resolved.z - this.axoPos.z) < speed * dt * 0.15) {
          const slideX = resolveWorldCollision(new THREE.Vector3(candidate.x, 0.04, this.axoPos.z), this.world.walkRects, this.world.obstacles);
          const slideZ = resolveWorldCollision(new THREE.Vector3(this.axoPos.x, 0.04, candidate.z), this.world.walkRects, this.world.obstacles);
          const dX = Math.hypot(slideX.x - this.axoPos.x, slideX.z - this.axoPos.z);
          const dZ = Math.hypot(slideZ.x - this.axoPos.x, slideZ.z - this.axoPos.z);
          resolved = dX >= dZ ? slideX : slideZ;
        }
        this.axoPos.copy(resolved);
        this.axolotl.root.position.copy(this.axoPos);

        // Face exactly the walking direction (zero turning lag, clean straight facing)
        this.axolotl.root.rotation.y = Math.atan2(moveDir.x, moveDir.z);

        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.25;
          this.callbacks.onStepSound();
        }
      }
    } else if (this.walkQueue.length > 0 && this.currentStage > 0) {
      const target = this.walkQueue[0];
      const diff = new THREE.Vector3().subVectors(target, this.axoPos);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.1) {
        isWalking = true;
        const speed = 5.0;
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

    if (Math.abs(this.axoPos.x - prevAxoX) > 0.0005 || Math.abs(this.axoPos.z - prevAxoZ) > 0.0005) {
      this.shadowDirty = true;
    }
    // Strict 1:1 Follow Camera in Walk Mode (exact sync with axolotl on same frame — zero inertia!)
    if (this.cameraMode === "room" && !this.camTransition && !this.tourActive && this.inspectView) {
      this.controls.target.copy(this.inspectView.target);
      this.camera.position.copy(this.inspectView.pos);
      this.camera.lookAt(this.controls.target);
    } else if (this.cameraMode === "room" && !this.camTransition && !this.tourActive) {
      this.controls.target.set(this.axoPos.x, WALK_TARGET_Y, this.axoPos.z);
      this.camera.position.copy(this.controls.target).add(this.savedWalkOffset);
      this.camera.lookAt(this.controls.target);
    }

    // Detect room crossing automatically and notify UI so contextual buttons & active room pill update!
    if (this.currentStage > 0) {
      const nowRoom = detectRoomAt(this.axoPos);
      if (nowRoom !== this.lastDetectedRoom) {
        this.lastDetectedRoom = nowRoom;
        this.callbacks.onRoomChanged?.(nowRoom);
      }
    }

    // Update 3D Map Pin, Target Ring & Dotted Route Trail
    const showMapOverlay = this.cameraMode === "overview" && !this.tourActive && this.currentStage > 0;
    this.mapPinGroup.visible = showMapOverlay;
    if (showMapOverlay) {
      this.mapPinGroup.position.set(this.axoPos.x, 1.85 + Math.sin(elapsed * 5.2) * 0.16, this.axoPos.z);
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.12;
      this.mapPinGroup.children[3].scale.setScalar(pulse);
    }

    if (this.walkQueue.length > 0 && this.currentStage > 0) {
      const dest = this.walkQueue[this.walkQueue.length - 1];
      this.targetRingGroup.visible = true;
      this.targetRingGroup.position.set(dest.x, 0.065, dest.z);
      const s = 0.92 + Math.sin(elapsed * 6.5) * 0.14;
      this.targetRingGroup.scale.setScalar(s);
    } else {
      this.targetRingGroup.visible = false;
    }

    // Dotted route trail along remaining waypoints in Mapa mode
    let usedDots = 0;
    if (showMapOverlay && this.walkQueue.length > 0) {
      const poly = [this.axoPos, ...this.walkQueue];
      const spacing = 0.58;
      let carry = 0.35;
      for (let seg = 0; seg < poly.length - 1 && usedDots < this.pathDotMeshes.length; seg++) {
        const a = poly[seg];
        const b = poly[seg + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 0.05) continue;
        let d = carry;
        while (d < segLen && usedDots < this.pathDotMeshes.length) {
          const frac = d / segLen;
          const dot = this.pathDotMeshes[usedDots++];
          dot.visible = true;
          dot.position.set(
            THREE.MathUtils.lerp(a.x, b.x, frac),
            0.35 + Math.sin(elapsed * 6 - usedDots * 0.5) * 0.06,
            THREE.MathUtils.lerp(a.z, b.z, frac)
          );
          d += spacing;
        }
        carry = Math.max(0.15, d - segLen);
      }
    }
    for (let i = usedDots; i < this.pathDotMeshes.length; i++) {
      this.pathDotMeshes[i].visible = false;
    }

    this.egg.update(dt, elapsed);
    this.axolotl.update(dt, elapsed, isWalking);
    this.effects.update(dt, elapsed);
    updateTown(dt, elapsed);
    if (this.carriedMesh) {
      const yaw = this.axolotl.root.rotation.y;
      const off = new THREE.Vector3(0.0, 0, -0.18).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      this.carriedMesh.position.set(this.axoPos.x + off.x, this.axoPos.y + 0.78 + Math.sin(elapsed * 3) * 0.03, this.axoPos.z + off.z);
      this.carriedMesh.rotation.y = yaw + Math.sin(elapsed * 1.5) * 0.3;
    }
    const greeted = updateShop(dt, elapsed, this.axoPos);
    if (greeted && this.currentStage > 0) {
      const fp = friendReact(greeted);
      if (fp) this.effects.spawnHearts(fp, 4);
      this.callbacks.onFriendGreet?.(greeted);
    }

    // Update shadow map ONLY when something shadow-casting moved (throttled every 2nd frame while walking)
    this.shadowFrameCounter++;
    if (this.shadowDirty && (this.shadowFrameCounter % 2 === 0 || this.shadowFrameCounter <= 2)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
    this.outlinePass.render(this.renderer, this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
    this.canvas.removeEventListener("lostpointercapture", this.onPointerCancel);
    this.canvas.removeEventListener("touchstart", this.onTouchStart);
    this.canvas.removeEventListener("touchmove", this.onTouchMove);
    this.canvas.removeEventListener("touchend", this.onTouchEnd);
    this.canvas.removeEventListener("touchcancel", this.onTouchEnd);
    this.touchRingEl?.remove();
    this.outlinePass.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
