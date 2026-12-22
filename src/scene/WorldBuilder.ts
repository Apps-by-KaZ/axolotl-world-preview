import * as THREE from "three";
import type { RoomId } from "../state/GameState";
import {
  makeArtCanvasTexture,
  makeCeramicTileTextures,
  makeDoorPlaqueTexture,
  makeFabricTexture,
  makeSkyGradientTexture,
  makeSoftShadowTexture,
  makeWallpaperTexture,
  makeWoodPlankTextures
} from "./ProceduralTextures";

export type DoorId = "door_spa" | "door_wardrobe" | "door_pool" | "door_garden";

export interface RoomMeta {
  id: RoomId;
  center: THREE.Vector3;
  walkSpot: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Inside-room intimate camera position for 360° orbit! */
  cameraOffset: THREE.Vector3;
}

export interface CutawayWall {
  group: THREE.Group;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  overviewScale: number;
}

export interface WalkRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type ObstacleCollider =
  | { kind: "box"; minX: number; maxX: number; minZ: number; maxZ: number }
  | { kind: "circle"; x: number; z: number; r: number };

export const ROOM_META: Record<RoomId, RoomMeta> = {
  bathroom: {
    id: "bathroom",
    center: new THREE.Vector3(-2.35, 0.55, 2.75),
    walkSpot: new THREE.Vector3(-2.25, 0.04, 3.15),
    bounds: { minX: -4.3, maxX: -0.6, minZ: 0.6, maxZ: 4.3 },
    cameraOffset: new THREE.Vector3(-3.9, 3.25, 6.45)
  },
  dining: {
    id: "dining",
    center: new THREE.Vector3(2.5, 0.55, 2.75),
    walkSpot: new THREE.Vector3(2.55, 0.04, 3.25),
    bounds: { minX: 0.6, maxX: 4.3, minZ: 0.6, maxZ: 4.3 },
    cameraOffset: new THREE.Vector3(4.1, 3.25, 6.45)
  },
  bedroom: {
    id: "bedroom",
    center: new THREE.Vector3(-2.45, 0.55, -2.1),
    walkSpot: new THREE.Vector3(-2.45, 0.04, -1.25),
    bounds: { minX: -4.3, maxX: -0.6, minZ: -4.3, maxZ: -0.6 },
    cameraOffset: new THREE.Vector3(-4.0, 3.2, 1.55)
  },
  playroom: {
    id: "playroom",
    center: new THREE.Vector3(2.4, 0.55, -2.2),
    walkSpot: new THREE.Vector3(2.35, 0.04, -2.05),
    bounds: { minX: 0.6, maxX: 4.3, minZ: -4.3, maxZ: -0.6 },
    cameraOffset: new THREE.Vector3(4.15, 3.2, 1.35)
  },
  wardrobe: {
    id: "wardrobe",
    center: new THREE.Vector3(-7.35, 0.55, -2.35),
    walkSpot: new THREE.Vector3(-7.35, 0.04, -2.1),
    bounds: { minX: -9.25, maxX: -5.55, minZ: -4.3, maxZ: -0.6 },
    cameraOffset: new THREE.Vector3(-8.85, 3.2, 1.3)
  },
  pool: {
    id: "pool",
    center: new THREE.Vector3(2.45, 0.5, -7.45),
    walkSpot: new THREE.Vector3(2.45, 0.04, -5.55),
    bounds: { minX: 0.6, maxX: 4.3, minZ: -9.25, maxZ: -5.55 },
    cameraOffset: new THREE.Vector3(4.55, 3.25, -4.35)
  },
  garden: {
    id: "garden",
    center: new THREE.Vector3(7.5, 0.55, 2.45),
    walkSpot: new THREE.Vector3(6.2, 0.04, 2.45),
    bounds: { minX: 5.55, maxX: 9.55, minZ: 0.55, maxZ: 4.3 },
    cameraOffset: new THREE.Vector3(9.1, 3.35, 6.25)
  }
};

export interface WorldRefs {
  root: THREE.Group;
  walkableFloors: THREE.Mesh[];
  cutawayWalls: CutawayWall[];
  walkRects: WalkRect[];
  obstacles: ObstacleCollider[];
  waterMesh: THREE.Mesh;
  poolWaterMesh: THREE.Mesh;
  beachBallMesh: THREE.Mesh;
  floatieGroup: THREE.Group;
  bedSpot: THREE.Vector3;
  bedApproachSpot: THREE.Vector3;
  tubSpot: THREE.Vector3;
  tubApproachSpot: THREE.Vector3;
  diningSpot: THREE.Vector3;
  playSpot: THREE.Vector3;
  wardrobeSpot: THREE.Vector3;
  poolDeckSpot: THREE.Vector3;
  poolSwimCenter: THREE.Vector3;
  sandboxApproachSpot: THREE.Vector3;
  sandboxSpot: THREE.Vector3;
  slideStartSpot: THREE.Vector3;
  slideTopSpot: THREE.Vector3;
  slideEndSpot: THREE.Vector3;
  plushieGroup: THREE.Group;
  radioGroup: THREE.Group;
  radioSpeakers: THREE.Mesh[];
  toyCarGroup: THREE.Group;
  toyCarWheels: THREE.Mesh[];
  bedsideLampLight: THREE.PointLight;
  bedsideLampBulbMat: THREE.MeshStandardMaterial;
  sunGroup: THREE.Group;
  moonGroup: THREE.Group;
  starsGroup: THREE.Group;
  cloudsGroup: THREE.Group;
  daySkyMesh: THREE.Mesh;
  nightSkyMesh: THREE.Mesh;
  ambientMotes: THREE.Group;
  doors: Record<DoorId, THREE.Group>;
}

/** Clamps and resolves collisions against room walk rects & furniture obstacles so the axolotl NEVER clips! */
export function resolveWorldCollision(
  pos: THREE.Vector3,
  walkRects: WalkRect[],
  obstacles: ObstacleCollider[]
): THREE.Vector3 {
  let x = pos.x;
  let z = pos.z;

  // 1. Keep inside union of walkable rectangles (snap to nearest valid rect if outside)
  let insideAny = false;
  for (const r of walkRects) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      insideAny = true;
      break;
    }
  }
  if (!insideAny) {
    let bestDistSq = Infinity;
    let bx = x;
    let bz = z;
    for (const r of walkRects) {
      const cx = Math.max(r.minX, Math.min(r.maxX, x));
      const cz = Math.max(r.minZ, Math.min(r.maxZ, z));
      const dSq = (cx - x) * (cx - x) + (cz - z) * (cz - z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bx = cx;
        bz = cz;
      }
    }
    x = bx;
    z = bz;
  }

  // 2. Push smoothly out of any furniture obstacle (2 iterations for corners)
  for (let iter = 0; iter < 2; iter++) {
    for (const ob of obstacles) {
      if (ob.kind === "circle") {
        const dx = x - ob.x;
        const dz = z - ob.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < ob.r * ob.r) {
          const d = Math.sqrt(dSq) || 0.001;
          x = ob.x + (dx / d) * ob.r;
          z = ob.z + (dz / d) * ob.r;
        }
      } else {
        if (x > ob.minX && x < ob.maxX && z > ob.minZ && z < ob.maxZ) {
          const dl = x - ob.minX;
          const dr = ob.maxX - x;
          const dt = z - ob.minZ;
          const db = ob.maxZ - z;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) x = ob.minX;
          else if (m === dr) x = ob.maxX;
          else if (m === dt) z = ob.minZ;
          else z = ob.maxZ;
        }
      }
    }
  }

  return new THREE.Vector3(x, pos.y, z);
}

function addContactShadow(parent: THREE.Object3D, x: number, z: number, sx: number, sz: number, tex: THREE.Texture): void {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.048, z);
  m.userData.noContour = true;
  parent.add(m);
}

function buildPottedPlant(potColor: number): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshPhysicalMaterial({ color: potColor, roughness: 0.45, clearcoat: 0.25 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.34, 18), potMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 10, 20), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.37;
  g.add(rim);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 })
  );
  soil.position.y = 0.36;
  g.add(soil);

  const leafMat1 = new THREE.MeshPhysicalMaterial({ color: 0x22c55e, roughness: 0.38, clearcoat: 0.25 });
  const leafMat2 = new THREE.MeshPhysicalMaterial({ color: 0x4ade80, roughness: 0.35, clearcoat: 0.25 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const stem = new THREE.Group();
    stem.position.set(0, 0.38, 0);
    stem.rotation.y = a;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.scale.set(0.75, 1.45, 0.28);
    leaf.position.set(0, 0.22 + (i % 2) * 0.08, 0.14);
    leaf.rotation.x = 0.45 + (i % 3) * 0.14;
    leaf.castShadow = true;
    stem.add(leaf);
    g.add(stem);
  }
  return g;
}

function buildFramedArt(kind: "rainbow" | "fish" | "sun" | "heart"): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe9d7c0, roughness: 0.45 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.05), frameMat);
  frame.castShadow = true;
  g.add(frame);
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.46),
    new THREE.MeshStandardMaterial({ map: makeArtCanvasTexture(kind), roughness: 0.6 })
  );
  art.position.z = 0.028;
  g.add(art);
  return g;
}

function buildExpansionDoor(
  id: DoorId,
  doorColor: number,
  emoji: string,
  plaqueBg1: string,
  plaqueBg2: string
): THREE.Group {
  const root = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe9d7c0, roughness: 0.5 });
  const doorMat = new THREE.MeshPhysicalMaterial({ color: doorColor, roughness: 0.42, clearcoat: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 });

  // Threshold step
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.28), frameMat);
  step.position.set(0, 0.03, 0.02);
  step.receiveShadow = true;
  root.add(step);

  // Outer sculpted door frame
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.18), frameMat);
    jamb.position.set(s * 0.52, 0.78, 0);
    jamb.castShadow = true;
    root.add(jamb);
  }
  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.068, 12, 24, Math.PI), frameMat);
  archFrame.position.set(0, 1.48, 0);
  archFrame.castShadow = true;
  root.add(archFrame);

  // Hinge pivot on left jamb so the door can swing open cleanly in preview mode OR jiggle when locked!
  const hingePivot = new THREE.Group();
  hingePivot.position.set(-0.47, 0.06, 0);
  root.add(hingePivot);

  const leaf = new THREE.Group();
  leaf.position.set(0.47, 0, 0);
  hingePivot.add(leaf);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.42, 0.08), doorMat);
  panel.position.y = 0.71;
  panel.castShadow = true;
  panel.userData.interact = id;
  leaf.add(panel);

  const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 22, 1, false, 0, Math.PI), doorMat);
  archTop.rotation.x = Math.PI / 2;
  archTop.rotation.z = Math.PI;
  archTop.position.set(0, 1.42, 0);
  archTop.userData.interact = id;
  leaf.add(archTop);

  // Brass doorknob (both sides)
  for (const side of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), brassMat);
    knob.position.set(0.34, 0.72, side * 0.08);
    knob.userData.interact = id;
    leaf.add(knob);
  }

  // Glossy circular themed plaque on upper door
  const plaqueTex = makeDoorPlaqueTexture(emoji, plaqueBg1, plaqueBg2);
  const plaque = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24),
    new THREE.MeshPhysicalMaterial({ map: plaqueTex, roughness: 0.2, clearcoat: 0.7 })
  );
  plaque.rotation.x = Math.PI / 2;
  plaque.position.set(0, 1.18, 0.055);
  plaque.userData.interact = id;
  leaf.add(plaque);

  // Small golden padlock badge (planning reminder that launch unlock/monetization applies here)
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.045), brassMat);
  lockBody.position.set(0.34, 0.54, 0.068);
  const lockArc = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 8, 14, Math.PI), brassMat);
  lockArc.position.set(0.34, 0.59, 0.068);
  leaf.add(lockBody, lockArc);

  root.userData.doorLeaf = hingePivot;
  return root;
}

export function buildWorld(): WorldRefs {
  const root = new THREE.Group();
  const walkableFloors: THREE.Mesh[] = [];
  const cutawayWalls: CutawayWall[] = [];
  const shadowTex = makeSoftShadowTexture();

  // ========================================================
  // 0. WALKABLE RECTANGLES + STRICT FURNITURE COLLIDERS
  // ========================================================
  const walkRects: WalkRect[] = [
    // Main 4 rooms (inset by 0.58 from outer walls)
    { minX: -4.3, maxX: -0.6, minZ: 0.6, maxZ: 4.3 },     // Bathroom
    { minX: 0.6, maxX: 4.3, minZ: 0.6, maxZ: 4.3 },       // Dining
    { minX: -4.3, maxX: -0.6, minZ: -4.3, maxZ: -0.6 },   // Bedroom
    { minX: 0.6, maxX: 4.3, minZ: -4.3, maxZ: -0.6 },     // Playroom
    // 3 New Expansion Rooms
    { minX: -9.25, maxX: -5.55, minZ: -4.3, maxZ: -0.6 }, // Wardrobe (Šatník)
    { minX: 0.6, maxX: 4.3, minZ: -9.25, maxZ: -5.55 },   // Pool (Bazén)
    { minX: 5.55, maxX: 9.55, minZ: 0.55, maxZ: 4.3 },    // Terrace & Garden (Zahrada)
    // Open doorway corridors between rooms
    { minX: -0.8, maxX: 0.8, minZ: 3.3, maxZ: 4.3 },      // Bath <-> Dining
    { minX: -0.8, maxX: 0.8, minZ: -1.6, maxZ: -0.6 },    // Bed <-> Play
    { minX: -1.7, maxX: -0.6, minZ: -0.8, maxZ: 0.8 },    // Bath <-> Bed
    { minX: 0.6, maxX: 1.7, minZ: -0.8, maxZ: 0.8 },      // Dining <-> Play
    { minX: -5.8, maxX: -4.1, minZ: -3.0, maxZ: -1.9 },   // Bed <-> Wardrobe
    { minX: 1.9, maxX: 3.0, minZ: -5.8, maxZ: -4.1 },     // Play <-> Pool
    { minX: 4.1, maxX: 5.8, minZ: 1.9, maxZ: 3.0 }        // Dining <-> Garden
  ];

  // Generously inflated colliders (object footprint + 0.56 axolotl radius) -> ZERO clipping!
  const obstacles: ObstacleCollider[] = [
    // Center pillar
    { kind: "circle", x: 0, z: 0, r: 0.72 },
    // Bathroom: Bathtub (-3.1, 1.4), Stool (-1.23, 1.25)
    { kind: "box", minX: -4.65, maxX: -1.65, minZ: 0.35, maxZ: 2.38 },
    { kind: "circle", x: -1.23, z: 1.25, r: 0.62 },
    // Dining: Table (2.6, 1.67), Chair (2.6, 0.73), Plant (4.0, 0.8)
    { kind: "box", minX: 1.15, maxX: 4.05, minZ: 0.55, maxZ: 2.75 },
    { kind: "circle", x: 4.0, z: 0.8, r: 0.72 },
    // Bedroom: Bed (-2.4, -3.5), Nightstand (-1.03, -4.1)
    { kind: "box", minX: -3.8, maxX: -1.0, minZ: -4.9, maxZ: -2.0 },
    { kind: "box", minX: -1.7, maxX: -0.35, minZ: -4.85, maxZ: -3.45 },
    // Playroom: Plushie (1.03, -3.5), Radio (3.93, -3.7), Plant (0.73, -1.07)
    { kind: "circle", x: 1.03, z: -3.5, r: 0.82 },
    { kind: "box", minX: 2.95, maxX: 4.85, minZ: -4.55, maxZ: -2.95 },
    { kind: "circle", x: 0.73, z: -1.07, r: 0.72 },
    // Wardrobe: Vanity (-7.4, -4.3), Clothing Rack Left (-9.1, -2.5), Accessory Shelf (-5.8, -4.3), Pouf (-6.0, -1.05)
    { kind: "box", minX: -8.6, maxX: -6.2, minZ: -4.95, maxZ: -3.45 },
    { kind: "box", minX: -9.8, maxX: -8.35, minZ: -3.7, maxZ: -1.1 },
    { kind: "box", minX: -6.4, maxX: -5.1, minZ: -4.95, maxZ: -3.6 },
    { kind: "circle", x: -6.0, z: -1.05, r: 0.78 },
    // Pool: Recessed water basin (axolotl swims inside via dedicated swim mode, walks on deck around it!)
    { kind: "box", minX: 0.75, maxX: 4.15, minZ: -9.15, maxZ: -5.95 },
    { kind: "circle", x: 4.15, z: -5.65, r: 0.65 },
    // Garden: Sandbox (7.45, 3.65), Climbing Frame & Slide (8.75, 1.35)
    { kind: "box", minX: 6.25, maxX: 8.65, minZ: 2.65, maxZ: 4.65 },
    { kind: "box", minX: 7.4, maxX: 9.85, minZ: 0.35, maxZ: 2.3 }
  ];

  // ========================================================
  // 1. ATMOSPHERIC 3D GRADIENT SKY DOME (Day & Night Crossfade)
  // ========================================================
  const daySkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(56, 32, 24),
    new THREE.MeshBasicMaterial({ map: makeSkyGradientTexture(false), side: THREE.BackSide, depthWrite: false })
  );
  root.add(daySkyMesh);

  const nightSkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(55.2, 32, 24),
    new THREE.MeshBasicMaterial({
      map: makeSkyGradientTexture(true),
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
      opacity: 0
    })
  );
  root.add(nightSkyMesh);

  // ========================================================
  // 2. FLOATING DIORAMA ISLAND BASE (Covers Main 4 + 3 Expansion Wings!)
  // ========================================================
  const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0xdca97a, roughness: 0.68 });
  const grassRimMat = new THREE.MeshStandardMaterial({ color: 0x73c99c, roughness: 0.86 });

  const addIslandSlab = (w: number, d: number, cx: number, cz: number) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), woodTrimMat);
    slab.position.set(cx, -0.27, cz);
    slab.receiveShadow = true;
    root.add(slab);

    const grass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.28, d + 0.7), grassRimMat);
    grass.position.set(cx, -0.44, cz);
    grass.receiveShadow = true;
    root.add(grass);
  };

  addIslandSlab(10.5, 10.5, 0, 0);           // Main 4 rooms
  addIslandSlab(5.35, 5.45, -7.45, -2.45);   // Wardrobe wing
  addIslandSlab(5.45, 5.35, 2.45, -7.45);    // Pool wing
  addIslandSlab(5.65, 5.45, 7.6, 2.45);      // Terrace & Garden wing

  // Soft underside diorama clouds
  const underCloudMat = new THREE.MeshStandardMaterial({ color: 0xf4eff7, roughness: 0.92 });
  const puffCoords: [number, number, number, number][] = [
    [-7.5, -1.1, -2.5, 1.5],
    [2.5, -1.1, -7.5, 1.5],
    [7.5, -1.1, 2.5, 1.6],
    [-4.2, -1.05, 4.2, 1.4],
    [0, -1.25, 0, 2.4]
  ];
  for (const [x, y, z, r] of puffCoords) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), underCloudMat);
    p.scale.set(1.5, 0.48, 1.5);
    p.position.set(x, y, z);
    root.add(p);
  }

  // ========================================================
  // 3. PBR TEXTURED FLOORS (All 7 Rooms!)
  // ========================================================
  const bathTiles = makeCeramicTileTextures("#b5d6dc", "#9bc2d0");
  const poolTiles = makeCeramicTileTextures("#99d5e6", "#7cc2d9");
  const diningWood = makeWoodPlankTextures("#d4a86e", "#c6965a", "#8a4a1c");
  const bedWood = makeWoodPlankTextures("#c8b8db", "#baa9d1", "#6a4a9a");
  const playWood = makeWoodPlankTextures("#b5d2bb", "#a5c7ad", "#3f7a58");
  const wardrobeWood = makeWoodPlankTextures("#e2c2cf", "#d4b0bf", "#8f5a72");
  const terraceWood = makeWoodPlankTextures("#cca06b", "#bc8f5a", "#7c4b24");

  const makeFloor = (roomId: RoomId, mat: THREE.Material, cx: number, cz: number, w = 4.9, d = 4.9) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    mesh.userData.walkableRoom = roomId;
    walkableFloors.push(mesh);
    root.add(mesh);
  };

  makeFloor("bathroom", new THREE.MeshPhysicalMaterial({ map: bathTiles.map, bumpMap: bathTiles.bumpMap, bumpScale: 0.024, roughness: 0.28, clearcoat: 0.3 }), -2.45, 2.45);
  makeFloor("dining", new THREE.MeshStandardMaterial({ map: diningWood.map, bumpMap: diningWood.bumpMap, bumpScale: 0.022, roughness: 0.52 }), 2.45, 2.45);
  makeFloor("bedroom", new THREE.MeshStandardMaterial({ map: bedWood.map, bumpMap: bedWood.bumpMap, bumpScale: 0.02, roughness: 0.56 }), -2.45, -2.45);
  makeFloor("playroom", new THREE.MeshStandardMaterial({ map: playWood.map, bumpMap: playWood.bumpMap, bumpScale: 0.02, roughness: 0.54 }), 2.45, -2.45);
  makeFloor("wardrobe", new THREE.MeshStandardMaterial({ map: wardrobeWood.map, bumpMap: wardrobeWood.bumpMap, bumpScale: 0.02, roughness: 0.48 }), -7.4, -2.45);
  makeFloor("pool", new THREE.MeshPhysicalMaterial({ map: poolTiles.map, bumpMap: poolTiles.bumpMap, bumpScale: 0.024, roughness: 0.24, clearcoat: 0.36 }), 2.45, -7.4);
  // Garden: wooden terrace + lush grass lawn
  makeFloor("garden", new THREE.MeshStandardMaterial({ map: terraceWood.map, bumpMap: terraceWood.bumpMap, bumpScale: 0.025, roughness: 0.62 }), 5.75, 2.45, 1.65, 4.9);
  makeFloor("garden", new THREE.MeshStandardMaterial({ color: 0x7fd49a, roughness: 0.88 }), 8.38, 2.45, 3.65, 4.9);

  // ========================================================
  // 4. ARCHITECTURAL WALLS WITH DYNAMIC 360° CUTAWAY REGISTRY
  // ========================================================
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6d4be, roughness: 0.55 });
  const waveWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("waves"), roughness: 0.72 });
  const wainscotWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("wainscot"), roughness: 0.72 });
  const starWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("stars"), roughness: 0.74 });
  const dotWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("dots"), roughness: 0.74 });

  const makeCutawayWall = (
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    mat: THREE.Material,
    overviewScale = 1.0
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0.04, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.14, d + 0.05), creamTrimMat);
    base.position.y = 0.07;
    g.add(base);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.06), creamTrimMat);
    cap.position.y = h + 0.02;
    cap.castShadow = true;
    g.add(cap);

    root.add(g);

    const isHorizontal = w >= d;
    cutawayWalls.push({
      group: g,
      ax: isHorizontal ? x - w / 2 : x,
      az: isHorizontal ? z : z - d / 2,
      bx: isHorizontal ? x + w / 2 : x,
      bz: isHorizontal ? z : z + d / 2,
      overviewScale
    });
    return g;
  };

  // Central cross dividers (leave wide open doorways!)
  makeCutawayWall(0.24, 1.85, 3.1, 0, 1.65, wainscotWallMat, 0.85);
  makeCutawayWall(0.24, 1.95, 3.1, 0, -3.25, dotWallMat, 0.9);
  makeCutawayWall(3.15, 1.9, 0.24, -3.3, 0, waveWallMat, 0.85);
  makeCutawayWall(3.15, 1.85, 0.24, 3.3, 0, dotWallMat, 0.85);

  // Center rounded pillar
  const centerPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 2.15, 20),
    new THREE.MeshPhysicalMaterial({ color: 0xf0c4d9, roughness: 0.38, clearcoat: 0.3 })
  );
  centerPost.position.set(0, 1.08, 0);
  centerPost.castShadow = true;
  root.add(centerPost);

  // Front & side perimeter walls of Main 4 rooms (with cutaway support!)
  makeCutawayWall(9.9, 0.65, 0.18, 0, 4.92, creamTrimMat, 0.45);      // Front curb
  makeCutawayWall(0.18, 1.85, 4.9, -4.92, 2.45, waveWallMat, 0.72);   // Bathroom left wall
  // Bedroom <-> Wardrobe split wall (leaves doorway at z = -2.45)
  makeCutawayWall(0.2, 1.9, 1.85, -4.92, -3.95, starWallMat, 0.85);
  makeCutawayWall(0.2, 1.9, 1.85, -4.92, -0.95, starWallMat, 0.85);
  // Playroom <-> Pool split wall (leaves doorway at x = 2.45)
  makeCutawayWall(1.85, 1.95, 0.2, 0.95, -4.92, dotWallMat, 0.9);
  makeCutawayWall(1.85, 1.95, 0.2, 3.95, -4.92, dotWallMat, 0.9);
  // Dining <-> Garden split wall (leaves doorway at z = 2.45)
  makeCutawayWall(0.2, 1.85, 1.85, 4.92, 0.95, wainscotWallMat, 0.8);
  makeCutawayWall(0.2, 1.85, 1.85, 4.92, 3.95, wainscotWallMat, 0.8);
  // Playroom right wall
  makeCutawayWall(0.18, 1.85, 4.9, 4.92, -2.45, dotWallMat, 0.85);

  // Wardrobe outer walls (back, left, front)
  makeCutawayWall(4.95, 2.05, 0.2, -7.4, -4.92, starWallMat, 1.0);
  makeCutawayWall(0.2, 1.95, 4.95, -9.85, -2.45, starWallMat, 0.85);
  makeCutawayWall(4.95, 0.85, 0.18, -7.4, 0.0, creamTrimMat, 0.45);

  // Pool room outer walls (back, left, right)
  makeCutawayWall(4.95, 2.05, 0.2, 2.45, -9.85, waveWallMat, 1.0);
  makeCutawayWall(0.2, 1.95, 4.95, 0.0, -7.4, waveWallMat, 0.85);
  makeCutawayWall(0.2, 1.95, 4.95, 4.92, -7.4, waveWallMat, 0.85);

  // ========================================================
  // 5. FOUR 3D EXPANSION DOORS (With 🔒 Preview Badge!)
  // ========================================================
  const doorSpa = buildExpansionDoor("door_spa", 0x38bdf8, "🫧", "#e0f2fe", "#7dd3fc");
  doorSpa.position.set(-4.82, 0.04, 2.45);
  doorSpa.rotation.y = Math.PI / 2;
  root.add(doorSpa);

  const doorWardrobe = buildExpansionDoor("door_wardrobe", 0xc084fc, "👗", "#f3e8ff", "#d8b4fe");
  doorWardrobe.position.set(-4.92, 0.04, -2.45);
  doorWardrobe.rotation.y = Math.PI / 2;
  root.add(doorWardrobe);

  const doorPool = buildExpansionDoor("door_pool", 0x38bdf8, "🏊", "#e0f2fe", "#7dd3fc");
  doorPool.position.set(2.45, 0.04, -4.92);
  root.add(doorPool);

  const doorGarden = buildExpansionDoor("door_garden", 0x4ade80, "🌻", "#dcfce7", "#86efac");
  doorGarden.position.set(4.92, 0.04, 2.45);
  doorGarden.rotation.y = -Math.PI / 2;
  root.add(doorGarden);

  const doors: Record<DoorId, THREE.Group> = {
    door_spa: doorSpa,
    door_wardrobe: doorWardrobe,
    door_pool: doorPool,
    door_garden: doorGarden
  };

  // Shared materials
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.82 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.18, metalness: 0.88 });
  const porcelainMat = new THREE.MeshPhysicalMaterial({ color: 0xf0e5db, roughness: 0.22, clearcoat: 0.65, clearcoatRoughness: 0.12 });

  // ========================================================
  // ROOM 1: KOUPELNA (BATHROOM) — (-2.45, 0, 2.45)
  // ========================================================
  const bathGroup = new THREE.Group();
  bathGroup.position.set(-2.45, 0, 2.45);
  root.add(bathGroup);

  const pinkFabric = makeFabricTexture("#f2a1cb", "#e66ba8");
  const bathMatMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.92, 0.045, 32),
    new THREE.MeshPhysicalMaterial({ map: pinkFabric.map, bumpMap: pinkFabric.bumpMap, bumpScale: 0.015, roughness: 0.9, sheen: 0.45 })
  );
  bathMatMesh.scale.set(1.22, 1, 0.86);
  bathMatMesh.position.set(0.15, 0.06, 0.65);
  bathMatMesh.receiveShadow = true;
  bathGroup.add(bathMatMesh);

  // Rounded Porcelain Bathtub
  const tubGroup = new THREE.Group();
  tubGroup.position.set(-0.65, 0, -1.05);
  addContactShadow(bathGroup, -0.65, -1.05, 2.4, 1.55, shadowTex);

  const tubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.66, 0.66, 32), porcelainMat);
  tubBase.scale.set(1.42, 1, 0.84);
  tubBase.position.y = 0.44;
  tubBase.castShadow = true;
  tubBase.receiveShadow = true;
  tubBase.userData.interact = "bathtub";
  tubGroup.add(tubBase);

  const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.085, 14, 36), porcelainMat);
  tubRim.rotation.x = Math.PI / 2;
  tubRim.scale.set(1.42, 0.84, 1);
  tubRim.position.y = 0.77;
  tubRim.castShadow = true;
  tubRim.userData.interact = "bathtub";
  tubGroup.add(tubRim);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.14,
    roughness: 0.16,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.88
  });
  const waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 32), waterMat);
  waterMesh.scale.set(1.38, 1, 0.8);
  waterMesh.position.y = 0.785;
  waterMesh.userData.interact = "bathtub";
  tubGroup.add(waterMesh);

  for (const fx of [-0.72, 0.72]) {
    for (const fz of [-0.38, 0.38]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), brassMat);
      foot.position.set(fx, 0.11, fz);
      tubGroup.add(foot);
    }
  }

  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.32, 14), brassMat);
  pipeVert.position.set(-0.98, 1.24, -0.35);
  const pipeBend = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.038, 10, 18, Math.PI), brassMat);
  pipeBend.position.set(-0.76, 1.88, -0.35);
  const showerHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 18), brassMat);
  showerHead.position.set(-0.54, 1.8, -0.35);
  showerHead.rotation.z = 0.2;
  showerHead.userData.interact = "bathtub";
  tubGroup.add(pipeVert, pipeBend, showerHead);
  bathGroup.add(tubGroup);

  const bathArt = buildFramedArt("fish");
  bathArt.position.set(0.55, 1.18, -2.3);
  bathGroup.add(bathArt);

  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.3, 0.44, 20),
    new THREE.MeshStandardMaterial({ color: 0xf4d88a, roughness: 0.52 })
  );
  stool.position.set(1.22, 0.26, -1.2);
  stool.castShadow = true;
  bathGroup.add(stool);

  const soapBar = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.075, 0.11, 8, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.2, clearcoat: 0.7 })
  );
  soapBar.rotation.z = Math.PI / 2;
  soapBar.rotation.y = 0.4;
  soapBar.position.set(1.12, 0.53, -1.16);
  bathGroup.add(soapBar);

  const duckMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.28, clearcoat: 0.55 });
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), duckMat);
  duckBody.scale.set(1.1, 0.9, 1.2);
  duckBody.position.set(1.3, 0.57, -1.26);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 14), duckMat);
  duckHead.position.set(1.34, 0.69, -1.2);
  const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }));
  duckBeak.rotation.x = Math.PI / 2;
  duckBeak.position.set(1.36, 0.68, -1.12);
  bathGroup.add(duckBody, duckHead, duckBeak);

  // ========================================================
  // ROOM 2: JÍDELNA (DINING) — (2.45, 0, 2.45)
  // ========================================================
  const diningGroup = new THREE.Group();
  diningGroup.position.set(2.45, 0, 2.45);
  root.add(diningGroup);

  const oakMat = new THREE.MeshStandardMaterial({ color: 0xbd7330, roughness: 0.5 });
  const clothTex = makeFabricTexture("#f7e38c", "#edd264");
  const clothMat = new THREE.MeshPhysicalMaterial({ map: clothTex.map, bumpMap: clothTex.bumpMap, bumpScale: 0.015, roughness: 0.82, sheen: 0.35 });

  const tableGroup = new THREE.Group();
  tableGroup.position.set(0.15, 0, -0.78);
  addContactShadow(diningGroup, 0.15, -0.78, 2.2, 1.6, shadowTex);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 32), clothMat);
  tableTop.scale.set(1.1, 1, 0.78);
  tableTop.position.y = 0.88;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableTop.userData.interact = "table";
  tableGroup.add(tableTop);

  const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 1.02, 0.24, 32, 1, true), clothMat);
  drape.scale.set(1.1, 1, 0.78);
  drape.position.y = 0.74;
  tableGroup.add(drape);

  for (const lx of [-0.62, 0.62]) {
    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.82, 12), oakMat);
      leg.position.set(lx, 0.41, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }
  }

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.05, 28), porcelainMat);
  plate.position.set(0, 0.96, 0.14);
  plate.userData.interact = "table";
  tableGroup.add(plate);

  const fork = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.28, 6, 8), silverMat);
  fork.rotation.x = Math.PI / 2;
  fork.position.set(-0.38, 0.96, 0.14);
  const knife = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.3, 6, 8), silverMat);
  knife.rotation.x = Math.PI / 2;
  knife.position.set(0.38, 0.96, 0.14);
  tableGroup.add(fork, knife);

  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 0.2, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.15, clearcoat: 0.8 })
  );
  vase.position.set(0.55, 1.04, -0.28);
  const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 }));
  bloom.position.set(0.55, 1.18, -0.28);
  tableGroup.add(vase, bloom);
  diningGroup.add(tableGroup);

  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.15, 0, -1.72);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 22), oakMat);
  seat.position.y = 0.5;
  seat.castShadow = true;
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.08, 22), new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.85, sheen: 0.4 }));
  cushion.position.y = 0.56;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.58, 20, 1, false, -0.6, 1.2), oakMat);
  back.position.set(0, 0.88, -0.02);
  back.castShadow = true;
  chairGroup.add(seat, cushion, back);
  for (const cx of [-0.24, 0.24]) {
    for (const cz of [-0.22, 0.22]) {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.48, 10), oakMat);
      cl.position.set(cx, 0.24, cz);
      chairGroup.add(cl);
    }
  }
  diningGroup.add(chairGroup);

  const diningPlant = buildPottedPlant(0xfb7185);
  diningPlant.position.set(1.55, 0.04, -1.65);
  diningGroup.add(diningPlant);

  const diningArt = buildFramedArt("sun");
  diningArt.position.set(-1.1, 1.05, -2.3);
  diningGroup.add(diningArt);

  // ========================================================
  // ROOM 3: LOŽNICE (BEDROOM) — (-2.45, 0, -2.45)
  // ========================================================
  const bedRoomGroup = new THREE.Group();
  bedRoomGroup.position.set(-2.45, 0, -2.45);
  root.add(bedRoomGroup);

  // Bedroom back wall with recessed 4-pane window (registered as cutaway wall!)
  const bedBackWall = new THREE.Group();
  bedBackWall.position.set(-2.45, 0.04, -4.85);
  const wLeft = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.55, 0.24), starWallMat);
  wLeft.position.set(-1.65, 1.275, 0);
  wLeft.castShadow = true;
  wLeft.receiveShadow = true;
  const wRight = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.55, 0.24), starWallMat);
  wRight.position.set(1.65, 1.275, 0);
  wRight.castShadow = true;
  wRight.receiveShadow = true;
  const wBot = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.0, 0.24), starWallMat);
  wBot.position.set(0, 0.5, 0);
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.35, 0.24), starWallMat);
  wTop.position.set(0, 2.38, 0);
  const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.09, 0.38), creamTrimMat);
  winSill.position.set(0, 1.02, 0.02);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.28, 0.08), creamTrimMat);
  mullionV.position.set(0, 1.66, 0);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.08), creamTrimMat);
  mullionH.position.set(0, 1.66, 0);
  bedBackWall.add(wLeft, wRight, wBot, wTop, winSill, mullionV, mullionH);

  const curtainTex = makeFabricTexture("#8b5cf6", "#7c3aed");
  const curtainMat = new THREE.MeshPhysicalMaterial({ map: curtainTex.map, bumpMap: curtainTex.bumpMap, bumpScale: 0.02, roughness: 0.85, sheen: 0.45 });
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 1.45, 12), curtainMat);
      fold.position.set(side * (0.74 + f * 0.11), 1.66, 0.17 + (f % 2) * 0.03);
      fold.castShadow = true;
      bedBackWall.add(fold);
    }
  }
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 12), brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 2.38, 0.18);
  bedBackWall.add(curtainRod);
  root.add(bedBackWall);
  cutawayWalls.push({ group: bedBackWall, ax: -4.9, az: -4.85, bx: 0, bz: -4.85, overviewScale: 1.0 });

  // Cozy 3D Rounded Bed
  const bedGroup = new THREE.Group();
  bedGroup.position.set(0.05, 0, -1.05);
  addContactShadow(bedRoomGroup, 0.05, -1.05, 2.1, 2.3, shadowTex);

  const bedWoodMat = new THREE.MeshPhysicalMaterial({ color: 0xb080eb, roughness: 0.44, clearcoat: 0.22 });
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 2.02), bedWoodMat);
  bedFrame.position.y = 0.24;
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bedFrame.userData.interact = "bed";
  bedGroup.add(bedFrame);

  const hbRect = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 0.14), bedWoodMat);
  hbRect.position.set(0, 0.46, -0.96);
  const hbArch = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 24, 1, false, 0, Math.PI), bedWoodMat);
  hbArch.rotation.x = Math.PI / 2;
  hbArch.rotation.z = Math.PI;
  hbArch.scale.set(1, 1, 0.36);
  hbArch.position.set(0, 0.74, -0.96);
  bedGroup.add(hbRect, hbArch);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.24, 1.84), new THREE.MeshPhysicalMaterial({ color: 0xeee2d8, roughness: 0.85, sheen: 0.3 }));
  mattress.position.y = 0.45;
  mattress.userData.interact = "bed";
  bedGroup.add(mattress);

  const duvetTex = makeFabricTexture("#eb75b0", "#db5a9b");
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.18, 1.24),
    new THREE.MeshPhysicalMaterial({ map: duvetTex.map, bumpMap: duvetTex.bumpMap, bumpScale: 0.02, roughness: 0.88, sheen: 0.45 })
  );
  blanket.position.set(0, 0.56, 0.28);
  blanket.castShadow = true;
  blanket.userData.interact = "bed";
  bedGroup.add(blanket);

  const cuff = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 1.56, 8, 14), new THREE.MeshPhysicalMaterial({ color: 0xf7eae5, roughness: 0.85 }));
  cuff.rotation.z = Math.PI / 2;
  cuff.position.set(0, 0.62, -0.32);
  bedGroup.add(cuff);

  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0xf7e38c, roughness: 0.85, sheen: 0.45 }));
  pillow.scale.set(1.85, 0.42, 0.85);
  pillow.position.set(0, 0.63, -0.62);
  pillow.castShadow = true;
  pillow.userData.interact = "bed";
  bedGroup.add(pillow);
  bedRoomGroup.add(bedGroup);

  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.54), new THREE.MeshStandardMaterial({ color: 0xd8cff5, roughness: 0.52 }));
  nightstand.position.set(1.42, 0.32, -1.65);
  nightstand.castShadow = true;
  bedRoomGroup.add(nightstand);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.25, 12), brassMat);
  lampStem.position.set(1.42, 0.72, -1.65);
  bedRoomGroup.add(lampStem);

  const bedsideLampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.3, roughness: 0.22 });
  const lampShade = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 18), bedsideLampBulbMat);
  lampShade.position.set(1.42, 0.94, -1.65);
  bedRoomGroup.add(lampShade);

  const bedsideLampLight = new THREE.PointLight(0xffb44d, 0.35, 7.5);
  bedsideLampLight.position.set(-2.45 + 1.42, 1.18, -2.45 - 1.65);
  root.add(bedsideLampLight);

  // ========================================================
  // ROOM 4: HERNA (PLAYROOM) — (2.45, 0, -2.45)
  // ========================================================
  const playGroup = new THREE.Group();
  playGroup.position.set(2.45, 0, -2.45);
  root.add(playGroup);

  const rugPalettes = [
    ["#f7e38c", "#ebd068"],
    ["#f4c2dc", "#e89ec6"],
    ["#b5dff2", "#8ecae6"]
  ];
  rugPalettes.forEach(([c1, c2], i) => {
    const tex = makeFabricTexture(c1, c2);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.56 - i * 0.42, 1.56 - i * 0.42, 0.036 + i * 0.004, 36),
      new THREE.MeshPhysicalMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.018, roughness: 0.92, sheen: 0.4 })
    );
    ring.position.set(0, 0.052, 0.15);
    ring.receiveShadow = true;
    playGroup.add(ring);
  });

  // Fuzzy Plush Teddy Bear
  const plushieGroup = new THREE.Group();
  plushieGroup.position.set(-1.42, 0.04, -1.05);
  plushieGroup.rotation.y = 0.58;
  addContactShadow(playGroup, -1.42, -1.05, 0.85, 0.85, shadowTex);

  const bearTex = makeFabricTexture("#d99b66", "#c2804a");
  const bearMat = new THREE.MeshPhysicalMaterial({ map: bearTex.map, bumpMap: bearTex.bumpMap, bumpScale: 0.025, roughness: 0.92, sheen: 0.6 });
  const bearLightMat = new THREE.MeshPhysicalMaterial({ color: 0xf7dfc0, roughness: 0.88, sheen: 0.45 });
  const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x24140e, roughness: 0.12, clearcoat: 0.9 });

  const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 18), bearMat);
  bBody.position.y = 0.3;
  bBody.castShadow = true;
  bBody.userData.interact = "plushie";
  const bBelly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), bearLightMat);
  bBelly.position.set(0, 0.28, 0.15);
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 18), bearMat);
  bHead.position.y = 0.68;
  bHead.castShadow = true;
  bHead.userData.interact = "plushie";
  const bSnout = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), bearLightMat);
  bSnout.position.set(0, 0.64, 0.21);
  const bNose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), darkMat);
  bNose.position.set(0, 0.67, 0.285);
  const bTie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.05), new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 }));
  bTie.position.set(0, 0.46, 0.22);
  plushieGroup.add(bBody, bBelly, bHead, bSnout, bNose, bTie);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), bearMat);
    ear.position.set(s * 0.2, 0.88, 0);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), darkMat);
    eye.position.set(s * 0.085, 0.72, 0.21);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.14, 8, 10), bearMat);
    arm.position.set(s * 0.28, 0.36, 0.08);
    arm.rotation.z = s * 0.6;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 8, 10), bearMat);
    leg.position.set(s * 0.15, 0.1, 0.2);
    leg.rotation.x = Math.PI / 2;
    plushieGroup.add(ear, eye, arm, leg);
  }
  playGroup.add(plushieGroup);

  // Retro Radio
  const radioGroup = new THREE.Group();
  radioGroup.position.set(1.48, 0.04, -1.25);
  radioGroup.rotation.y = -0.5;
  addContactShadow(playGroup, 1.48, -1.25, 1.3, 0.7, shadowTex);

  const radioBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.62, 0.42),
    new THREE.MeshPhysicalMaterial({ color: 0xf4728c, roughness: 0.26, clearcoat: 0.65 })
  );
  radioBody.position.y = 0.35;
  radioBody.castShadow = true;
  radioBody.userData.interact = "radio";
  radioGroup.add(radioBody);

  const radioSpeakers: THREE.Mesh[] = [];
  const speakerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
  for (const s of [-0.31, 0.31]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 22), speakerMat);
    sp.rotation.x = Math.PI / 2;
    sp.position.set(s, 0.4, 0.21);
    sp.userData.interact = "radio";
    radioSpeakers.push(sp);
    const spRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 10, 22), brassMat);
    spRing.position.set(s, 0.4, 0.23);
    radioGroup.add(sp, spRing);
  }
  const dial = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.5 }));
  dial.position.set(0, 0.18, 0.21);
  radioGroup.add(dial);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.72, 10), silverMat);
  antenna.position.set(-0.4, 0.98, 0);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), brassMat);
  antTip.position.set(-0.4, 1.35, 0);
  radioGroup.add(antenna, antTip);
  playGroup.add(radioGroup);

  // Toy Car
  const toyCarGroup = new THREE.Group();
  toyCarGroup.position.set(1.15, 0.04, 0.72);
  const carChassis = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.44, 10, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, clearcoat: 0.85 })
  );
  carChassis.rotation.z = Math.PI / 2;
  carChassis.scale.set(0.85, 1, 1.15);
  carChassis.position.y = 0.2;
  carChassis.castShadow = true;
  carChassis.userData.interact = "car";
  const carCabin = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0xf7e38c, roughness: 0.18, clearcoat: 0.8 }));
  carCabin.scale.set(1.05, 0.85, 0.92);
  carCabin.position.set(-0.04, 0.36, 0);
  carCabin.castShadow = true;
  carCabin.userData.interact = "car";
  toyCarGroup.add(carChassis, carCabin);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const toyCarWheels: THREE.Mesh[] = [];
  for (const wx of [-0.21, 0.21]) {
    for (const wz of [-0.21, 0.21]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.075, 16), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.105, wz);
      wheel.userData.interact = "car";
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.085, 12), brassMat);
      wheel.add(hub);
      toyCarWheels.push(wheel);
      toyCarGroup.add(wheel);
    }
  }
  playGroup.add(toyCarGroup);

  const playPlant = buildPottedPlant(0xc084fc);
  playPlant.position.set(-1.72, 0.04, 1.38);
  playGroup.add(playPlant);

  // ========================================================
  // ROOM 5 (NEW): ŠATNÍK (WALK-IN WARDROBE BOUTIQUE) — (-7.4, 0, -2.45)
  // ========================================================
  const wardGroup = new THREE.Group();
  wardGroup.position.set(-7.4, 0, -2.45);
  root.add(wardGroup);

  // Plush blush oval boutique rug
  const wardRugTex = makeFabricTexture("#f7c8dc", "#e89ec0");
  const wardRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.42, 0.04, 32),
    new THREE.MeshPhysicalMaterial({ map: wardRugTex.map, bumpMap: wardRugTex.bumpMap, bumpScale: 0.015, roughness: 0.9, sheen: 0.5 })
  );
  wardRug.scale.set(1.15, 1, 0.85);
  wardRug.position.set(0, 0.055, 0.25);
  wardRug.receiveShadow = true;
  wardGroup.add(wardRug);

  // Glowing Hollywood Vanity Mirror & Table along back wall (local z = -1.9)
  const vanityGroup = new THREE.Group();
  vanityGroup.position.set(0, 0, -1.9);
  addContactShadow(wardGroup, 0, -1.9, 1.9, 0.9, shadowTex);
  const vanityMat = new THREE.MeshPhysicalMaterial({ color: 0xf4dce8, roughness: 0.35, clearcoat: 0.35 });
  const vTable = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 0.55), vanityMat);
  vTable.position.y = 0.32;
  vTable.castShadow = true;
  vTable.userData.interact = "wardrobe_mirror";
  vanityGroup.add(vTable);
  const mFrame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.12, 0.08), brassMat);
  mFrame.position.set(0, 1.18, -0.18);
  mFrame.castShadow = true;
  mFrame.userData.interact = "wardrobe_mirror";
  vanityGroup.add(mFrame);
  const mGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.14, 0.98),
    new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.05, metalness: 0.85, clearcoat: 1.0 })
  );
  mGlass.position.set(0, 1.18, -0.13);
  mGlass.userData.interact = "wardrobe_mirror";
  vanityGroup.add(mGlass);
  // Warm glowing vanity bulbs around mirror!
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfde047, emissiveIntensity: 0.95 });
  for (let i = 0; i < 5; i++) {
    const bx = -0.5 + i * 0.25;
    const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), bulbMat);
    bTop.position.set(bx, 1.7, -0.12);
    vanityGroup.add(bTop);
  }
  for (const sx of [-0.58, 0.58]) {
    for (let j = 0; j < 3; j++) {
      const bSide = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), bulbMat);
      bSide.position.set(sx, 0.86 + j * 0.3, -0.12);
      vanityGroup.add(bSide);
    }
  }
  wardGroup.add(vanityGroup);

  // Wooden Clothing Rack with Miniature Colorful Hanging Dresses! (left side, local x = -1.7)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-1.7, 0, -0.05);
  rackGroup.rotation.y = Math.PI / 2;
  addContactShadow(wardGroup, -1.7, -0.05, 0.85, 2.2, shadowTex);

  const rackWoodMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.5 });
  for (const sx of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.48, 12), rackWoodMat);
    post.position.set(sx, 0.76, 0);
    post.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.52), rackWoodMat);
    foot.position.set(sx, 0.06, 0);
    rackGroup.add(post, foot);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.98, 12), brassMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 1.44, 0);
  rackGroup.add(rail);

  // 4 adorable miniature hanging dresses/costumes on the rack!
  const miniDressColors = [0xfbf4ee, 0xfb7185, 0xf97316, 0x6d28d9]; // Wedding, Sundress, Pumpkin, Wizard!
  miniDressColors.forEach((col, i) => {
    const dx = -0.66 + i * 0.44;
    const dress = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.58, 14),
      new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.45, sheen: 0.5 })
    );
    dress.position.set(dx, 1.06, 0);
    dress.castShadow = true;
    dress.userData.interact = "wardrobe_rack";
    const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), brassMat);
    hanger.position.set(dx, 1.42, 0);
    rackGroup.add(dress, hanger);
  });
  wardGroup.add(rackGroup);

  // Accessory Display Shelf (back-right, local x = 1.6, z = -1.9)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.42), vanityMat);
  shelf.position.set(1.6, 0.66, -1.9);
  shelf.castShadow = true;
  shelf.userData.interact = "wardrobe_rack";
  wardGroup.add(shelf);
  const miniCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.1, 14), brassMat);
  miniCrown.position.set(1.6, 1.35, -1.9);
  wardGroup.add(miniCrown);

  // Plush Velvet Dressing Pouf (front-right, local x = 1.4, z = 1.4)
  const pouf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.44, 0.36, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xc084fc, roughness: 0.78, sheen: 0.6 })
  );
  pouf.position.set(1.4, 0.22, 1.4);
  pouf.castShadow = true;
  pouf.userData.interact = "wardrobe_mirror";
  wardGroup.add(pouf);

  // ========================================================
  // ROOM 6 (NEW): PLAVECKÝ BAZÉN (SWIMMING POOL) — (2.45, 0, -7.4)
  // ========================================================
  const poolGroup = new THREE.Group();
  poolGroup.position.set(2.45, 0, -7.4);
  root.add(poolGroup);

  // Raised tiled pool coping rim around the basin
  const copingMat = new THREE.MeshPhysicalMaterial({ color: 0xe8eff5, roughness: 0.28, clearcoat: 0.4 });
  const rimN = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.22, 0.24), copingMat);
  rimN.position.set(0, 0.15, -1.65);
  const rimS = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.22, 0.24), copingMat);
  rimS.position.set(0, 0.15, 1.35);
  const rimW = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 3.24), copingMat);
  rimW.position.set(-1.55, 0.15, -0.15);
  const rimE = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 3.24), copingMat);
  rimE.position.set(1.55, 0.15, -0.15);
  for (const r of [rimN, rimS, rimW, rimE]) {
    r.castShadow = true;
    r.receiveShadow = true;
    r.userData.interact = "pool_water";
    poolGroup.add(r);
  }

  // Deep turquoise underwater pool bed
  const poolBed = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
  );
  poolBed.rotation.x = -Math.PI / 2;
  poolBed.position.set(0, 0.06, -0.15);
  poolGroup.add(poolBed);

  // Shimmering animated translucent aqua pool water!
  const poolWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.18,
    roughness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82
  });
  const poolWaterMesh = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.14, 2.82), poolWaterMat);
  poolWaterMesh.position.set(0, 0.18, -0.15);
  poolWaterMesh.userData.interact = "pool_water";
  poolGroup.add(poolWaterMesh);

  // Chrome Swimming Pool Ladder on front edge
  for (const lx of [-0.32, 0.32]) {
    const railVert = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 12), silverMat);
    railVert.position.set(lx, 0.44, 1.32);
    railVert.castShadow = true;
    const railArc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 10, 18, Math.PI), silverMat);
    railArc.rotation.y = Math.PI / 2;
    railArc.position.set(lx, 0.78, 1.48);
    poolGroup.add(railVert, railArc);
  }
  const ladderStep = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.12), silverMat);
  ladderStep.position.set(0, 0.38, 1.24);
  poolGroup.add(ladderStep);

  // Inflatable Pink & Yellow Donut Floatie bobbing on the pool!
  const floatieGroup = new THREE.Group();
  floatieGroup.position.set(-0.78, 0.27, -0.55);
  const floatieBase = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.13, 16, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.18, clearcoat: 0.85 })
  );
  floatieBase.rotation.x = Math.PI / 2;
  floatieBase.castShadow = true;
  floatieBase.userData.interact = "pool_water";
  const floatieIcing = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.135, 14, 28, Math.PI * 1.4),
    new THREE.MeshPhysicalMaterial({ color: 0xfde047, roughness: 0.2, clearcoat: 0.8 })
  );
  floatieIcing.rotation.x = Math.PI / 2;
  floatieIcing.position.y = 0.015;
  floatieGroup.add(floatieBase, floatieIcing);
  poolGroup.add(floatieGroup);

  // Colorful Pastel Beach Ball floating on pool!
  const beachBallMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 20, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xfb923c, roughness: 0.16, clearcoat: 0.9 })
  );
  beachBallMesh.position.set(0.85, 0.32, -0.82);
  beachBallMesh.castShadow = true;
  beachBallMesh.userData.interact = "pool_water";
  const ballStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.238, 0.035, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.2 })
  );
  beachBallMesh.add(ballStripe);
  poolGroup.add(beachBallMesh);

  // Tropical Potted Palm in Pool corner
  const poolPalm = buildPottedPlant(0x38bdf8);
  poolPalm.position.set(1.75, 0.04, 1.75);
  poolGroup.add(poolPalm);

  // ========================================================
  // ROOM 7 (NEW): TERASA A ZAHRADA (TERRACE & GARDEN) — (7.55, 0, 2.45)
  // ========================================================
  const gardenGroup = new THREE.Group();
  gardenGroup.position.set(7.55, 0, 2.45);
  root.add(gardenGroup);

  // Cream Wooden Picket Fence around outer garden edges (low & cozy so 360° stays open!)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf0e4d2, roughness: 0.58 });
  const buildFenceRun = (count: number, startX: number, startZ: number, stepX: number, stepZ: number, horizontal: boolean) => {
    const fg = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.06), fenceMat);
      picket.position.set(startX + i * stepX, 0.32, startZ + i * stepZ);
      if (!horizontal) picket.rotation.y = Math.PI / 2;
      picket.castShadow = true;
      fg.add(picket);
    }
    const len = Math.max(Math.abs((count - 1) * stepX), Math.abs((count - 1) * stepZ)) + 0.16;
    const railBar = new THREE.Mesh(
      new THREE.BoxGeometry(horizontal ? len : 0.06, 0.07, horizontal ? 0.06 : len),
      fenceMat
    );
    railBar.position.set(startX + ((count - 1) * stepX) / 2, 0.4, startZ + ((count - 1) * stepZ) / 2);
    fg.add(railBar);
    gardenGroup.add(fg);
  };
  buildFenceRun(13, -1.8, -2.4, 0.36, 0, true);   // Back fence
  buildFenceRun(13, 2.55, -2.2, 0, 0.37, false);  // Right fence
  buildFenceRun(13, -1.8, 2.4, 0.36, 0, true);    // Front fence

  // PÍSKOVIŠTĚ (Sandbox) — local (-0.1, 0, 1.2) -> world (7.45, 0, 3.65)
  const sandboxGroup = new THREE.Group();
  sandboxGroup.position.set(-0.1, 0, 1.2);
  addContactShadow(gardenGroup, -0.1, 1.2, 2.15, 1.65, shadowTex);

  const timberMat = new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.65 });
  const sandBedMat = new THREE.MeshStandardMaterial({ color: 0xf4d18c, roughness: 0.92 });
  const sbN = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.14), timberMat);
  sbN.position.set(0, 0.16, -0.68);
  const sbS = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.14), timberMat);
  sbS.position.set(0, 0.16, 0.68);
  const sbW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 1.48), timberMat);
  sbW.position.set(-0.88, 0.16, 0);
  const sbE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 1.48), timberMat);
  sbE.position.set(0.88, 0.16, 0);
  const sandBed = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 1.26), sandBedMat);
  sandBed.position.set(0, 0.12, 0);
  sandBed.receiveShadow = true;
  sandBed.userData.interact = "sandbox";
  for (const m of [sbN, sbS, sbW, sbE]) {
    m.castShadow = true;
    m.userData.interact = "sandbox";
    sandboxGroup.add(m);
  }
  sandboxGroup.add(sandBed);

  // Cute pink toy bucket, yellow shovel & mini sandcastle!
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.11, 0.22, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.3, clearcoat: 0.4 })
  );
  bucket.position.set(-0.48, 0.3, -0.2);
  bucket.castShadow = true;
  bucket.userData.interact = "sandbox";
  const shovel = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.26, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
  );
  shovel.position.set(-0.28, 0.28, -0.15);
  shovel.rotation.z = 0.45;
  const castle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.22, 14), sandBedMat);
  castle.position.set(0.45, 0.28, 0.18);
  const castleTop = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.18, 14), sandBedMat);
  castleTop.position.set(0.45, 0.47, 0.18);
  sandboxGroup.add(bucket, shovel, castle, castleTop);
  gardenGroup.add(sandboxGroup);

  // PROLÉZAČKA SE SKLUZAVKOU (Climbing Frame & Slide) — local (1.2, 0, -1.1) -> world (8.75, 0, 1.35)
  const slideGroup = new THREE.Group();
  slideGroup.position.set(1.2, 0, -1.1);
  addContactShadow(gardenGroup, 1.2, -1.1, 2.3, 1.7, shadowTex);

  const frameWoodMat = new THREE.MeshStandardMaterial({ color: 0xd99b56, roughness: 0.58 });
  const slidePinkMat = new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.22, clearcoat: 0.7 });
  const roofMintMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.5 });

  // 4 tower posts + elevated wooden platform
  for (const px of [-0.45, 0.45]) {
    for (const pz of [-0.45, 0.45]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.55, 12), frameWoodMat);
      post.position.set(px, 0.8, pz);
      post.castShadow = true;
      post.userData.interact = "slide";
      slideGroup.add(post);
    }
  }
  const platform = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.1, 1.02), frameWoodMat);
  platform.position.set(0, 0.98, 0);
  platform.castShadow = true;
  platform.receiveShadow = true;
  platform.userData.interact = "slide";
  slideGroup.add(platform);

  // Cute pitched playhouse roof + little yellow flag!
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.55, 4), roofMintMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 1.82, 0);
  roof.castShadow = true;
  slideGroup.add(roof);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 8), brassMat);
  flagPole.position.set(0, 2.2, 0);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.02), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  flag.position.set(0.12, 2.3, 0);
  slideGroup.add(flagPole, flag);

  // Climbing ladder rungs on back/right side
  for (let i = 0; i < 4; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }));
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.24 + i * 0.22, -0.5);
    slideGroup.add(rung);
  }

  // Glossy sloped pink slide chute leading down toward the left/center of garden!
  const chute = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.54), slidePinkMat);
  chute.position.set(-0.98, 0.55, 0);
  chute.rotation.z = 0.64;
  chute.castShadow = true;
  chute.userData.interact = "slide";
  slideGroup.add(chute);
  for (const sz of [-0.26, 0.26]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.05), new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 }));
    rail.position.set(-0.98, 0.62, sz);
    rail.rotation.z = 0.64;
    slideGroup.add(rail);
  }
  gardenGroup.add(slideGroup);

  // Blooming pastel flower beds & stepping stones in Garden!
  const flowerCols = [0xf472b6, 0xfde047, 0xc084fc, 0x38bdf8, 0xfb7185];
  const flowerSpots: [number, number][] = [
    [-0.9, -1.95], [-0.45, -2.0], [0.0, -1.92],
    [1.95, 1.85], [1.55, 2.02], [2.1, 1.35]
  ];
  flowerSpots.forEach(([fx, fz], i) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }));
    stem.position.set(fx, 0.15, fz);
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], roughness: 0.4 }));
    petal.position.set(fx, 0.28, fz);
    gardenGroup.add(stem, petal);
  });

  // ========================================================
  // 6. 3D SKY PROPS (Fluffy Clouds, Sun, Moon, Stars & Sparkle Motes)
  // ========================================================
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf7f4fa, roughness: 0.9 });
  const cloudSpots: [number, number, number, number][] = [
    [-12, 6.2, -12, 1.15],
    [0, 6.8, -15, 1.3],
    [12, 5.8, -10, 1.05],
    [-14, 5.2, 4, 0.95],
    [14, 6.0, 5, 1.1],
    [2, 7.0, 13, 1.0]
  ];
  for (const [cx, cy, cz, s] of cloudSpots) {
    const c = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10), cloudMat);
    p2.position.set(0.85, -0.1, 0.1);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), cloudMat);
    p3.position.set(-0.8, -0.12, -0.05);
    const p4 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), cloudMat);
    p4.position.set(0.15, 0.45, -0.1);
    c.add(p1, p2, p3, p4);
    c.position.set(cx, cy, cz);
    c.scale.setScalar(s);
    cloudsGroup.add(c);
  }
  root.add(cloudsGroup);

  const sunGroup = new THREE.Group();
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 24), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(1.65, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.25 }));
  sunGroup.add(sunMesh, sunHalo);
  sunGroup.position.set(-3.2, 5.2, -16.0);
  root.add(sunGroup);

  const moonGroup = new THREE.Group();
  const moonMesh = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.28, 14, 24, Math.PI * 1.25), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  moonMesh.rotation.z = Math.PI * 0.7;
  moonGroup.add(moonMesh);
  moonGroup.position.set(-2.6, 4.4, -15.5);
  moonGroup.visible = false;
  root.add(moonGroup);

  const starsGroup = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  for (let i = 0; i < 46; i++) {
    const theta = (i / 46) * Math.PI * 2;
    const radius = 15 + (i % 4) * 2.5;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 + (i % 3) * 0.045), starMat);
    star.position.set(Math.cos(theta) * radius, 2.5 + (i % 6) * 1.4, Math.sin(theta) * radius);
    starsGroup.add(star);
  }
  starsGroup.visible = false;
  root.add(starsGroup);

  const ambientMotes = new THREE.Group();
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), moteMat);
    m.position.set((Math.random() - 0.5) * 16, 0.9 + Math.random() * 3.0, (Math.random() - 0.5) * 14);
    m.userData.phase = Math.random() * Math.PI * 2;
    ambientMotes.add(m);
  }
  root.add(ambientMotes);

  return {
    root,
    walkableFloors,
    cutawayWalls,
    walkRects,
    obstacles,
    waterMesh,
    poolWaterMesh,
    beachBallMesh,
    floatieGroup,
    bedSpot: new THREE.Vector3(-2.4, 0.62, -3.45),
    bedApproachSpot: new THREE.Vector3(-2.4, 0.04, -1.75),
    tubSpot: new THREE.Vector3(-3.1, 0.42, 1.4),
    tubApproachSpot: new THREE.Vector3(-2.5, 0.04, 2.65),
    diningSpot: new THREE.Vector3(2.6, 0.04, 2.95),
    playSpot: new THREE.Vector3(2.45, 0.04, -2.1),
    wardrobeSpot: new THREE.Vector3(-7.35, 0.04, -2.2),
    poolDeckSpot: new THREE.Vector3(2.45, 0.04, -5.6),
    poolSwimCenter: new THREE.Vector3(2.45, 0.14, -7.55),
    sandboxApproachSpot: new THREE.Vector3(6.25, 0.04, 3.15),
    sandboxSpot: new THREE.Vector3(7.45, 0.2, 3.65),
    slideStartSpot: new THREE.Vector3(6.85, 0.04, 1.35),
    slideTopSpot: new THREE.Vector3(8.55, 1.04, 1.35),
    slideEndSpot: new THREE.Vector3(6.95, 0.04, 1.35),
    plushieGroup,
    radioGroup,
    radioSpeakers,
    toyCarGroup,
    toyCarWheels,
    bedsideLampLight,
    bedsideLampBulbMat,
    sunGroup,
    moonGroup,
    starsGroup,
    cloudsGroup,
    daySkyMesh,
    nightSkyMesh,
    ambientMotes,
    doors
  };
}
