import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RoomId } from "../state/GameState";
import {
  makeArtCanvasTexture,
  makeCeramicTileTextures,
  makeDoorPlaqueTexture,
  makeFabricTexture,
  makeQuiltTexture,
  makeSkyGradientTexture,
  makeSoftShadowTexture,
  makeSpeakerGrilleTexture,
  makeWallpaperTexture,
  makeWoodPlankTextures
} from "./ProceduralTextures";
import { buildFood } from "./FoodModels";
import { buildKitchenExtras, buildShop, buildShopArch, buildTeaSet, SHOP_OFFSET } from "./KitchenShop";
import { buildGiftChest } from "./GiftChest";
import { buildTown, buildArrowSignpost, tagAll as townTag } from "./Town";

export type DoorId = "door_spa" | "door_wardrobe" | "door_pool" | "door_garden";

/** Doorway geometry: the door plane sits at axis=c, spanning [min,max]; pos/neg are safe spots on either side. */
export const DOOR_SPECS: Record<DoorId, { axis: "x" | "z"; c: number; min: number; max: number; pos: number; neg: number }> = {
  door_pool: { axis: "x", c: -4.92, min: 1.75, max: 3.15, pos: -4.15, neg: -5.7 },
  door_wardrobe: { axis: "x", c: -4.92, min: -3.15, max: -1.75, pos: -4.15, neg: -5.7 },
  door_garden: { axis: "x", c: 4.92, min: 1.75, max: 3.15, pos: 5.7, neg: 4.15 },
  door_spa: { axis: "z", c: -4.92, min: 1.75, max: 3.15, pos: -4.15, neg: -5.7 }
};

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
    center: new THREE.Vector3(2.25, 0.55, 2.65),
    walkSpot: new THREE.Vector3(1.85, 0.04, 2.95),
    bounds: { minX: 0.6, maxX: 4.3, minZ: 0.6, maxZ: 4.3 },
    cameraOffset: new THREE.Vector3(4.35, 3.6, 7.25)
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
    center: new THREE.Vector3(-7.45, 0.5, 2.45),
    walkSpot: new THREE.Vector3(-5.65, 0.04, 2.45),
    bounds: { minX: -9.35, maxX: -5.45, minZ: 0.55, maxZ: 4.35 },
    cameraOffset: new THREE.Vector3(-8.85, 3.25, 6.25)
  },
  kumbal: {
    id: "kumbal",
    center: new THREE.Vector3(2.45, 0.5, -7.45),
    walkSpot: new THREE.Vector3(2.45, 0.04, -6.55),
    bounds: { minX: 0.6, maxX: 4.3, minZ: -9.25, maxZ: -5.55 },
    cameraOffset: new THREE.Vector3(4.55, 3.25, -4.35)
  },
  garden: {
    id: "garden",
    center: new THREE.Vector3(7.5, 0.55, 2.45),
    walkSpot: new THREE.Vector3(6.2, 0.04, 2.45),
    bounds: { minX: 5.55, maxX: 9.55, minZ: 0.55, maxZ: 4.3 },
    cameraOffset: new THREE.Vector3(9.1, 3.35, 6.25)
  },
  // ===== Outdoor Town (Městečko): far from home, reached along the road from the garden gate =====
  town: {
    id: "town",
    center: new THREE.Vector3(28.5, 0.55, -1.0),
    walkSpot: new THREE.Vector3(27.0, 0.04, -0.4),
    bounds: { minX: 19.0, maxX: 37.2, minZ: -2.75, maxZ: 1.75 },
    cameraOffset: new THREE.Vector3(28.5, 6.5, 7.5)
  },
  shop: {
    id: "shop",
    center: new THREE.Vector3(23.55, 0.55, -4.45),
    walkSpot: new THREE.Vector3(22.55, 0.04, -3.45),
    bounds: { minX: 21.55, maxX: 25.55, minZ: -6.3, maxZ: -2.6 },
    cameraOffset: new THREE.Vector3(25.0, 3.3, -0.65)
  },
  gifthouse: {
    id: "gifthouse",
    center: new THREE.Vector3(28.5, 0.55, -4.6),
    walkSpot: new THREE.Vector3(28.5, 0.04, -4.15),
    bounds: { minX: 26.4, maxX: 30.6, minZ: -6.4, maxZ: -2.6 },
    cameraOffset: new THREE.Vector3(29.6, 3.3, -0.65)
  },
  school: {
    id: "school",
    center: new THREE.Vector3(33.5, 0.55, -4.6),
    walkSpot: new THREE.Vector3(33.5, 0.04, -3.3),
    bounds: { minX: 31.4, maxX: 35.7, minZ: -6.4, maxZ: -2.6 },
    cameraOffset: new THREE.Vector3(34.6, 3.3, -0.65)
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
  poolDuckGroup: THREE.Group;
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
  giftChest: THREE.Group;
}

/** Clamps and resolves collisions against room walk rects & furniture obstacles so the axolotl NEVER clips! */
export function resolveWorldCollision(
  pos: THREE.Vector3,
  walkRects: WalkRect[],
  obstacles: ObstacleCollider[]
): THREE.Vector3 {
  let x = pos.x;
  let z = pos.z;

  let inside = false;
  for (const r of walkRects) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      inside = true;
      break;
    }
  }
  if (!inside) {
    let bestX = x;
    let bestZ = z;
    let bestDistSq = Infinity;
    for (const r of walkRects) {
      const cx = THREE.MathUtils.clamp(x, r.minX, r.maxX);
      const cz = THREE.MathUtils.clamp(z, r.minZ, r.maxZ);
      const dSq = (cx - x) ** 2 + (cz - z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestZ = cz;
      }
    }
    x = bestX;
    z = bestZ;
  }

  for (let pass = 0; pass < 2; pass++) {
    for (const obs of obstacles) {
      if (obs.kind === "circle") {
        const dx = x - obs.x;
        const dz = z - obs.z;
        const d = Math.hypot(dx, dz);
        if (d < obs.r) {
          const nx = d > 0.001 ? dx / d : 1;
          const nz = d > 0.001 ? dz / d : 0;
          x = obs.x + nx * obs.r;
          z = obs.z + nz * obs.r;
        }
      } else {
        if (x > obs.minX && x < obs.maxX && z > obs.minZ && z < obs.maxZ) {
          const dLeft = x - obs.minX;
          const dRight = obs.maxX - x;
          const dTop = z - obs.minZ;
          const dBot = obs.maxZ - z;
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) x = obs.minX;
          else if (m === dRight) x = obs.maxX;
          else if (m === dTop) z = obs.minZ;
          else z = obs.maxZ;
        }
      }
    }
  }

  return new THREE.Vector3(x, pos.y, z);
}

function addContactShadow(parent: THREE.Object3D, x: number, z: number, sx: number, sz: number, tex: THREE.Texture): void {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.74, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.052, z);
  m.userData.noContour = true;
  parent.add(m);
}

/** Sculpted organic potted plant: LatheGeometry ceramic vase + curved arched 3D leaves! */
function buildPottedPlant(potColor: number): THREE.Group {
  const g = new THREE.Group();

  // Smooth curved ceramic pot via LatheGeometry
  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.31, 0.40),
    new THREE.Vector2(0.28, 0.44),
    new THREE.Vector2(0.24, 0.42),
    new THREE.Vector2(0.23, 0.34)
  ];
  const potMat = new THREE.MeshStandardMaterial({
    color: potColor,
    roughness: 0.32
  });
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 18), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  // Soft mounded dark soil
  const soil = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 })
  );
  soil.scale.set(1, 0.28, 1);
  soil.position.y = 0.38;
  g.add(soil);

  // Organic curved 3D leaves (ExtrudeGeometry leaf bent along a graceful arch!)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(-0.14, 0.16, -0.15, 0.44, 0, 0.62);
  leafShape.bezierCurveTo(0.15, 0.44, 0.14, 0.16, 0, 0);

  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 14
  });
  // Bend the leaf gracefully outward along its length
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const arch = y * y * 0.65;
    pos.setZ(i, z + arch);
  }
  leafGeo.computeVertexNormals();

  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x34c77b, roughness: 0.38 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22a866, roughness: 0.42 });

  // Outer arching tier (5 leaves)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.position.set(Math.cos(a) * 0.05, 0.38, Math.sin(a) * 0.05);
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.42;
    leaf.scale.setScalar(0.95 + (i % 2) * 0.12);
    leaf.castShadow = true;
    g.add(leaf);
  }

  // Inner upright tier (3 lush leaves)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.7;
    const leaf = new THREE.Mesh(leafGeo, leafMat1);
    leaf.position.set(Math.cos(a) * 0.03, 0.40, Math.sin(a) * 0.03);
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.16;
    leaf.scale.setScalar(0.75);
    leaf.castShadow = true;
    g.add(leaf);
  }

  return g;
}

/** Smooth rounded beveled picture frame for nursery wall art! */
function buildFramedArt(kind: "rainbow" | "fish" | "sun" | "heart"): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(
    new RoundedBoxGeometry(0.96, 0.74, 0.075, 1, 0.025),
    new THREE.MeshStandardMaterial({ color: 0xffe4c4, roughness: 0.48 })
  );
  frame.castShadow = true;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(0.80, 0.58),
    new THREE.MeshStandardMaterial({ map: makeArtCanvasTexture(kind), roughness: 0.55 })
  );
  art.position.z = 0.04;
  g.add(frame, art);
  return g;
}

/** Sculpted rounded arched 3D expansion door with swing pivot & cute golden padlock badge! */
function buildExpansionDoor(
  id: DoorId,
  doorColor: number,
  emoji: string,
  plaqueBg1: string,
  plaqueBg2: string
): THREE.Group {
  const doorGroup = new THREE.Group();
  doorGroup.userData.interact = id;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf4e4d2, roughness: 0.48 });
  const leafMat = new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.36 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.78 });

  // Rounded threshold step
  const step = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.07, 0.30, 1, 0.02), frameMat);
  step.position.set(0, 0.035, 0);
  step.receiveShadow = true;
  doorGroup.add(step);

  // Smooth rounded jambs & curved top lintel
  const leftJamb = new THREE.Mesh(new RoundedBoxGeometry(0.14, 1.72, 0.28, 1, 0.035), frameMat);
  leftJamb.position.set(-0.54, 0.88, 0);
  leftJamb.castShadow = true;
  const rightJamb = new THREE.Mesh(new RoundedBoxGeometry(0.14, 1.72, 0.28, 1, 0.035), frameMat);
  rightJamb.position.set(0.54, 0.88, 0);
  rightJamb.castShadow = true;
  const topLintel = new THREE.Mesh(new RoundedBoxGeometry(1.24, 0.16, 0.30, 1, 0.05), frameMat);
  topLintel.position.set(0, 1.74, 0);
  topLintel.castShadow = true;
  doorGroup.add(leftJamb, rightJamb, topLintel);

  // Hinge pivot on left jamb
  const leafPivot = new THREE.Group();
  leafPivot.name = "leafPivot";
  doorGroup.userData.doorLeaf = leafPivot;
  leafPivot.position.set(-0.46, 0, 0);

  const leaf = new THREE.Mesh(new RoundedBoxGeometry(0.92, 1.64, 0.11, 1, 0.035), leafMat);
  leaf.position.set(0.46, 0.84, 0);
  leaf.castShadow = true;
  leaf.userData.interact = id;
  leafPivot.add(leaf);

  const panelTrimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.5 });
  const lowerPanel = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.52, 0.125, 1, 0.025), panelTrimMat);
  lowerPanel.position.set(0.46, 0.44, 0);
  lowerPanel.userData.interact = id;
  leafPivot.add(lowerPanel);

  for (const s of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), brassMat);
    knob.position.set(0.80, 0.78, s * 0.09);
    knob.userData.interact = id;
    leafPivot.add(knob);
  }

  const plaqueTex = makeDoorPlaqueTexture(emoji, plaqueBg1, plaqueBg2);
  const plaque = new THREE.Mesh(
    new THREE.CircleGeometry(0.27, 28),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaque.position.set(0.46, 1.24, 0.062);
  plaque.userData.interact = id;
  leafPivot.add(plaque);

  const padlockGroup = new THREE.Group();
  const lockBody = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.15, 0.055, 1, 0.02), brassMat);
  lockBody.position.set(0.68, 1.0, 0.072);
  const lockShackle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.017, 8, 16, Math.PI), brassMat);
  lockShackle.position.set(0.68, 1.08, 0.072);
  padlockGroup.add(lockBody, lockShackle);
  padlockGroup.visible = false;
  leafPivot.rotation.y = -1.42;
  doorGroup.userData.padlock = padlockGroup;
  leafPivot.add(padlockGroup);

  doorGroup.add(leafPivot);
  return doorGroup;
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
    { minX: -4.3, maxX: -0.6, minZ: 0.6, maxZ: 4.3 },     // Bathroom
    { minX: 0.6, maxX: 4.3, minZ: 0.6, maxZ: 4.3 },       // Dining
    { minX: -4.3, maxX: -0.6, minZ: -4.3, maxZ: -0.6 },   // Bedroom
    { minX: 0.6, maxX: 4.3, minZ: -4.3, maxZ: -0.6 },     // Playroom
    { minX: -9.25, maxX: -5.55, minZ: -4.3, maxZ: -0.6 }, // Wardrobe
    { minX: -9.35, maxX: -5.45, minZ: 0.55, maxZ: 4.35 }, // Giant Axolotl Pool behind Bathroom fish door
    { minX: -5.85, maxX: -4.05, minZ: 1.75, maxZ: 3.15 }, // Bath <-> Giant Pool (wide open!)
    { minX: 0.6, maxX: 4.3, minZ: -9.25, maxZ: -5.55 },   // Kumbal (cozy cubby)
    { minX: 1.75, maxX: 3.15, minZ: -5.85, maxZ: -4.05 }, // Play <-> Kumbal (open doorway)
    { minX: 5.55, maxX: 9.55, minZ: 0.55, maxZ: 4.3 },    // Garden
    { minX: -0.95, maxX: 0.95, minZ: 3.05, maxZ: 4.35 },  // Bath <-> Dining (wide open)
    { minX: -0.95, maxX: 0.95, minZ: -1.85, maxZ: -0.55 }, // Bed <-> Play (wide open)
    { minX: -1.95, maxX: -0.55, minZ: -0.95, maxZ: 0.95 }, // Bath <-> Bed (wide open)
    { minX: 0.55, maxX: 1.95, minZ: -0.95, maxZ: 0.95 },  // Dining <-> Play (wide open)
    { minX: -5.85, maxX: -4.05, minZ: -3.15, maxZ: -1.75 }, // Bed <-> Wardrobe
    { minX: 4.05, maxX: 5.85, minZ: 1.75, maxZ: 3.15 },   // Dining <-> Garden
    { minX: 21.55, maxX: 25.55, minZ: -6.3, maxZ: -2.5 },  // Shop (Obchod) in the Town
    { minX: 5.85, maxX: 7.15, minZ: -0.85, maxZ: 0.85 }   // Garden gate -> road to the Town
  ];

  const obstacles: ObstacleCollider[] = [
    { kind: "circle", x: 0, z: 0, r: 0.72 },
    { kind: "box", minX: -4.65, maxX: -1.65, minZ: 0.35, maxZ: 2.38 },
    { kind: "circle", x: -1.23, z: 1.25, r: 0.62 },
    { kind: "circle", x: 2.65, z: 1.72, r: 1.18 },
    { kind: "circle", x: 4.1, z: 3.78, r: 0.42 },
    { kind: "box", minX: 2.95, maxX: 4.6, minZ: 0.0, maxZ: 0.82 }, // stove counter + mini fridge
    { kind: "box", minX: -3.8, maxX: -1.0, minZ: -4.9, maxZ: -2.0 },
    { kind: "box", minX: -1.7, maxX: -0.35, minZ: -4.85, maxZ: -3.45 },
    { kind: "circle", x: 0.83, z: -3.15, r: 0.72 },
    { kind: "box", minX: 2.95, maxX: 4.85, minZ: -4.55, maxZ: -2.95 },
    { kind: "circle", x: 0.73, z: -1.07, r: 0.72 },
    { kind: "box", minX: -8.6, maxX: -6.2, minZ: -4.95, maxZ: -3.45 },
    { kind: "box", minX: -9.8, maxX: -8.35, minZ: -3.7, maxZ: -1.1 },
    { kind: "box", minX: -6.4, maxX: -5.1, minZ: -4.95, maxZ: -3.6 },
    { kind: "circle", x: -6.0, z: -1.05, r: 0.78 },
    { kind: "box", minX: -9.35, maxX: -6.15, minZ: 0.72, maxZ: 4.18 },
    { kind: "box", minX: 0.6, maxX: 2.35, minZ: -9.4, maxZ: -8.15 },
    { kind: "box", minX: 2.6, maxX: 4.3, minZ: -9.4, maxZ: -8.15 },
    { kind: "box", minX: 3.75, maxX: 4.9, minZ: -7.7, maxZ: -6.1 },
    { kind: "box", minX: 1.65, maxX: 3.55, minZ: 3.3, maxZ: 4.25 },
    { kind: "box", minX: 0.25, maxX: 1.55, minZ: 1.5, maxZ: 2.35 },
    { kind: "box", minX: 6.25, maxX: 8.65, minZ: 2.65, maxZ: 4.65 },
    { kind: "box", minX: 7.4, maxX: 9.85, minZ: 0.35, maxZ: 2.3 },
  ];
  // Shop furniture (roomy aisles all around the island shelf), shifted out to the Town
  const shopObs: ObstacleCollider[] = [
    { kind: "box", minX: 5.6, maxX: 6.95, minZ: -4.95, maxZ: -4.17 },
    { kind: "box", minX: 7.05, maxX: 8.65, minZ: -4.95, maxZ: -4.3 },
    { kind: "box", minX: 6.52, maxX: 7.88, minZ: -3.02, maxZ: -2.48 },
    { kind: "box", minX: 5.5, maxX: 6.08, minZ: -2.9, maxZ: -1.8 },
    { kind: "box", minX: 8.78, maxX: 9.6, minZ: -3.55, maxZ: -1.85 },
    { kind: "circle", x: 5.85, z: -3.55, r: 0.24 },
    { kind: "circle", x: 7.65, z: -2.0, r: 0.24 },
    { kind: "circle", x: 9.25, z: -1.25, r: 0.24 },
    { kind: "circle", x: 8.4, z: -3.95, r: 0.24 },
    { kind: "box", minX: 4.95, maxX: 5.2, minZ: -5.0, maxZ: -0.5 } // new west wall
  ];
  for (const o of shopObs) {
    if (o.kind === "box") obstacles.push({ kind: "box", minX: o.minX + SHOP_OFFSET.x, maxX: o.maxX + SHOP_OFFSET.x, minZ: o.minZ + SHOP_OFFSET.z, maxZ: o.maxZ + SHOP_OFFSET.z });
    else obstacles.push({ kind: "circle", x: o.x + SHOP_OFFSET.x, z: o.z + SHOP_OFFSET.z, r: o.r });
  }

  // ========================================================
  // 1. ATMOSPHERIC 3D GRADIENT SKY DOME
  // ========================================================
  const daySkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(56, 14, 10),
    new THREE.MeshBasicMaterial({ map: makeSkyGradientTexture(false), side: THREE.BackSide, depthWrite: false })
  );
  daySkyMesh.userData.noContour = true;
  root.add(daySkyMesh);

  const nightSkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(55, 14, 10),
    new THREE.MeshBasicMaterial({
      map: makeSkyGradientTexture(true),
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  nightSkyMesh.userData.noContour = true;
  root.add(nightSkyMesh);

  // ========================================================
  // 2. FLOATING DIORAMA ISLAND BASE (Smooth Rounded Plinths!)
  // ========================================================
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xe6d4be, roughness: 0.7 });
  const underMat = new THREE.MeshStandardMaterial({ color: 0xccb8a2, roughness: 0.85 });

  const addIslandSlab = (w: number, d: number, x: number, z: number, topCol?: number) => {
    const top = new THREE.Mesh(
      new RoundedBoxGeometry(w, 0.56, d, 1, 0.14),
      topCol ? new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.78 }) : plinthMat
    );
    top.position.set(x, -0.28, z);
    top.receiveShadow = true;
    top.userData.noContour = true;
    root.add(top);

    const sub = new THREE.Mesh(new RoundedBoxGeometry(w - 0.5, 0.52, d - 0.5, 1, 0.14), underMat);
    sub.position.set(x, -0.78, z);
    sub.userData.noContour = true;
    root.add(sub);
  };

  addIslandSlab(10.5, 10.5, 0, 0);
  addIslandSlab(5.3, 5.3, -7.45, -2.45);
  addIslandSlab(5.4, 5.3, -7.45, 2.45);
  addIslandSlab(5.3, 5.3, 2.45, -7.45);
  addIslandSlab(5.5, 5.3, 7.55, 2.45, 0x86c879);
  addIslandSlab(5.5, 5.3, 7.55, -2.45);

  const cloudBaseMat = new THREE.MeshStandardMaterial({ color: 0xf4ece4, roughness: 0.92, transparent: true, opacity: 0.84 });
  const underClouds: [number, number, number, number][] = [
    [-6.5, -1.0, 2.5, 2.0], [5.8, -1.1, -3.5, 2.1], [-1.5, -1.1, -7.2, 2.2],
    [8.0, -1.0, 4.5, 1.8], [-8.8, -1.05, -4.5, 1.9], [3.5, -1.05, -9.8, 1.8], [0.5, -1.05, 6.2, 1.9]
  ];
  for (const [cx, cy, cz, r] of underClouds) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), cloudBaseMat);
    puff.scale.set(1.4, 0.52, 1.2);
    puff.position.set(cx, cy, cz);
    puff.userData.noContour = true;
    root.add(puff);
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

  const makeFloor = (x: number, z: number, w: number, d: number, mat: THREE.Material, room: RoomId) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.08, d, 1, 0.02), mat);
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    m.userData.walkable = true;
    m.userData.room = room;
    m.userData.noContour = true;
    root.add(m);
    walkableFloors.push(m);
  };

  makeFloor(-2.45, 2.45, 4.9, 4.9, new THREE.MeshStandardMaterial({ map: bathTiles.map, bumpMap: bathTiles.bumpMap, bumpScale: 0.02, roughness: 0.34 }), "bathroom");
  makeFloor(2.45, 2.45, 4.9, 4.9, new THREE.MeshStandardMaterial({ map: diningWood.map, bumpMap: diningWood.bumpMap, bumpScale: 0.015, roughness: 0.56 }), "dining");
  makeFloor(-2.45, -2.45, 4.9, 4.9, new THREE.MeshStandardMaterial({ map: bedWood.map, bumpMap: bedWood.bumpMap, bumpScale: 0.015, roughness: 0.62 }), "bedroom");
  makeFloor(2.45, -2.45, 4.9, 4.9, new THREE.MeshStandardMaterial({ map: playWood.map, bumpMap: playWood.bumpMap, bumpScale: 0.015, roughness: 0.62 }), "playroom");
  makeFloor(-7.4, -2.45, 4.95, 4.9, new THREE.MeshStandardMaterial({ map: wardrobeWood.map, bumpMap: wardrobeWood.bumpMap, bumpScale: 0.015, roughness: 0.52 }), "wardrobe");
  makeFloor(-7.4, 2.45, 4.95, 4.9, new THREE.MeshStandardMaterial({ map: poolTiles.map, bumpMap: poolTiles.bumpMap, bumpScale: 0.02, roughness: 0.28 }), "pool");
  makeFloor(2.45, -7.4, 4.9, 4.95, new THREE.MeshStandardMaterial({ map: playWood.map, bumpMap: playWood.bumpMap, bumpScale: 0.015, roughness: 0.6, color: 0xffe9d6 }), "kumbal");
  makeFloor(5.95, 2.45, 2.05, 4.9, new THREE.MeshStandardMaterial({ map: terraceWood.map, bumpMap: terraceWood.bumpMap, bumpScale: 0.02, roughness: 0.6 }), "garden");
  makeFloor(8.5, 2.45, 3.1, 4.9, new THREE.MeshStandardMaterial({ color: 0x7bc96f, roughness: 0.88 }), "garden");
  makeFloor(7.55 + SHOP_OFFSET.x, -2.45 + SHOP_OFFSET.z, 5.0, 4.9, new THREE.MeshStandardMaterial({ map: playWood.map, bumpMap: playWood.bumpMap, bumpScale: 0.015, roughness: 0.6, color: 0xfff1e6 }), "shop");

  // ========================================================
  // 4. SCULPTED ROUNDED WALLS WITH SOFT AO & 360° CUTAWAY
  // ========================================================
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xebd9c5, roughness: 0.52 });
  const waveWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("waves"), roughness: 0.74 });
  const wainscotWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("wainscot"), roughness: 0.74 });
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

    // Smooth beveled RoundedBoxGeometry wall body (ZERO sharp corners!)
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.045), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.noContour = true;
    g.add(body);

    // Soft rounded baseboard molding
    const base = new THREE.Mesh(new RoundedBoxGeometry(w + 0.05, 0.14, d + 0.06, 1, 0.035), creamTrimMat);
    base.position.y = 0.07;
    g.add(base);

    // Soft rounded top cap molding (cushiony dollhouse silhouette!)
    const cap = new THREE.Mesh(new RoundedBoxGeometry(w + 0.07, 0.10, d + 0.08, 1, 0.045), creamTrimMat);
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

  makeCutawayWall(0.26, 1.85, 2.75, 0, 1.48, wainscotWallMat, 0.85);
  makeCutawayWall(0.26, 1.95, 2.75, 0, -3.45, dotWallMat, 0.9);
  const bathDividerWall = makeCutawayWall(2.8, 1.9, 0.26, -3.48, 0, waveWallMat, 0.85);
  const diningDividerWall = makeCutawayWall(2.8, 1.85, 0.26, 3.48, 0, dotWallMat, 0.85);

  // Soft rounded center pillar with cap
  const centerPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.22, 2.15, 16),
    new THREE.MeshStandardMaterial({ color: 0xf2c6db, roughness: 0.38 })
  );
  centerPost.position.set(0, 1.08, 0);
  centerPost.castShadow = true;
  root.add(centerPost);
  const centerCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), creamTrimMat);
  centerCap.scale.set(1, 0.55, 1);
  centerCap.position.set(0, 2.15, 0);
  root.add(centerCap);

  makeCutawayWall(9.9, 0.65, 0.20, 0, 4.92, creamTrimMat, 0.45);
  makeCutawayWall(0.22, 1.85, 1.65, -4.92, 0.82, waveWallMat, 0.72);
  makeCutawayWall(0.22, 1.85, 1.65, -4.92, 4.08, waveWallMat, 0.72);
  makeCutawayWall(0.22, 1.95, 4.95, -9.85, 2.45, waveWallMat, 0.85);
  makeCutawayWall(4.95, 0.65, 0.20, -7.4, 4.92, creamTrimMat, 0.45);
  makeCutawayWall(0.22, 1.9, 1.65, -4.92, -4.08, starWallMat, 0.85);
  makeCutawayWall(0.22, 1.9, 1.65, -4.92, -0.82, starWallMat, 0.85);
  makeCutawayWall(1.65, 1.95, 0.22, 0.82, -4.92, dotWallMat, 0.9);
  makeCutawayWall(1.65, 1.95, 0.22, 4.08, -4.92, dotWallMat, 0.9);
  makeCutawayWall(0.22, 1.85, 1.65, 4.92, 0.82, wainscotWallMat, 0.8);
  makeCutawayWall(0.22, 1.85, 1.65, 4.92, 4.08, wainscotWallMat, 0.8);
  makeCutawayWall(0.20, 1.85, 4.9, 4.92, -2.45, dotWallMat, 0.85);

  makeCutawayWall(4.95, 2.05, 0.22, -7.4, -4.92, starWallMat, 1.0);
  makeCutawayWall(0.22, 1.95, 4.95, -9.85, -2.45, starWallMat, 0.85);
  makeCutawayWall(4.95, 0.85, 0.20, -7.4, 0.0, creamTrimMat, 0.45);


  makeCutawayWall(4.95, 2.05, 0.22, 2.45, -9.85, starWallMat, 1.0);
  makeCutawayWall(0.22, 1.95, 4.95, 0.0, -7.4, starWallMat, 0.85);
  makeCutawayWall(0.22, 1.95, 4.95, 4.92, -7.4, starWallMat, 0.85);
  // Shop (Obchod) walls in the Town: back + east + west (plaza side stays wide open)
  makeCutawayWall(5.05, 1.95, 0.22, 7.55 + SHOP_OFFSET.x, -4.92 + SHOP_OFFSET.z, dotWallMat, 1.0);
  makeCutawayWall(0.22, 1.95, 4.95, 10.0 + SHOP_OFFSET.x, -2.45 + SHOP_OFFSET.z, dotWallMat, 0.85);
  makeCutawayWall(0.22, 1.95, 4.95, 5.08 + SHOP_OFFSET.x, -2.45 + SHOP_OFFSET.z, dotWallMat, 0.85);

  // Soft rounded corner posts at main outer corners so walls join seamlessly!
  const cornerPosts: [number, number, number][] = [
    [-4.92, 4.92, 1.9], [4.92, 4.92, 1.9], [-4.92, -4.92, 2.0], [4.92, -4.92, 2.0],
    [-9.85, -4.92, 2.05], [-9.85, 4.92, 1.95], [0, -9.85, 2.05], [4.92, -9.85, 2.05]
  ];
  for (const [px, pz, ph] of cornerPosts) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, ph, 16), creamTrimMat);
    p.position.set(px, ph / 2 + 0.04, pz);
    p.userData.noContour = true;
    root.add(p);
  }

  // ========================================================
  // 5. FOUR SCULPTED 3D EXPANSION DOORS
  // ========================================================
  // Open, unlocked fish archway door right next to the Bathroom leading to the Giant Axolotl Pool!
  const doorPool = buildExpansionDoor("door_pool", 0x38bdf8, "🐟", "#e0f2fe", "#7dd3fc");
  doorPool.position.set(-4.92, 0.04, 2.45);
  doorPool.rotation.y = Math.PI / 2;
  root.add(doorPool);

  const doorWardrobe = buildExpansionDoor("door_wardrobe", 0xc084fc, "👗", "#f3e8ff", "#d8b4fe");
  doorWardrobe.position.set(-4.92, 0.04, -2.45);
  doorWardrobe.rotation.y = Math.PI / 2;
  root.add(doorWardrobe);

  const doorGarden = buildExpansionDoor("door_garden", 0x4ade80, "🌻", "#dcfce7", "#86efac");
  doorGarden.position.set(4.92, 0.04, 2.45);
  doorGarden.rotation.y = -Math.PI / 2;
  root.add(doorGarden);

  // Cute pastel open doorway back on the Playroom north wall, leading into the cozy Kumbal!
  const doorMystery = buildExpansionDoor("door_spa", 0xf9a8d4, "⭐", "#fce7f3", "#fbcfe8");
  doorMystery.position.set(2.45, 0.04, -4.92);
  doorMystery.userData.mystery = true;
  root.add(doorMystery);
  cutawayWalls.push({ group: doorMystery, ax: 1.75, az: -4.92, bx: 3.15, bz: -4.92, overviewScale: 1.0 });

  // Medium gift chest (Truhla na dárky) right beside the pink star Kumbal door
  const giftChest = buildGiftChest();
  root.add(giftChest);
  obstacles.push({ kind: "box", minX: 0.62, maxX: 1.48, minZ: -4.9, maxZ: -4.3 });

  const doors: Record<DoorId, THREE.Group> = {
    door_spa: doorMystery,
    door_wardrobe: doorWardrobe,
    door_pool: doorPool,
    door_garden: doorGarden
  };
  buildKumbalAndKitchenTv(root);
  buildKitchenExtras(root);
  const shopGroup = new THREE.Group();
  shopGroup.position.copy(SHOP_OFFSET);
  root.add(shopGroup);
  buildShop(shopGroup);
  // Garden gate in the back fence + clear arrow signpost pointing out to the Town
  buildShopArch(root, 6.5, 0.1);
  const townArrow = buildArrowSignpost(["Do městečka", "To Town ➔"], 1, 0xf9a8d4);
  townArrow.position.set(5.95, 0.04, -0.3);
  townTag(townArrow, "town_gate");
  root.add(townArrow);
  const town = buildTown(root);
  walkRects.push(...town.walkRects);
  obstacles.push(...town.obstacles);
  walkableFloors.push(...town.floors);


  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.82 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.18, metalness: 0.88 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xf7f1eb, roughness: 0.18 });

  // ========================================================
  // ROOM 1: KOUPELNA (BATHROOM) — (-2.45, 0, 2.45)
  // ========================================================
  const bathGroup = new THREE.Group();
  bathGroup.position.set(-2.45, 0, 2.45);
  root.add(bathGroup);

  const pinkFabric = makeFabricTexture("#f2a1cb", "#e66ba8");
  const bathMat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.98, 0.04, 16),
    new THREE.MeshStandardMaterial({ map: pinkFabric, roughness: 0.88 })
  );
  bathMat.scale.set(1.2, 1, 0.75);
  bathMat.position.set(-0.35, 0.055, 0.65);
  bathMat.receiveShadow = true;
  bathGroup.add(bathMat);

  // Sculpted Oval Porcelain Clawfoot Bathtub via LatheGeometry!
  const tubGroup = new THREE.Group();
  tubGroup.position.set(-0.65, 0.04, -1.05);
  addContactShadow(bathGroup, -0.65, -1.05, 2.55, 1.65, shadowTex);

  const tubProfile = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.68, 0.08),
    new THREE.Vector2(0.84, 0.18),
    new THREE.Vector2(0.95, 0.42),
    new THREE.Vector2(1.00, 0.64),
    new THREE.Vector2(1.05, 0.70),
    new THREE.Vector2(0.97, 0.72),
    new THREE.Vector2(0.90, 0.66),
    new THREE.Vector2(0.82, 0.34),
    new THREE.Vector2(0.64, 0.16),
    new THREE.Vector2(0.0, 0.16)
  ];
  const tubShellGeo = new THREE.LatheGeometry(tubProfile, 18);
  tubShellGeo.scale(1.12, 1.0, 0.68);
  const tubShell = new THREE.Mesh(tubShellGeo, porcelainMat);
  tubShell.castShadow = true;
  tubShell.receiveShadow = true;
  tubShell.userData.interact = "tub";
  tubGroup.add(tubShell);

  // 4 sculpted brass claw feet
  for (const fx of [-0.72, 0.72]) {
    for (const fz of [-0.38, 0.38]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), brassMat);
      foot.scale.set(1.1, 0.85, 1.1);
      foot.position.set(fx, 0.07, fz);
      tubGroup.add(foot);
    }
  }

  // Shimmering oval aqua bathwater
  const waterGeo = new THREE.CylinderGeometry(0.93, 0.86, 0.06, 16);
  waterGeo.scale(1.08, 1, 0.65);
  const waterMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.14,
      roughness: 0.08,
      transparent: true,
      opacity: 0.84
    })
  );
  waterMesh.position.y = 0.56;
  waterMesh.userData.interact = "tub";
  waterMesh.userData.noContour = true;
  tubGroup.add(waterMesh);

  // Curved brass gooseneck shower pipe (TubeGeometry) + shower rose
  const showerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.58, 0),
    new THREE.Vector3(-1.02, 1.15, 0),
    new THREE.Vector3(-0.95, 1.62, 0),
    new THREE.Vector3(-0.62, 1.70, 0),
    new THREE.Vector3(-0.46, 1.54, 0)
  ]);
  const showerPipe = new THREE.Mesh(new THREE.TubeGeometry(showerCurve, 24, 0.036, 12, false), silverMat);
  showerPipe.castShadow = true;
  const showerHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 20), silverMat);
  showerHead.position.set(-0.46, 1.50, 0);
  showerHead.rotation.z = -0.35;
  tubGroup.add(showerPipe, showerHead);
  bathGroup.add(tubGroup);

  const bathArt = buildFramedArt("fish");
  bathArt.position.set(0.15, 1.28, 0.145);
  bathDividerWall.add(bathArt);

  // Rounded wooden vanity stool + rolled plush towel + sculpted rubber duck!
  const stoolGroup = new THREE.Group();
  stoolGroup.position.set(1.22, 0.04, -1.2);
  addContactShadow(bathGroup, 1.22, -1.2, 0.88, 0.88, shadowTex);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xdca572, roughness: 0.5 });
  const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.09, 16), woodMat);
  stoolTop.position.y = 0.44;
  stoolTop.castShadow = true;
  stoolGroup.add(stoolTop);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.44, 12), woodMat);
    leg.position.set(Math.cos(a) * 0.21, 0.22, Math.sin(a) * 0.21);
    leg.rotation.z = -Math.cos(a) * 0.14;
    leg.rotation.x = Math.sin(a) * 0.14;
    leg.castShadow = true;
    stoolGroup.add(leg);
  }
  const towel = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.08, 0.24, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.85 })
  );
  towel.rotation.z = Math.PI / 2;
  towel.position.set(-0.08, 0.55, -0.05);
  towel.castShadow = true;
  stoolGroup.add(towel);

  // Cute sculpted yellow rubber duck!
  const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22 });
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), duckMat);
  duckBody.scale.set(1.22, 0.88, 0.95);
  duckBody.position.set(0.13, 0.56, 0.10);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 14), duckMat);
  duckHead.position.set(0.20, 0.67, 0.10);
  const duckBeak = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.065, 10),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 })
  );
  duckBeak.rotation.z = -Math.PI / 2;
  duckBeak.position.set(0.28, 0.66, 0.10);
  stoolGroup.add(duckBody, duckHead, duckBeak);
  bathGroup.add(stoolGroup);

  // ========================================================
  // ROOM 2: JÍDELNA (DINING) — (2.45, 0, 2.45)
  // ========================================================
  const diningGroup = new THREE.Group();
  diningGroup.position.set(2.45, 0, 2.45);
  root.add(diningGroup);

  const tableGroup = new THREE.Group();
  tableGroup.position.set(0.15, 0.04, -0.78);
  addContactShadow(diningGroup, 0.15, -0.78, 2.45, 2.45, shadowTex);

  const tableWoodMat = new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.42 });
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.04, 0.11, 16), tableWoodMat);
  tableTop.position.y = 0.72;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableTop.userData.interact = "table";
  tableGroup.add(tableTop);

  // Rounded edge rim on table
  const tableRim = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.055, 12, 42), tableWoodMat);
  tableRim.rotation.x = Math.PI / 2;
  tableRim.position.y = 0.72;
  tableGroup.add(tableRim);

  // Soft circular pastel cloth mat
  const clothTex = makeFabricTexture("#f7e38c", "#edd264");
  const cloth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 0.025, 16),
    new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.75 })
  );
  cloth.position.y = 0.785;
  cloth.receiveShadow = true;
  tableGroup.add(cloth);

  // 4 sculpted lathe-turned wooden table legs
  const legProfile = [
    new THREE.Vector2(0.038, 0.0),
    new THREE.Vector2(0.056, 0.18),
    new THREE.Vector2(0.046, 0.45),
    new THREE.Vector2(0.068, 0.68)
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(legGeo, tableWoodMat);
    leg.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
    leg.castShadow = true;
    tableGroup.add(leg);
  }

  // Sculpted ceramic plate (LatheGeometry) + cute rounded food items!
  const plateGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.38, 0.055),
      new THREE.Vector2(0.41, 0.065),
      new THREE.Vector2(0.37, 0.072),
      new THREE.Vector2(0.23, 0.022),
      new THREE.Vector2(0.0, 0.022)
    ],
    32
  );
  const plate = new THREE.Mesh(plateGeo, porcelainMat);
  plate.position.set(0, 0.79, 0.08);
  plate.castShadow = true;
  tableGroup.add(plate);

  // Realistic sculpted foods resting on the plate (plate inner surface y = 0.812)
  const foodY = 0.812;
  const tMelon = buildFood("melon");
  tMelon.scale.setScalar(0.72);
  tMelon.position.set(-0.05, foodY, 0.09);
  tMelon.rotation.y = 0.35;
  const tBanana = buildFood("banana");
  tBanana.scale.setScalar(0.62);
  tBanana.position.set(0.04, foodY, 0.27);
  tBanana.rotation.y = -0.15;
  const tWorm = buildFood("worm");
  tWorm.scale.setScalar(0.6);
  tWorm.position.set(0.1, foodY, -0.07);
  tWorm.rotation.y = 0.6;
  for (const fm of [tMelon, tBanana, tWorm]) {
    fm.traverse((o) => { o.userData.interact = "table"; });
    tableGroup.add(fm);
  }
  // Tea set: teapot, sugar bowl and two cups, sitting on the cloth (top y = 0.798)
  const teaSet = buildTeaSet();
  teaSet.position.y = 0.798;
  teaSet.traverse((o) => { o.userData.interact = "table"; });
  tableGroup.add(teaSet);

  // Cushioned rounded wooden chair with curved arched wooden backrest!
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.15, 0.04, -1.72);
  const chairCushion = new THREE.Mesh(
    new RoundedBoxGeometry(0.64, 0.12, 0.60, 1, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.7 })
  );
  chairCushion.position.y = 0.46;
  chairCushion.castShadow = true;
  chairGroup.add(chairCushion);

  const backArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.48, -0.24),
    new THREE.Vector3(-0.24, 0.94, -0.28),
    new THREE.Vector3(0.0, 1.04, -0.29),
    new THREE.Vector3(0.24, 0.94, -0.28),
    new THREE.Vector3(0.26, 0.48, -0.24)
  ]);
  const chairBack = new THREE.Mesh(new THREE.TubeGeometry(backArchCurve, 22, 0.042, 12, false), tableWoodMat);
  chairBack.castShadow = true;
  chairGroup.add(chairBack);

  for (const lx of [-0.24, 0.24]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.46, 12), tableWoodMat);
      leg.position.set(lx, 0.23, lz);
      leg.castShadow = true;
      chairGroup.add(leg);
    }
  }
  chairGroup.traverse((o) => { o.userData.interact = "chair_north"; });
  // Second chair facing the first one across the table
  const chairSouth = chairGroup.clone();
  chairSouth.position.set(0.15, 0.04, 0.16);
  chairSouth.rotation.y = Math.PI;
  chairSouth.traverse((o) => { o.userData.interact = "chair_south"; });
  diningGroup.add(tableGroup, chairGroup, chairSouth);

  const diningPlant = buildPottedPlant(0xfb7185);
  diningPlant.position.set(1.65, 0.04, 1.33);
  diningGroup.add(diningPlant);

  const diningArt = buildFramedArt("sun");
  diningArt.position.set(-0.95, 1.3, 0.145);
  diningDividerWall.add(diningArt);

  // ========================================================
  // ROOM 3: LOŽNICE (BEDROOM) — (-2.45, 0, -2.45)
  // ========================================================
  const bedRoomGroup = new THREE.Group();
  bedRoomGroup.position.set(-2.45, 0, -2.45);
  root.add(bedRoomGroup);

  // Back wall with recessed rounded 4-pane window (cutaway-registered!)
  const bedBackWall = new THREE.Group();
  bedBackWall.position.set(-2.45, 0.04, -4.92);
  const bwLeft = new THREE.Mesh(new RoundedBoxGeometry(1.52, 2.05, 0.22, 1, 0.04), starWallMat);
  bwLeft.position.set(-1.72, 1.025, 0);
  bwLeft.castShadow = true;
  bwLeft.receiveShadow = true;
  const bwRight = new THREE.Mesh(new RoundedBoxGeometry(1.52, 2.05, 0.22, 1, 0.04), starWallMat);
  bwRight.position.set(1.72, 1.025, 0);
  bwRight.castShadow = true;
  bwRight.receiveShadow = true;
  const bwBelow = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.76, 0.22, 1, 0.035), starWallMat);
  bwBelow.position.set(0, 0.38, 0);
  const bwAbove = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.38, 0.22, 1, 0.035), starWallMat);
  bwAbove.position.set(0, 1.86, 0);
  const bwCap = new THREE.Mesh(new RoundedBoxGeometry(5.04, 0.10, 0.28, 1, 0.045), creamTrimMat);
  bwCap.position.set(0, 2.07, 0);
  bedBackWall.add(bwLeft, bwRight, bwBelow, bwAbove, bwCap);

  const winFrameMat = new THREE.MeshStandardMaterial({ color: 0xf7eee5, roughness: 0.4 });
  const winGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.86, 0.94),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.18, roughness: 0.1, transparent: true, opacity: 0.5 })
  );
  winGlass.position.set(0, 1.22, 0.03);
  const winBarV = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.98, 0.09, 1, 0.02), winFrameMat);
  winBarV.position.set(0, 1.22, 0.04);
  const winBarH = new THREE.Mesh(new RoundedBoxGeometry(1.90, 0.065, 0.09, 1, 0.02), winFrameMat);
  winBarH.position.set(0, 1.22, 0.04);
  const winSill = new THREE.Mesh(new RoundedBoxGeometry(2.14, 0.09, 0.30, 1, 0.03), winFrameMat);
  winSill.position.set(0, 0.76, 0.08);
  bedBackWall.add(winGlass, winBarV, winBarH, winSill);

  const curtainTex = makeFabricTexture("#8b5cf6", "#7c3aed");
  const curtainMat = new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.78 });
  for (const s of [-1, 1]) {
    const curt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.38, 16), curtainMat);
    curt.scale.set(0.95, 1, 0.55);
    curt.position.set(s * 0.96, 1.26, 0.17);
    curt.castShadow = true;
    bedBackWall.add(curt);
  }
  root.add(bedBackWall);
  cutawayWalls.push({ group: bedBackWall, ax: -4.92, az: -4.92, bx: 0, bz: -4.92, overviewScale: 1.0 });

  // Plush Sculpted 3D Bed (Curved scalloped headboard, thick pillow-top mattress, quilted duvet & plump pillows!)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(0.05, 0.04, -1.05);
  addContactShadow(bedRoomGroup, 0.05, -1.05, 2.35, 2.55, shadowTex);

  const bedFrameMat = new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.42 });
  const bedBase = new THREE.Mesh(new RoundedBoxGeometry(1.92, 0.34, 2.08, 1, 0.09), bedFrameMat);
  bedBase.position.y = 0.20;
  bedBase.castShadow = true;
  bedBase.receiveShadow = true;
  bedBase.userData.interact = "bed";
  bedGroup.add(bedBase);

  // Sculpted curved scalloped padded headboard (ExtrudeGeometry with generous smooth bevel!)
  const hbShape = new THREE.Shape();
  hbShape.moveTo(-0.96, 0);
  hbShape.lineTo(-0.96, 0.88);
  hbShape.quadraticCurveTo(-0.96, 1.24, -0.45, 1.26);
  hbShape.quadraticCurveTo(0, 1.38, 0.45, 1.26);
  hbShape.quadraticCurveTo(0.96, 1.24, 0.96, 0.88);
  hbShape.lineTo(0.96, 0);
  hbShape.closePath();
  const hbGeo = new THREE.ExtrudeGeometry(hbShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.055,
    bevelSegments: 5
  });
  const headboard = new THREE.Mesh(hbGeo, bedFrameMat);
  headboard.position.set(0, 0.12, -1.06);
  headboard.castShadow = true;
  bedGroup.add(headboard);

  // Thick rounded pillow-top mattress
  const mattress = new THREE.Mesh(
    new RoundedBoxGeometry(1.78, 0.28, 1.94, 1, 0.10),
    new THREE.MeshStandardMaterial({ color: 0xfbf7f2, roughness: 0.72 })
  );
  mattress.position.y = 0.45;
  mattress.receiveShadow = true;
  mattress.userData.interact = "bed";
  bedGroup.add(mattress);

  // Sculpted puffed diamond-quilted duvet with soft rolled cuff!
  const duvetTex = makeQuiltTexture("#f28bbf", "#fbcfe8");
  const duvetMat = new THREE.MeshStandardMaterial({ map: duvetTex, roughness: 0.74 });
  const duvet = new THREE.Mesh(new RoundedBoxGeometry(1.88, 0.28, 1.38, 1, 0.12), duvetMat);
  duvet.position.set(0, 0.56, 0.32);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  duvet.userData.interact = "bed";
  bedGroup.add(duvet);

  // Soft folded white duvet turn-down cuff
  const cuff = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 1.66, 10, 18),
    new THREE.MeshStandardMaterial({ color: 0xfff7fa, roughness: 0.65 })
  );
  cuff.rotation.z = Math.PI / 2;
  cuff.position.set(0, 0.64, -0.32);
  cuff.castShadow = true;
  bedGroup.add(cuff);

  // 2 plump squished pillows with cozy soft tilt
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  for (const px of [-0.42, 0.42]) {
    const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), pillowMat);
    pillow.scale.set(1.06, 0.48, 0.72);
    pillow.position.set(px, 0.68, -0.64);
    pillow.rotation.x = 0.22;
    pillow.castShadow = true;
    bedGroup.add(pillow);
  }
  bedRoomGroup.add(bedGroup);

  // Rounded Nightstand + Lathe-turned Ceramic Bedside Lamp
  const nightGroup = new THREE.Group();
  nightGroup.position.set(1.42, 0.04, -1.65);
  addContactShadow(bedRoomGroup, 1.42, -1.65, 0.96, 0.96, shadowTex);

  const nsBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.74, 0.62, 0.68, 1, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xe8d5f5, roughness: 0.5 })
  );
  nsBody.position.y = 0.37;
  nsBody.castShadow = true;
  nightGroup.add(nsBody);

  for (const dy of [0.24, 0.48]) {
    const drawer = new THREE.Mesh(
      new RoundedBoxGeometry(0.58, 0.19, 0.06, 1, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xf5e9ff, roughness: 0.45 })
    );
    drawer.position.set(0, dy, 0.33);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), brassMat);
    knob.position.set(0, dy, 0.38);
    nightGroup.add(drawer, knob);
  }

  // Sculpted ceramic table lamp (LatheGeometry base + soft pleated shade)
  const lampBaseGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.13, 0.0),
      new THREE.Vector2(0.16, 0.12),
      new THREE.Vector2(0.10, 0.24),
      new THREE.Vector2(0.04, 0.30)
    ],
    20
  );
  const lampBase = new THREE.Mesh(lampBaseGeo, new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.25 }));
  lampBase.position.y = 0.68;
  lampBase.castShadow = true;

  const bedsideLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffb44d,
    emissiveIntensity: 0.42,
    roughness: 0.35
  });
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.28, 24, 1, false), bedsideLampBulbMat);
  lampShade.position.y = 1.06;
  lampShade.castShadow = true;
  nightGroup.add(lampBase, lampShade);

  const bedsideLampLight = new THREE.PointLight(0xffb44d, 0.35, 7.5);
  bedsideLampLight.position.set(0, 1.04, 0.1);
  nightGroup.add(bedsideLampLight);
  bedRoomGroup.add(nightGroup);

  // ========================================================
  // ROOM 4: HERNA (PLAYROOM) — (2.45, 0, -2.45)
  // ========================================================
  const playGroup = new THREE.Group();
  playGroup.position.set(2.45, 0, -2.45);
  root.add(playGroup);

  // Soft multi-ring plush pastel play rug
  const rugRings: [number, string, string][] = [
    [1.62, "#f3e59e", "#e6d475"],
    [1.16, "#f2c6da", "#e5a3c4"],
    [0.66, "#bee0ee", "#9ec9df"]
  ];
  rugRings.forEach(([r, c1, c2], idx) => {
    const tex = makeFabricTexture(c1, c2);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r + 0.03, 0.036, 44),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 })
    );
    ring.position.set(-0.05, 0.052 + idx * 0.008, 0.35);
    ring.receiveShadow = true;
    playGroup.add(ring);
  });

  // Fuzzy Plush Teddy Bear
  const plushieGroup = new THREE.Group();
  plushieGroup.position.set(-1.62, 0.04, -0.7);
  plushieGroup.rotation.y = 0.55;
  addContactShadow(playGroup, -1.62, -0.7, 1.02, 1.02, shadowTex);

  const bearTex = makeFabricTexture("#d99b66", "#c2804a");
  const bearMat = new THREE.MeshStandardMaterial({ map: bearTex, roughness: 0.86 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xfde8cc, roughness: 0.72 });

  const bearBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bearMat);
  bearBody.scale.set(1, 1.12, 0.92);
  bearBody.position.y = 0.36;
  bearBody.castShadow = true;
  bearBody.userData.interact = "plushie";

  const bearHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), bearMat);
  bearHead.position.y = 0.80;
  bearHead.castShadow = true;
  bearHead.userData.interact = "plushie";

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.10, 14, 12), snoutMat);
  snout.scale.set(1.12, 0.84, 0.8);
  snout.position.set(0, 0.76, 0.22);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), new THREE.MeshStandardMaterial({ color: 0x3b1f0f, roughness: 0.25 }));
  nose.position.set(0, 0.79, 0.295);

  const bearBow = new THREE.Mesh(
    new RoundedBoxGeometry(0.17, 0.08, 0.06, 1, 0.025),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
  );
  bearBow.position.set(0, 0.56, 0.27);
  plushieGroup.add(bearBody, bearHead, snout, nose, bearBow);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.10, 14, 12), bearMat);
    ear.position.set(s * 0.21, 1.00, -0.02);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), new THREE.MeshStandardMaterial({ color: 0x1a0f18, roughness: 0.1 }));
    eye.position.set(s * 0.10, 0.85, 0.23);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.18, 8, 12), bearMat);
    arm.position.set(s * 0.30, 0.44, 0.09);
    arm.rotation.z = s * 0.5;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.15, 8, 12), bearMat);
    leg.position.set(s * 0.15, 0.14, 0.22);
    leg.rotation.x = Math.PI / 2;
    plushieGroup.add(ear, eye, arm, leg);
  }
  playGroup.add(plushieGroup);

  // SCULPTED RETRO PASTEL-PINK RADIO (Chunky RoundedBoxGeometry, Carry Handle, Woven Speaker Grilles, Amber Dial!)
  const radioGroup = new THREE.Group();
  radioGroup.position.set(1.48, 0.04, -1.25);
  radioGroup.rotation.y = -0.52;
  addContactShadow(playGroup, 1.48, -1.25, 1.25, 0.72, shadowTex);

  const radioBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.28
  });
  const radioBody = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.58, 0.38, 6, 0.12), radioBodyMat);
  radioBody.position.y = 0.31;
  radioBody.castShadow = true;
  radioBody.userData.interact = "radio";
  radioGroup.add(radioBody);

  // Soft cream front face inlay
  const radioFace = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.44, 0.04, 1, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfff5f8, roughness: 0.42 })
  );
  radioFace.position.set(0, 0.31, 0.185);
  radioGroup.add(radioFace);

  // Curved retro carry handle on top (TubeGeometry)
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 0.58, 0),
    new THREE.Vector3(-0.30, 0.74, 0),
    new THREE.Vector3(0.0, 0.77, 0),
    new THREE.Vector3(0.30, 0.74, 0),
    new THREE.Vector3(0.32, 0.58, 0)
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 22, 0.032, 12, false), silverMat);
  handle.castShadow = true;
  radioGroup.add(handle);

  // Recessed woven circular speakers + gold bezel rings
  const speakerGrilleTex = makeSpeakerGrilleTexture();
  const radioSpeakers: THREE.Mesh[] = [];
  for (const sx of [-0.24, 0.24]) {
    const sp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.04, 16),
      new THREE.MeshStandardMaterial({ map: speakerGrilleTex, roughness: 0.65 })
    );
    sp.rotation.x = Math.PI / 2;
    sp.position.set(sx, 0.33, 0.205);
    sp.userData.interact = "radio";
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.022, 12, 26), brassMat);
    ring.position.set(sx, 0.33, 0.215);
    radioGroup.add(sp, ring);
    radioSpeakers.push(sp);
  }

  // Glowing warm amber tuning dial window + tiny red needle
  const dialWindow = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.11, 0.03, 1, 0.025),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.65, roughness: 0.18 })
  );
  dialWindow.position.set(0, 0.17, 0.205);
  const dialNeedle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.008, 0.075, 4, 6),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  dialNeedle.position.set(0.04, 0.17, 0.222);
  radioGroup.add(dialWindow, dialNeedle);

  // Cute chrome rotary knobs + smooth telescoping antenna
  for (const kx of [-0.24, 0.24]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.045, 16), silverMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.15, 0.215);
    radioGroup.add(knob);
  }

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.80, 12), silverMat);
  antenna.position.set(-0.36, 0.90, -0.06);
  antenna.rotation.z = 0.20;
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), brassMat);
  antTip.position.set(-0.44, 1.29, -0.06);
  radioGroup.add(antenna, antTip);
  playGroup.add(radioGroup);

  // SLEEK VINTAGE CHIBI TOY CAR (ExtrudeGeometry curved silhouette with generous bevels + torus rubber tires!)
  const toyCarGroup = new THREE.Group();
  toyCarGroup.position.set(1.2, 0.04, 1.15);
  toyCarGroup.rotation.y = -0.65;

  const carShape = new THREE.Shape();
  carShape.moveTo(-0.42, 0.08);
  carShape.quadraticCurveTo(-0.46, 0.26, -0.26, 0.30);
  carShape.quadraticCurveTo(-0.14, 0.50, 0.06, 0.50);
  carShape.quadraticCurveTo(0.24, 0.50, 0.30, 0.30);
  carShape.quadraticCurveTo(0.46, 0.27, 0.44, 0.08);
  carShape.closePath();

  const carBodyGeo = new THREE.ExtrudeGeometry(carShape, {
    depth: 0.40,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.065,
    bevelSegments: 5
  });
  carBodyGeo.translate(0, 0, -0.20);
  const carBody = new THREE.Mesh(
    carBodyGeo,
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 })
  );
  carBody.castShadow = true;
  carBody.userData.interact = "toycar";
  toyCarGroup.add(carBody);

  // Glossy curved cream windshield bubble
  const carCabin = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.1 })
  );
  carCabin.scale.set(1.2, 0.82, 0.95);
  carCabin.position.set(0.02, 0.39, 0);
  toyCarGroup.add(carCabin);

  // Cute round glowing headlights + chrome bumper
  const headLightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.5 });
  for (const hz of [-0.14, 0.14]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), headLightMat);
    hl.position.set(0.47, 0.20, hz);
    toyCarGroup.add(hl);
  }
  const bumper = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.34, 6, 10), silverMat);
  bumper.rotation.x = Math.PI / 2;
  bumper.position.set(0.48, 0.12, 0);
  toyCarGroup.add(bumper);

  // 4 smooth torus rubber tires with pastel hubcaps!
  const toyCarWheels: THREE.Mesh[] = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x262938, roughness: 0.78 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3, metalness: 0.2 });
  for (const wx of [-0.26, 0.26]) {
    for (const wz of [-0.28, 0.28]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.045, 12, 20), tireMat);
      wheel.position.set(wx, 0.125, wz);
      wheel.castShadow = true;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), hubMat);
      hub.scale.set(1, 1, 0.45);
      wheel.add(hub);
      toyCarGroup.add(wheel);
      toyCarWheels.push(wheel);
    }
  }
  playGroup.add(toyCarGroup);

  const playPlant = buildPottedPlant(0xc084fc);
  playPlant.position.set(-1.72, 0.04, 1.38);
  playGroup.add(playPlant);

  // ========================================================
  // ROOM 5: ŠATNÍK (WALK-IN WARDROBE BOUTIQUE) — (-7.4, 0, -2.45)
  // ========================================================
  const wardrobeGroup = new THREE.Group();
  wardrobeGroup.position.set(-7.4, 0, -2.45);
  root.add(wardrobeGroup);

  const wardRugTex = makeFabricTexture("#f7c8dc", "#e89ec0");
  const wardRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.48, 0.036, 16),
    new THREE.MeshStandardMaterial({ map: wardRugTex, roughness: 0.88 })
  );
  wardRug.scale.set(1.18, 1, 0.86);
  wardRug.position.set(0.05, 0.052, 0.25);
  wardRug.receiveShadow = true;
  wardrobeGroup.add(wardRug);

  // Rounded Hollywood Vanity Desk & Arched Mirror with Fairy Bulbs!
  const vanityGroup = new THREE.Group();
  vanityGroup.position.set(0, 0.04, -1.85);
  addContactShadow(wardrobeGroup, 0, -1.85, 2.0, 0.9, shadowTex);

  const vanityMat = new THREE.MeshStandardMaterial({ color: 0xfef4f8, roughness: 0.34 });
  const vanityDesk = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.14, 0.68, 1, 0.05), vanityMat);
  vanityDesk.position.y = 0.72;
  vanityDesk.castShadow = true;
  vanityDesk.userData.interact = "vanity";
  vanityGroup.add(vanityDesk);

  for (const vx of [-0.74, 0.74]) {
    for (const vz of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.72, 12), brassMat);
      leg.position.set(vx, 0.36, vz);
      leg.castShadow = true;
      vanityGroup.add(leg);
    }
  }

  // Smooth rounded oval mirror frame + reflective glass + glowing fairy bulbs
  const mirrorFrame = new THREE.Mesh(
    new RoundedBoxGeometry(1.24, 1.12, 0.09, 1, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xf6c959, metalness: 0.65, roughness: 0.26 })
  );
  mirrorFrame.position.set(0, 1.35, -0.22);
  mirrorFrame.castShadow = true;
  mirrorFrame.userData.interact = "vanity";
  const mirrorGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 32),
    new THREE.MeshStandardMaterial({ color: 0xe8f4fc, metalness: 0.85, roughness: 0.08 })
  );
  mirrorGlass.scale.set(1.12, 1.0, 1);
  mirrorGlass.position.set(0, 1.35, -0.17);
  mirrorGlass.userData.interact = "vanity";
  vanityGroup.add(mirrorFrame, mirrorGlass);

  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 0.9 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), bulbMat);
    bulb.position.set(Math.cos(a) * 0.56, 1.35 + Math.sin(a) * 0.48, -0.16);
    vanityGroup.add(bulb);
  }
  wardrobeGroup.add(vanityGroup);

  // Curved Wooden Boutique Garment Rack (TubeGeometry arch) with 4 Mini Pleated Dresses!
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-1.7, 0.04, -0.05);
  rackGroup.rotation.y = Math.PI / 2;
  addContactShadow(wardrobeGroup, -1.7, -0.05, 0.85, 2.25, shadowTex);

  const rackArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.96, 0.08, 0),
    new THREE.Vector3(-0.94, 1.48, 0),
    new THREE.Vector3(-0.82, 1.62, 0),
    new THREE.Vector3(0.82, 1.62, 0),
    new THREE.Vector3(0.94, 1.48, 0),
    new THREE.Vector3(0.96, 0.08, 0)
  ]);
  const rackArch = new THREE.Mesh(new THREE.TubeGeometry(rackArchCurve, 32, 0.042, 12, false), tableWoodMat);
  rackArch.castShadow = true;
  rackGroup.add(rackArch);

  for (const sx of [-0.96, 0.96]) {
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.46, 8, 12), tableWoodMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(sx, 0.05, 0);
    rackGroup.add(foot);
  }

  // 4 sculpted mini pleated dresses on hangers!
  const miniDressGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.14, 0.24),
      new THREE.Vector2(0.10, 0.42),
      new THREE.Vector2(0.07, 0.56)
    ],
    20
  );
  const dressCols = [0xfdf2f8, 0x7be0d0, 0xf97316, 0x7c3aed];
  dressCols.forEach((col, i) => {
    const dx = -0.60 + i * 0.40;
    const dress = new THREE.Mesh(
      miniDressGeo,
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })
    );
    dress.position.set(dx, 0.94, 0);
    dress.castShadow = true;
    dress.userData.interact = "vanity";
    const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 14, Math.PI), brassMat);
    hanger.position.set(dx, 1.56, 0);
    rackGroup.add(dress, hanger);
  });
  wardrobeGroup.add(rackGroup);

  // Rounded Accessory Display Shelf
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(1.6, 0.04, -1.85);
  const shelfBack = new THREE.Mesh(new RoundedBoxGeometry(0.86, 1.38, 0.42, 1, 0.08), vanityMat);
  shelfBack.position.y = 0.69;
  shelfBack.castShadow = true;
  shelfGroup.add(shelfBack);
  const hatCols = [0xfacc15, 0xf472b6, 0x60a5fa];
  hatCols.forEach((c, idx) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
    orb.position.set(-0.2 + idx * 0.2, 1.48, 0);
    orb.castShadow = true;
    shelfGroup.add(orb);
  });
  wardrobeGroup.add(shelfGroup);

  // Plush Tufted Velvet Dressing Pouf!
  const poufGroup = new THREE.Group();
  poufGroup.position.set(1.4, 0.04, 1.4);
  const poufMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.72 });
  const poufBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), poufMat);
  poufBody.scale.set(1, 0.62, 1);
  poufBody.position.y = 0.26;
  poufBody.castShadow = true;
  poufBody.userData.interact = "vanity";
  const poufBase = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 10, 28), brassMat);
  poufBase.rotation.x = Math.PI / 2;
  poufBase.position.y = 0.05;
  const poufButton = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), brassMat);
  poufButton.position.y = 0.54;
  poufGroup.add(poufBody, poufBase, poufButton);
  wardrobeGroup.add(poufGroup);

  // ========================================================
  // ROOM 6: OBŘÍ BAZÉN PRO AXOLOTLÍKA (GIANT POOL RIGHT NEXT TO BATHROOM!) — (-7.4, 0, 2.45)
  // ========================================================
  const poolGroup = new THREE.Group();
  poolGroup.position.set(-7.4, 0, 2.45);
  root.add(poolGroup);

  const copingMat = new THREE.MeshStandardMaterial({ color: 0xf7f1eb, roughness: 0.28 });
  const poolAccentMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.24 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xbfe9ff, roughness: 0.25 });

  // Giant sculpted pastel pool basin centered at local (-0.35, 0, 0) -> world (-7.75, 0, 2.45), size 3.48 x 3.56!
  const copN = new THREE.Mesh(new RoundedBoxGeometry(3.48, 0.20, 0.28, 1, 0.06), copingMat);
  copN.position.set(-0.35, 0.10, -1.78);
  const copS = new THREE.Mesh(new RoundedBoxGeometry(3.48, 0.20, 0.28, 1, 0.06), copingMat);
  copS.position.set(-0.35, 0.10, 1.78);
  const copW = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.20, 3.56, 1, 0.06), copingMat);
  copW.position.set(-1.95, 0.10, 0);
  const copE = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.20, 3.56, 1, 0.06), copingMat);
  copE.position.set(1.25, 0.10, 0);
  for (const rim of [copN, copS, copW, copE]) {
    rim.castShadow = true;
    rim.receiveShadow = true;
    rim.userData.interact = "pool";
  }
  poolGroup.add(copN, copS, copW, copE);

  // Pastel sky-blue inner tile border trim
  const trimN = new THREE.Mesh(new RoundedBoxGeometry(3.04, 0.08, 0.09, 1, 0.03), poolAccentMat);
  trimN.position.set(-0.35, 0.18, -1.62);
  const trimS = new THREE.Mesh(new RoundedBoxGeometry(3.04, 0.08, 0.09, 1, 0.03), poolAccentMat);
  trimS.position.set(-0.35, 0.18, 1.62);
  poolGroup.add(trimN, trimS);

  // Deep crystal-clear turquoise pool bed
  const poolBed = new THREE.Mesh(
    new THREE.PlaneGeometry(3.02, 3.36),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.15, roughness: 0.32 })
  );
  poolBed.rotation.x = -Math.PI / 2;
  poolBed.position.set(-0.35, 0.055, 0);
  poolBed.userData.interact = "pool";
  poolGroup.add(poolBed);

  // Shimmering animated crystal-clear turquoise water surface
  const poolWaterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 3.34, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.28,
      roughness: 0.06,
      transparent: true,
      opacity: 0.78
    })
  );
  poolWaterMesh.rotation.x = -Math.PI / 2;
  poolWaterMesh.position.set(-0.35, 0.16, 0);
  poolWaterMesh.userData.interact = "pool";
  poolWaterMesh.userData.noContour = true;
  poolGroup.add(poolWaterMesh);

  // Cute pastel rounded steps leading into the giant pool on the east side (facing Bathroom fish door!)
  for (let si = 0; si < 3; si++) {
    const step = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.09, 1.15 - si * 0.12, 1, 0.035),
      stepMat
    );
    step.position.set(1.04 - si * 0.22, 0.14 - si * 0.03, 0);
    step.userData.interact = "pool";
    poolGroup.add(step);
  }

  // Smooth curved chrome pool handrails by the steps
  for (const lz of [-0.46, 0.46]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.88, 0.12, lz),
      new THREE.Vector3(0.88, 0.74, lz),
      new THREE.Vector3(1.18, 0.80, lz),
      new THREE.Vector3(1.36, 0.12, lz)
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.028, 8, false), silverMat);
    rail.castShadow = true;
    poolGroup.add(rail);
  }

  // Cute floating yellow rubber duck in the Giant Pool!
  const poolDuckGroup = new THREE.Group();
  poolDuckGroup.position.set(-0.98, 0.23, -0.82);
  const pDuckBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), duckMat);
  pDuckBody.scale.set(1.24, 0.86, 0.96);
  pDuckBody.castShadow = true;
  pDuckBody.userData.interact = "pool";
  const pDuckHead = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), duckMat);
  pDuckHead.position.set(0.15, 0.18, 0);
  pDuckHead.userData.interact = "pool";
  const pDuckBeak = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.28 })
  );
  pDuckBeak.rotation.z = -Math.PI / 2;
  pDuckBeak.position.set(0.30, 0.17, 0);
  const pDuckEyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b });
  for (const ez of [-0.075, 0.075]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), pDuckEyeMat);
    eye.position.set(0.24, 0.22, ez);
    poolDuckGroup.add(eye);
  }
  poolDuckGroup.add(pDuckBody, pDuckHead, pDuckBeak);
  poolGroup.add(poolDuckGroup);

  // Glossy Inflatable Pink & Yellow Donut Pool Float Ring
  const floatieGroup = new THREE.Group();
  floatieGroup.position.set(-0.85, 0.24, 0.88);
  const floatieRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.16, 14, 28),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.16 })
  );
  floatieRing.rotation.x = Math.PI / 2;
  floatieRing.castShadow = true;
  floatieRing.userData.interact = "pool";
  const floatieStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.164, 12, 28, Math.PI * 0.65),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.18 })
  );
  floatieStripe.rotation.x = Math.PI / 2;
  floatieGroup.add(floatieRing, floatieStripe);
  poolGroup.add(floatieGroup);

  // Plump Pastel Beach Ball
  const beachBallMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.30, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.14 })
  );
  beachBallMesh.position.set(0.32, 0.30, -0.92);
  beachBallMesh.castShadow = true;
  beachBallMesh.userData.interact = "pool";
  const ballStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.295, 0.045, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18 })
  );
  beachBallMesh.add(ballStripe);
  poolGroup.add(beachBallMesh);

  // Playful translucent pastel bubbles around the Giant Pool rim!
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity: 0.62
  });
  const bubbleSpots: [number, number, number, number][] = [
    [-1.45, 0.38, -1.32, 0.14],
    [-1.22, 0.56, -1.48, 0.09],
    [0.72, 0.42, 1.38, 0.13],
    [0.95, 0.62, 1.24, 0.08],
    [-0.15, 0.34, 1.44, 0.11],
    [0.65, 0.46, -1.42, 0.10]
  ];
  for (const [bx, by, bz, br] of bubbleSpots) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), bubbleMat);
    b.position.set(bx, by, bz);
    b.userData.noContour = true;
    b.userData.interact = "pool";
    poolGroup.add(b);
  }

  const poolPalm = buildPottedPlant(0x38bdf8);
  poolPalm.position.set(1.72, 0.04, -1.78);
  poolGroup.add(poolPalm);

  // ========================================================
  // ROOM 7: TERASA A ZAHRADA (TERRACE & GARDEN) — (7.55, 0, 2.45)
  // ========================================================
  const gardenGroup = new THREE.Group();
  gardenGroup.position.set(7.55, 0, 2.45);
  root.add(gardenGroup);

  // Rounded Cream Picket Fence (CapsuleGeometry pickets & rounded rails!)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf7efe5, roughness: 0.55 });
  for (let i = 0; i < 10; i++) {
    const px = -2.2 + i * 0.48;
    const pBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.58, 6, 10), fenceMat);
    pBack.position.set(px, 0.34, -2.35);
    pBack.castShadow = true;
    pBack.visible = i < 1 || i > 4; // wide garden gate out to the road & Town
    const pFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.58, 6, 10), fenceMat);
    pFront.position.set(px, 0.34, 2.35);
    pFront.castShadow = true;
    gardenGroup.add(pBack, pFront);
  }
  for (let i = 0; i < 10; i++) {
    const pz = -2.15 + i * 0.48;
    const pRight = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.58, 6, 10), fenceMat);
    pRight.position.set(2.45, 0.34, pz);
    pRight.castShadow = true;
    gardenGroup.add(pRight);
  }
  for (const ry of [0.22, 0.50]) {
    const rBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 2.72, 6, 10), fenceMat);
    rBack.rotation.z = Math.PI / 2;
    rBack.position.set(1.09, ry, -2.35);
    const rBackL = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.4, 6, 10), fenceMat);
    rBackL.rotation.z = Math.PI / 2;
    rBackL.position.set(-2.04, ry, -2.35);
    gardenGroup.add(rBackL);
    const rFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 4.7, 6, 10), fenceMat);
    rFront.rotation.z = Math.PI / 2;
    rFront.position.set(0.1, ry, 2.35);
    const rRight = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 4.6, 6, 10), fenceMat);
    rRight.rotation.x = Math.PI / 2;
    rRight.position.set(2.45, ry, 0);
    gardenGroup.add(rBack, rFront, rRight);
  }

  // SCULPTED ROUNDED TIMBER-LOG SANDBOX (Pískoviště)
  const sandboxGroup = new THREE.Group();
  sandboxGroup.position.set(-0.1, 0.04, 1.2);
  addContactShadow(gardenGroup, -0.1, 1.2, 2.1, 1.75, shadowTex);

  const timberMat = new THREE.MeshStandardMaterial({ color: 0xd49a62, roughness: 0.65 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xf5d696, roughness: 0.92 });

  // Rounded timber-log sandbox border
  for (const sz of [-0.74, 0.74]) {
    const log = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.76, 8, 14), timberMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.11, sz);
    log.castShadow = true;
    log.userData.interact = "sandbox";
    sandboxGroup.add(log);
  }
  for (const sx of [-0.92, 0.92]) {
    const log = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.38, 8, 14), timberMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(sx, 0.11, 0);
    log.castShadow = true;
    log.userData.interact = "sandbox";
    sandboxGroup.add(log);
  }

  // Soft sculpted sand base + undulating sand mounds!
  const sandBed = new THREE.Mesh(new RoundedBoxGeometry(1.74, 0.14, 1.38, 1, 0.05), sandMat);
  sandBed.position.y = 0.08;
  sandBed.receiveShadow = true;
  sandBed.userData.interact = "sandbox";
  sandboxGroup.add(sandBed);

  for (const [mx, mz, mr] of [[-0.42, 0.15, 0.34], [0.35, -0.18, 0.30], [0.05, 0.25, 0.26]]) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(mr, 16, 12), sandMat);
    mound.scale.set(1.2, 0.32, 1.1);
    mound.position.set(mx, 0.14, mz);
    mound.receiveShadow = true;
    sandboxGroup.add(mound);
  }

  // Cute rounded pink toy bucket + curved handle + yellow shovel + mini sandcastle!
  const bucketGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.10, 0.0),
      new THREE.Vector2(0.14, 0.22),
      new THREE.Vector2(0.15, 0.25),
      new THREE.Vector2(0.13, 0.25)
    ],
    20
  );
  const bucket = new THREE.Mesh(bucketGeo, new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.28 }));
  bucket.position.set(-0.55, 0.15, -0.35);
  bucket.castShadow = true;
  const bucketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 8, 16, Math.PI), silverMat);
  bucketHandle.position.set(-0.55, 0.38, -0.35);
  sandboxGroup.add(bucket, bucketHandle);

  const shovel = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.28, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
  );
  shovel.position.set(-0.34, 0.22, -0.25);
  shovel.rotation.z = -0.5;
  sandboxGroup.add(shovel);

  const castleTower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.26, 16), sandMat);
  castleTower.position.set(0.48, 0.26, 0.22);
  castleTower.castShadow = true;
  const castleRoof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.16, 16), sandMat);
  castleRoof.position.set(0.48, 0.46, 0.22);
  const castleFlagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), fenceMat);
  castleFlagPole.position.set(0.48, 0.58, 0.22);
  const castleFlag = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.08, 0.02, 1, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e })
  );
  castleFlag.position.set(0.55, 0.63, 0.22);
  sandboxGroup.add(castleTower, castleRoof, castleFlagPole, castleFlag);
  gardenGroup.add(sandboxGroup);

  // CHARMING ROUNDED WOODEN PLAYHOUSE & CURVED PASTEL SLIDE (Prolézačka se skluzavkou)
  const slideGroup = new THREE.Group();
  slideGroup.position.set(1.2, 0.04, -1.1);
  addContactShadow(gardenGroup, 1.2, -1.1, 2.5, 1.7, shadowTex);

  const playWoodMat = new THREE.MeshStandardMaterial({ color: 0xdca468, roughness: 0.56 });
  const slidePinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.16 });
  const roofMintMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.4 });

  // 4 rounded timber posts + rounded elevated platform
  for (const px of [-0.52, 0.52]) {
    for (const pz of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 1.98, 14), playWoodMat);
      post.position.set(px, 0.99, pz);
      post.castShadow = true;
      slideGroup.add(post);
    }
  }
  const platform = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.14, 1.16, 1, 0.05), playWoodMat);
  platform.position.set(0, 0.96, 0);
  platform.castShadow = true;
  platform.receiveShadow = true;
  platform.userData.interact = "slide";
  slideGroup.add(platform);

  // Charming curved gable playhouse roof (ExtrudeGeometry with soft curved eaves!)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.82, 0);
  roofShape.quadraticCurveTo(-0.42, 0.56, 0, 0.68);
  roofShape.quadraticCurveTo(0.42, 0.56, 0.82, 0);
  roofShape.lineTo(0.68, -0.06);
  roofShape.quadraticCurveTo(0.36, 0.42, 0, 0.52);
  roofShape.quadraticCurveTo(-0.36, 0.42, -0.68, -0.06);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 4
  });
  roofGeo.translate(0, 0, -0.66);
  const roof = new THREE.Mesh(roofGeo, roofMintMat);
  roof.position.set(0, 1.88, 0);
  roof.castShadow = true;
  slideGroup.add(roof);

  // Little yellow pennant flag on top!
  const topPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 10), fenceMat);
  topPole.position.set(0, 2.66, 0);
  const topFlag = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.14, 0.025, 1, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
  );
  topFlag.position.set(0.12, 2.74, 0);
  slideGroup.add(topPole, topFlag);

  // Rounded ladder rungs
  for (let r = 0; r < 4; r++) {
    const rung = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.46, 6, 10), playWoodMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(0.56, 0.24 + r * 0.22, 0);
    slideGroup.add(rung);
  }

  // Smooth S-curved pastel pink slide chute (ExtrudeGeometry matching the exact rail curve!)
  const slideProfile = new THREE.Shape();
  slideProfile.moveTo(-0.56, 0.95);
  slideProfile.bezierCurveTo(-0.96, 0.66, -1.32, 0.24, -1.72, 0.10);
  slideProfile.lineTo(-1.72, 0.03);
  slideProfile.bezierCurveTo(-1.32, 0.17, -0.96, 0.59, -0.56, 0.88);
  slideProfile.closePath();

  const chuteGeo = new THREE.ExtrudeGeometry(slideProfile, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3
  });
  chuteGeo.translate(0, 0, -0.27);
  const chute = new THREE.Mesh(chuteGeo, slidePinkMat);
  chute.castShadow = true;
  chute.userData.interact = "slide";
  slideGroup.add(chute);

  for (const rz of [-0.28, 0.28]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 1.06, rz),
      new THREE.Vector3(-0.98, 0.76, rz),
      new THREE.Vector3(-1.38, 0.38, rz),
      new THREE.Vector3(-1.72, 0.22, rz)
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.036, 10, false), slidePinkMat);
    rail.castShadow = true;
    slideGroup.add(rail);
  }
  gardenGroup.add(slideGroup);

  // Lush Layered 3D Garden Bushes, Flowers & Smooth Stepping Stones!
  const bushMat1 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72 });
  const bushMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.76 });
  const bushSpots: [number, number][] = [[0.45, -1.95], [2.05, 1.85], [-1.55, 1.95]];
  for (const [bx, bz] of bushSpots) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0.04, bz);
    const puffs: [number, number, number, number][] = [
      [0, 0.26, 0, 0.32], [-0.22, 0.20, 0.10, 0.24], [0.22, 0.21, -0.08, 0.25]
    ];
    puffs.forEach(([px, py, pz, r], idx) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), idx === 0 ? bushMat1 : bushMat2);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      bGroup.add(puff);
    });
    gardenGroup.add(bGroup);
  }

  const flowerCols = [0xf472b6, 0xfacc15, 0x60a5fa, 0xc084fc, 0xfb7185];
  const flowerSpots: [number, number][] = [
    [-0.1, -1.9], [0.3, -1.95], [1.95, 1.2], [2.05, 0.65], [-1.2, 1.88], [1.4, 1.92]
  ];
  flowerSpots.forEach(([fx, fz], i) => {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e })
    );
    stem.position.set(fx, 0.16, fz);
    const petal = new THREE.Mesh(
      new THREE.SphereGeometry(0.10, 12, 10),
      new THREE.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], roughness: 0.4 })
    );
    petal.scale.set(1.2, 0.65, 1.2);
    petal.position.set(fx, 0.30, fz);
    gardenGroup.add(stem, petal);
  });

  for (let i = 0; i < 3; i++) {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
    );
    stone.position.set(-0.6 + i * 0.56, 0.05, -0.15 + (i % 2) * 0.14);
    stone.receiveShadow = true;
    gardenGroup.add(stone);
  }

  // ========================================================
  // LUSH 3D GARDEN EXPANSION: SCULPTED TREES, ROLLING HILLS, POND, BENCH & 3D FLOWERS!
  // ========================================================
  const buildSculptedTree = (
    style: "oak" | "blossom" | "apple" | "cypress",
    sc = 1.0
  ): THREE.Group => {
    const tg = new THREE.Group();
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 });

    // Tapered organic trunk with subtle root flare (LatheGeometry)
    const trunkH = style === "cypress" ? 1.55 : 1.75;
    const trunkProfile = [
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.17, 0.25),
      new THREE.Vector2(0.13, trunkH * 0.65),
      new THREE.Vector2(0.10, trunkH)
    ];
    const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkProfile, 16), barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    // 2 cute angled wooden branches
    if (style !== "cypress") {
      for (const s of [-1, 1]) {
        const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.55, 6, 10), barkMat);
        br.position.set(s * 0.22, trunkH * 0.72, s * 0.08);
        br.rotation.z = -s * 0.65;
        br.castShadow = true;
        tg.add(br);
      }
    }

    // Layered multi-puff sculpted canopy
    const palette =
      style === "blossom"
        ? [0xf9a8d4, 0xfbcfe8, 0xf472b6]
        : style === "apple"
          ? [0x4ade80, 0x22c55e, 0x65a30d]
          : style === "cypress"
            ? [0x16a34a, 0x15803d, 0x22c55e]
            : [0x34d399, 0x22c55e, 0x16a34a];
    const mats = palette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.74 }));

    if (style === "cypress") {
      const tiers: [number, number, number][] = [
        [1.15, 0.58, 0.95], [1.85, 0.48, 0.95], [2.45, 0.36, 0.95], [2.95, 0.22, 0.95]
      ];
      tiers.forEach(([y, r, sy], i) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mats[i % mats.length]);
        puff.scale.set(1, sy, 1);
        puff.position.set(0, y, 0);
        puff.castShadow = true;
        tg.add(puff);
      });
    } else {
      const puffs: [number, number, number, number][] = [
        [0, trunkH + 0.58, 0, 0.76],
        [-0.58, trunkH + 0.30, 0.18, 0.56],
        [0.58, trunkH + 0.32, -0.14, 0.58],
        [0.08, trunkH + 0.28, 0.54, 0.54],
        [-0.12, trunkH + 0.30, -0.52, 0.55],
        [0.24, trunkH + 0.88, 0.12, 0.48]
      ];
      puffs.forEach(([px, py, pz, r], i) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mats[i % mats.length]);
        puff.position.set(px, py, pz);
        puff.castShadow = true;
        tg.add(puff);
      });
    }

    // Tiny glossy red apples or pink blossom dots
    if (style === "apple" || style === "blossom") {
      const accentMat = new THREE.MeshStandardMaterial({
        color: style === "apple" ? 0xef4444 : 0xfff1f2,
        roughness: 0.22
      });
      const dots: [number, number, number][] = [
        [-0.45, trunkH + 0.35, 0.52], [0.48, trunkH + 0.42, 0.38],
        [0.05, trunkH + 0.15, 0.72], [-0.55, trunkH + 0.52, -0.18],
        [0.35, trunkH + 0.75, -0.35]
      ];
      for (const [dx, dy, dz] of dots) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), accentMat);
        d.position.set(dx, dy, dz);
        tg.add(d);
      }
    }

    tg.scale.setScalar(sc);
    return tg;
  };

  // Rolling 3D Green Hills & Deep Meadow Landscape Beyond the Picket Fence!
  const hillMat1 = new THREE.MeshStandardMaterial({ color: 0x6cc464, roughness: 0.88 });
  const hillMat2 = new THREE.MeshStandardMaterial({ color: 0x5ab85e, roughness: 0.9 });
  const hillMat3 = new THREE.MeshStandardMaterial({ color: 0x82d173, roughness: 0.86 });

  const meadowBase = new THREE.Mesh(new RoundedBoxGeometry(9.6, 0.56, 12.2, 1, 0.22), hillMat1);
  meadowBase.position.set(2.3, -0.32, -0.2);
  meadowBase.receiveShadow = true;
  meadowBase.userData.noContour = true;
  gardenGroup.add(meadowBase);

  const hills: [number, number, number, number, number, number][] = [
    [5.9, -0.15, -3.2, 3.2, 1.35, 2.8],
    [5.4, -0.15, 0.8, 2.9, 1.15, 3.1],
    [3.8, -0.15, 4.1, 3.0, 0.95, 2.2],
    [-1.4, -0.15, 4.4, 2.6, 0.85, 1.9]
  ];
  hills.forEach(([hx, hy, hz, rx, ry, rz], i) => {
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      i % 3 === 0 ? hillMat2 : i % 3 === 1 ? hillMat3 : hillMat1
    );
    hill.scale.set(rx, ry, rz);
    hill.position.set(hx, hy, hz);
    hill.receiveShadow = true;
    hill.userData.noContour = true;
    gardenGroup.add(hill);
  });

  // 7 Lush Sculpted 3D Trees framing the garden & rolling hills!
  const treeSpecs: [number, number, "oak" | "blossom" | "apple" | "cypress", number][] = [
    [3.6, -3.4, "oak", 1.15],
    [3.35, 1.45, "apple", 1.02],
    [4.65, -1.05, "cypress", 1.18],
    [3.85, 3.15, "oak", 0.98],
    [-2.45, 3.95, "blossom", 0.88],
    [4.95, -3.55, "oak", 1.25]
  ];
  for (const [tx, tz, style, sc] of treeSpecs) {
    const tree = buildSculptedTree(style, sc);
    tree.position.set(tx, 0.02, tz);
    gardenGroup.add(tree);
    addContactShadow(gardenGroup, tx, tz, 1.9 * sc, 1.9 * sc, shadowTex);
  }

  // Decorative Glistening Mini Garden Pond with River Stones & Pink Lotus!
  const pondGroup = new THREE.Group();
  pondGroup.position.set(3.45, 0.04, -0.35);
  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.85, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.16, roughness: 0.08 })
  );
  pondWater.scale.set(1.1, 1, 0.82);
  pondWater.userData.noContour = true;
  pondGroup.add(pondWater);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (i % 3) * 0.03, 12, 10), stoneMat);
    st.scale.set(1.15, 0.58, 0.95);
    st.position.set(Math.cos(a) * 0.96, 0.05, Math.sin(a) * 0.72);
    st.castShadow = true;
    pondGroup.add(st);
  }
  const lilyPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 })
  );
  lilyPad.position.set(-0.22, 0.04, 0.10);
  const lotus = new THREE.Mesh(
    new THREE.SphereGeometry(0.10, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
  );
  lotus.scale.set(1.2, 0.65, 1.2);
  lotus.position.set(-0.22, 0.09, 0.10);
  pondGroup.add(lilyPad, lotus);
  gardenGroup.add(pondGroup);

  // Cozy Wooden Garden Bench inside back-left garden edge
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-1.6, 0.04, -5.05); // moved inside the Shop by the west wall
  benchGroup.rotation.y = Math.PI / 2;
  const benchWood = new THREE.MeshStandardMaterial({ color: 0xc98a55, roughness: 0.62 });
  const benchSeat = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.09, 0.44, 1, 0.03), benchWood);
  benchSeat.position.y = 0.40;
  benchSeat.castShadow = true;
  const benchBack = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.34, 0.08, 1, 0.03), benchWood);
  benchBack.position.set(0, 0.66, -0.19);
  benchBack.rotation.x = -0.14;
  benchBack.castShadow = true;
  for (const bx of [-0.46, 0.46]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.40, 0.38, 1, 0.025), benchWood);
    leg.position.set(bx, 0.20, 0);
    leg.castShadow = true;
    benchGroup.add(leg);
  }
  benchGroup.add(benchSeat, benchBack);
  gardenGroup.add(benchGroup);
  addContactShadow(gardenGroup, -1.6, -5.05, 0.65, 1.35, shadowTex);

  // Rich 3D Multi-Petal Flower Beds (stems + 5 sculpted petals + sunny centers!)
  const richFlowers: [number, number, number][] = [
    [1.85, -1.95, 0xf472b6], [2.15, -1.75, 0xfacc15], [1.95, 1.55, 0x60a5fa],
    [2.10, 1.10, 0xc084fc], [0.45, -2.05, 0xfde047],
    [3.15, 0.55, 0xf472b6], [2.95, -1.55, 0x60a5fa], [0.65, 2.75, 0xfb7185]
  ];
  const stemMatG = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
  const centerMatG = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  for (const [fx, fz, fcol] of richFlowers) {
    const fg = new THREE.Group();
    fg.position.set(fx, 0.04, fz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 8), stemMatG);
    st.position.y = 0.13;
    const pMat = new THREE.MeshStandardMaterial({ color: fcol, roughness: 0.4 });
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      const pet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), pMat);
      pet.scale.set(1.2, 0.55, 0.9);
      pet.position.set(Math.cos(a) * 0.068, 0.27, Math.sin(a) * 0.068);
      fg.add(pet);
    }
    const cen = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), centerMatG);
    cen.position.y = 0.28;
    fg.add(st, cen);
    gardenGroup.add(fg);
  }

  // Extra winding stepping stones leading toward the garden bench & slide
  const extraStones: [number, number][] = [[0.35, -0.55]];
  for (const [sx, sz] of extraStones) {
    const st = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
    );
    st.position.set(sx, 0.05, sz);
    st.receiveShadow = true;
    gardenGroup.add(st);
  }

  // ========================================================
  // 6. 3D SKY PROPS (Fluffy Clouds, Sun, Moon, Stars & Motes)
  // ========================================================
  const sunGroup = new THREE.Group();
  sunGroup.position.set(-10, 11.5, -14);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.28 })
  );
  sunCore.userData.noContour = true;
  sunGlow.userData.noContour = true;
  sunGroup.add(sunCore, sunGlow);
  root.add(sunGroup);

  const moonGroup = new THREE.Group();
  moonGroup.position.set(9, 10.5, -14);
  const moonCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.72, roughness: 0.4 })
  );
  moonCore.userData.noContour = true;
  moonGroup.add(moonCore);
  moonGroup.visible = false;
  root.add(moonGroup);

  const starsGroup = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.2;
    const rad = 16 + (i % 7) * 2.5;
    const y = 7 + (i % 9) * 1.4;
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 + (i % 3) * 0.05, 0), starMat);
    st.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad - 4);
    st.userData.noContour = true;
    starsGroup.add(st);
  }
  starsGroup.visible = false;
  root.add(starsGroup);

  const cloudsGroup = new THREE.Group();
  const skyCloudMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f4, roughness: 0.9, transparent: true, opacity: 0.88 });
  const cloudSpots: [number, number, number, number][] = [
    [-11, 7.5, -10, 1.05], [10, 8.2, -11, 1.2], [2, 9.2, -14, 0.95], [-6, 8.0, 9, 0.9]
  ];
  for (const [cx, cy, cz, sc] of cloudSpots) {
    const c = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 1.0], [-0.85, -0.15, 0.1, 0.76], [0.85, -0.12, -0.05, 0.8], [0.25, 0.35, -0.15, 0.68]
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), skyCloudMat);
      m.position.set(px, py, pz);
      m.userData.noContour = true;
      c.add(m);
    }
    c.position.set(cx, cy, cz);
    c.scale.setScalar(sc);
    cloudsGroup.add(c);
  }
  root.add(cloudsGroup);

  const ambientMotes = new THREE.Group();
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), moteMat);
    m.position.set((Math.random() - 0.5) * 16, 0.6 + Math.random() * 2.6, (Math.random() - 0.5) * 14);
    m.userData.baseY = m.position.y;
    m.userData.phase = Math.random() * Math.PI * 2;
    m.userData.noContour = true;
    ambientMotes.add(m);
  }
  root.add(ambientMotes);

  return {
    root,
    walkableFloors,
    cutawayWalls,
    walkRects,
    obstacles,
    giftChest,
    waterMesh,
    poolWaterMesh,
    beachBallMesh,
    floatieGroup,
    poolDuckGroup,
    bedSpot: new THREE.Vector3(-2.4, 0.62, -3.45),
    bedApproachSpot: new THREE.Vector3(-2.4, 0.04, -1.75),
    tubSpot: new THREE.Vector3(-3.1, 0.42, 1.4),
    tubApproachSpot: new THREE.Vector3(-2.5, 0.04, 2.65),
    diningSpot: new THREE.Vector3(2.6, 0.04, 2.95),
    playSpot: new THREE.Vector3(2.45, 0.04, -2.1),
    wardrobeSpot: new THREE.Vector3(-7.35, 0.04, -2.2),
    poolDeckSpot: new THREE.Vector3(-5.65, 0.04, 2.45),
    poolSwimCenter: new THREE.Vector3(-7.75, 0.18, 2.45),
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


// ========================================================
// KUMBAL (cozy cubby behind the Playroom) + KITCHEN SOFA & LITTLE TV
// ========================================================
let tvChannel = 0;
let tvCanvas: HTMLCanvasElement | null = null;
let tvTexture: THREE.CanvasTexture | null = null;

function drawTv(): void {
  if (!tvCanvas || !tvTexture) return;
  const c = tvCanvas.getContext("2d");
  if (!c) return;
  const w = tvCanvas.width, h = tvCanvas.height;
  if (tvChannel === 0) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#fbcfe8"); g.addColorStop(1, "#99f6e4");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "#f9a8d4";
    c.beginPath(); c.ellipse(w / 2, h * 0.58, 52, 34, 0, 0, Math.PI * 2); c.fill();
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      c.fillStyle = "#f472b6";
      c.beginPath(); c.ellipse(w / 2 + sx * (54 + k * 4), h * 0.44 + k * 12, 14, 5, sx * (0.5 - k * 0.4), 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = "#1f2937";
    c.beginPath(); c.arc(w / 2 - 18, h * 0.54, 5, 0, Math.PI * 2); c.arc(w / 2 + 18, h * 0.54, 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#1f2937"; c.lineWidth = 3;
    c.beginPath(); c.arc(w / 2, h * 0.6, 10, 0.2, Math.PI - 0.2); c.stroke();
    c.font = "26px sans-serif"; c.fillText("💖", 22, 40); c.fillText("🫧", w - 52, 46); c.fillText("💖", w - 60, h - 20);
    c.fillStyle = "#be185d"; c.font = "bold 18px sans-serif"; c.textAlign = "center";
    c.fillText("Pořad pro axolotlíka", w / 2, h - 12); c.textAlign = "left";
  } else {
    c.fillStyle = "#312e81"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fde68a";
    for (let k = 0; k < 18; k++) { c.fillRect((k * 53) % w, (k * 37) % (h - 40), 3, 3); }
    c.font = "40px sans-serif"; c.fillText("🚀", 30, 90); c.fillText("🦄", w - 90, 80); c.fillText("🌈", w / 2 - 22, 70);
    c.fillStyle = "#facc15"; c.font = "bold 22px sans-serif"; c.textAlign = "center";
    c.fillText("Pořad pro tebe!", w / 2, h - 34);
    c.fillStyle = "#a5f3fc"; c.font = "14px sans-serif";
    c.fillText("dobrodružství ve hvězdách ✨", w / 2, h - 12); c.textAlign = "left";
  }
  tvTexture.needsUpdate = true;
}

/** Switches the kitchen TV between the axolotl show (0) and the kid show (1). */
export function toggleTvChannel(): number {
  tvChannel = tvChannel === 0 ? 1 : 0;
  drawTv();
  return tvChannel;
}

let mirrorState: { emptyTex: THREE.Texture; togetherTex: THREE.Texture; showing: boolean; glass: THREE.Mesh | null } | null = null;
const MIRROR_POS = new THREE.Vector3(-4.25, 0, 0.16);
let mirrorTapTimer = 0;
/** Mirror is empty glass unless the axolotl is close (or it was just tapped). */
export function updateMirror(axoPos: THREE.Vector3, dt: number): void {
  if (!mirrorState || !mirrorState.glass) return;
  mirrorTapTimer = Math.max(0, mirrorTapTimer - dt);
  const near = Math.hypot(axoPos.x - MIRROR_POS.x, axoPos.z - MIRROR_POS.z) < 2.2 || mirrorTapTimer > 0;
  if (near !== mirrorState.showing) {
    mirrorState.showing = near;
    (mirrorState.glass.material as THREE.MeshBasicMaterial).map = near ? mirrorState.togetherTex : mirrorState.emptyTex;
    (mirrorState.glass.material as THREE.MeshBasicMaterial).needsUpdate = true;
  }
}
export function pokeMirror(): void { mirrorTapTimer = 4; }

function tagAll(obj: THREE.Object3D, tag: string): void {
  obj.userData.interact = tag;
  obj.traverse((o) => { o.userData.interact = tag; if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

function rbox(w: number, h: number, d: number, color: number, x: number, y: number, z: number, r = 0.03): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  m.position.set(x, y, z);
  return m;
}

function buildKumbalAndKitchenTv(root: THREE.Group): void {
  // ---- Drawing desk with papers & crayons ----
  const desk = new THREE.Group();
  desk.add(rbox(1.6, 0.08, 0.9, 0xf5d0a9, 1.5, 0.72, -8.75));
  for (const [lx, lz] of [[0.8, -9.1], [2.2, -9.1], [0.8, -8.4], [2.2, -8.4]]) desk.add(rbox(0.08, 0.7, 0.08, 0xe0b084, lx, 0.36, lz));
  const paperColors = [0xffffff, 0xfef9c3, 0xfce7f3, 0xe0f2fe];
  paperColors.forEach((pc, k) => {
    const p = rbox(0.5, 0.012, 0.36, pc, 1.1 + k * 0.02, 0.77 + k * 0.014, -8.7 + k * 0.015, 0.004);
    p.rotation.y = k * 0.12;
    desk.add(p);
  });
  const sheet = rbox(0.48, 0.012, 0.36, 0xffffff, 1.8, 0.775, -8.65, 0.004);
  sheet.rotation.y = -0.2;
  desk.add(sheet);
  const heart = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshStandardMaterial({ color: 0xf472b6 }));
  heart.rotation.x = -Math.PI / 2; heart.position.set(1.8, 0.784, -8.65);
  desk.add(heart);
  [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899].forEach((cc, k) => {
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), new THREE.MeshStandardMaterial({ color: cc, roughness: 0.4 }));
    cr.rotation.z = Math.PI / 2; cr.rotation.y = k * 0.25;
    cr.position.set(2.05, 0.79, -8.95 + k * 0.05);
    desk.add(cr);
  });
  tagAll(desk, "kumbal_paper");
  root.add(desk);

  // ---- Old chunky retro CRT computer ----
  const pc = new THREE.Group();
  pc.add(rbox(1.5, 0.08, 0.9, 0xd6c7b0, 3.45, 0.72, -8.75));
  for (const [lx, lz] of [[2.8, -9.1], [4.1, -9.1], [2.8, -8.4], [4.1, -8.4]]) pc.add(rbox(0.08, 0.7, 0.08, 0xbfae95, lx, 0.36, lz));
  pc.add(rbox(0.66, 0.56, 0.6, 0xe7dcc4, 3.45, 1.06, -8.95, 0.08));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.38), new THREE.MeshStandardMaterial({ color: 0x99f6e4, emissive: 0x5eead4, emissiveIntensity: 0.7 }));
  screen.position.set(3.45, 1.08, -8.645);
  pc.add(screen);
  pc.add(rbox(0.6, 0.04, 0.22, 0xf5f0e6, 3.45, 0.78, -8.45, 0.015));
  pc.add(rbox(0.12, 0.04, 0.16, 0xf5f0e6, 3.95, 0.78, -8.45, 0.015));
  tagAll(pc, "kumbal_pc");
  root.add(pc);

  // ---- Cozy storage shelves & boxes ----
  const shelf = new THREE.Group();
  shelf.add(rbox(0.5, 1.5, 1.4, 0xf3d9b1, 4.45, 0.75, -6.9));
  [[0xfca5a5, 0.32], [0x93c5fd, 0.82], [0xfde68a, 1.3]].forEach(([cc, y], k) => {
    shelf.add(rbox(0.4, 0.34, 0.5, cc as number, 4.3, y as number, -7.2 + (k % 2) * 0.55, 0.05));
  });
  shelf.add(rbox(0.6, 0.45, 0.55, 0xd4a373, 0.95, 0.24, -6.3, 0.05));
  shelf.add(rbox(0.5, 0.35, 0.45, 0xe9c46a, 0.95, 0.66, -6.3, 0.05));
  tagAll(shelf, "kumbal_paper");
  root.add(shelf);

  // ---- Medium cute Bathroom mirror (girl + axolotl see each other) ----
  const mc = document.createElement("canvas");
  mc.width = 256; mc.height = 320;
  const m = mc.getContext("2d");
  if (m) {
    const bg = m.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, "#e0f2fe"); bg.addColorStop(1, "#fce7f3");
    m.fillStyle = bg; m.fillRect(0, 0, 256, 320);
    // pink axolotl reflection (YOU are the axolotl!)
    m.save(); m.translate(128, 175); m.scale(1.7, 1.7); m.translate(-195, -250);
    m.fillStyle = "#f9a8d4";
    m.beginPath(); m.ellipse(195, 250, 42, 30, 0, 0, Math.PI * 2); m.fill();
    m.fillStyle = "#f472b6";
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { m.beginPath(); m.ellipse(195 + sx * (44 + k * 2), 232 + k * 10, 12, 4, sx * (0.5 - k * 0.4), 0, Math.PI * 2); m.fill(); }
    m.fillStyle = "#1f2937";
    m.beginPath(); m.arc(181, 246, 4.5, 0, Math.PI * 2); m.arc(209, 246, 4.5, 0, Math.PI * 2); m.fill();
    m.strokeStyle = "#1f2937"; m.lineWidth = 2.5;
    m.beginPath(); m.arc(195, 254, 8, 0.2, Math.PI - 0.2); m.stroke();
    m.restore();
    m.font = "26px sans-serif"; m.fillText("💖", 190, 60); m.fillText("✨", 30, 60); m.fillText("✨", 200, 290);
  }
  const mTex = new THREE.CanvasTexture(mc);
  mTex.colorSpace = THREE.SRGBColorSpace;
  const ec = document.createElement("canvas");
  ec.width = 128; ec.height = 160;
  const e = ec.getContext("2d");
  if (e) {
    const eg = e.createLinearGradient(0, 0, 128, 160);
    eg.addColorStop(0, "#f0f9ff"); eg.addColorStop(0.5, "#e0f2fe"); eg.addColorStop(1, "#fdf2f8");
    e.fillStyle = eg; e.fillRect(0, 0, 128, 160);
    // reflection of the opposite bathroom wall: pastel tiles + aqua wave band
    e.strokeStyle = "rgba(125,211,252,0.35)"; e.lineWidth = 1;
    for (let y = 100; y < 160; y += 14) { e.beginPath(); e.moveTo(0, y); e.lineTo(128, y); e.stroke(); }
    for (let x = 0; x < 128; x += 16) { e.beginPath(); e.moveTo(x, 100); e.lineTo(x, 160); e.stroke(); }
    e.fillStyle = "rgba(56,189,248,0.35)";
    e.beginPath(); e.moveTo(0, 96);
    for (let x = 0; x <= 128; x += 8) e.lineTo(x, 92 + Math.sin(x / 10) * 4);
    e.lineTo(128, 100); e.lineTo(0, 100); e.fill();
    e.fillStyle = "rgba(255,255,255,0.75)";
    e.beginPath(); e.moveTo(20, 60); e.lineTo(55, 20); e.lineTo(65, 20); e.lineTo(30, 60); e.fill();
    e.beginPath(); e.moveTo(40, 80); e.lineTo(80, 35); e.lineTo(86, 35); e.lineTo(46, 80); e.fill();
  }
  const emptyTex = new THREE.CanvasTexture(ec);
  emptyTex.colorSpace = THREE.SRGBColorSpace;
  mirrorState = { emptyTex, togetherTex: mTex, showing: false, glass: null };
  const mirror = new THREE.Group();
  const mFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 32), new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.4 }));
  mFrame.scale.set(1, 1, 1.25); mFrame.rotation.x = Math.PI / 2; mFrame.rotation.y = Math.PI / 2;
  mirror.add(mFrame);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshBasicMaterial({ map: emptyTex }));
  mirrorState.glass = glass;
  glass.scale.set(1, 1.25, 1); glass.position.z = 0.035;
  mirror.add(glass);
  mirror.position.set(-4.25, 1.25, 0.16);
  tagAll(mirror, "bath_mirror");
  root.add(mirror);

  // ---- Kitchen cozy sculpted pastel sofa (gauc) in clearly visible open space ----
  const sofa = new THREE.Group();
  sofa.position.set(2.6, 0, 3.78);
  sofa.rotation.y = Math.PI + 0.25;
  // Little wooden feet
  for (const [fx, fz] of [[-0.78, -0.3], [0.78, -0.3], [-0.78, 0.3], [0.78, 0.3]]) {
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.04, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.5 })
    );
    foot.position.set(fx, 0.06, fz);
    sofa.add(foot);
  }
  // Base frame + two plump seat cushions
  sofa.add(rbox(1.86, 0.24, 0.86, 0xf472b6, 0, 0.22, 0, 0.09));
  sofa.add(rbox(0.78, 0.18, 0.72, 0xfbcfe8, -0.41, 0.39, 0.05, 0.08));
  sofa.add(rbox(0.78, 0.18, 0.72, 0xfbcfe8, 0.41, 0.39, 0.05, 0.08));
  // Cozy rounded backrest
  sofa.add(rbox(1.86, 0.54, 0.26, 0xf472b6, 0, 0.58, -0.33, 0.11));
  // Sculpted rounded armrests
  sofa.add(rbox(0.26, 0.48, 0.86, 0xf472b6, -0.84, 0.46, 0, 0.1));
  sofa.add(rbox(0.26, 0.48, 0.86, 0xf472b6, 0.84, 0.46, 0, 0.1));
  // Cheerful pastel throw pillows (mint & sunny yellow)
  const pillow1 = rbox(0.38, 0.32, 0.14, 0x99f6e4, -0.48, 0.64, -0.14, 0.06);
  pillow1.rotation.z = 0.12;
  sofa.add(pillow1);
  const pillow2 = rbox(0.38, 0.32, 0.14, 0xfde68a, 0.48, 0.64, -0.14, 0.06);
  pillow2.rotation.z = -0.12;
  sofa.add(pillow2);
  sofa.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.add(sofa);

  // ---- Medium-sized cute pastel TV on a pastel TV cabinet against the EMPTY left wall ----
  tvCanvas = document.createElement("canvas");
  tvCanvas.width = 384; tvCanvas.height = 256;
  tvTexture = new THREE.CanvasTexture(tvCanvas);
  tvTexture.colorSpace = THREE.SRGBColorSpace;
  drawTv();

  const tv = new THREE.Group();
  tv.position.set(0.95, 0, 1.92);
  tv.rotation.y = 0.28;
  // Pastel TV cabinet stand with little wooden feet & cute drawer knobs
  for (const [fx, fz] of [[-0.56, -0.2], [0.56, -0.2], [-0.56, 0.2], [0.56, 0.2]]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.032, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.5 })
    );
    leg.position.set(fx, 0.06, fz);
    tv.add(leg);
  }
  tv.add(rbox(1.34, 0.42, 0.54, 0xc4b5fd, 0, 0.31, 0, 0.07));
  tv.add(rbox(0.56, 0.28, 0.04, 0xddd6fe, -0.32, 0.31, 0.26, 0.02));
  tv.add(rbox(0.56, 0.28, 0.04, 0xddd6fe, 0.32, 0.31, 0.26, 0.02));
  for (const kx of [-0.32, 0.32]) {
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 })
    );
    knob.position.set(kx, 0.31, 0.295);
    tv.add(knob);
  }
  // Medium-sized rounded pastel TV body (~1.65x bigger than before!)
  tv.add(rbox(1.24, 0.88, 0.42, 0x7dd3fc, 0, 0.96, 0, 0.1));
  // Dark screen bezel + crisp TV screen
  tv.add(rbox(1.02, 0.72, 0.03, 0x334155, -0.06, 0.96, 0.205, 0.03));
  const tvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.66),
    new THREE.MeshBasicMaterial({ map: tvTexture })
  );
  tvScreen.position.set(-0.06, 0.96, 0.225);
  tv.add(tvScreen);
  // Cute pastel channel dials on right bezel
  for (const [dy, col] of [[1.14, 0xf472b6], [0.96, 0xfde047], [0.78, 0x4ade80]]) {
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.52, dy, 0.21);
    tv.add(dial);
  }
  // Golden rabbit-ear antennas with cute pink tips
  for (const sx of [-1, 1]) {
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.5, roughness: 0.3 })
    );
    ant.position.set(sx * 0.15, 1.54, 0);
    ant.rotation.z = -sx * 0.42;
    tv.add(ant);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 })
    );
    tip.position.set(sx * 0.23, 1.71, 0);
    tv.add(tip);
  }
  tagAll(tv, "kitchen_tv");
  root.add(tv);
}
