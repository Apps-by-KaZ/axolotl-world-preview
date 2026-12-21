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

export type DoorId = "door_pool" | "door_garden" | "door_balcony" | "door_playground";

export interface RoomMeta {
  id: RoomId;
  center: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  cameraOffset: THREE.Vector3;
}

export const ROOM_META: Record<RoomId, RoomMeta> = {
  bathroom: {
    id: "bathroom",
    center: new THREE.Vector3(-2.45, 0.55, 2.45),
    bounds: { minX: -4.35, maxX: -0.45, minZ: 0.45, maxZ: 4.35 },
    cameraOffset: new THREE.Vector3(-4.6, 4.3, 7.1)
  },
  dining: {
    id: "dining",
    center: new THREE.Vector3(2.45, 0.55, 2.45),
    bounds: { minX: 0.45, maxX: 4.35, minZ: 0.45, maxZ: 4.35 },
    cameraOffset: new THREE.Vector3(4.6, 4.3, 7.1)
  },
  bedroom: {
    id: "bedroom",
    center: new THREE.Vector3(-2.45, 0.55, -2.45),
    bounds: { minX: -4.35, maxX: -0.45, minZ: -4.35, maxZ: -0.45 },
    cameraOffset: new THREE.Vector3(-4.9, 4.1, 2.1)
  },
  playroom: {
    id: "playroom",
    center: new THREE.Vector3(2.45, 0.55, -2.45),
    bounds: { minX: 0.45, maxX: 4.35, minZ: -4.35, maxZ: -0.45 },
    cameraOffset: new THREE.Vector3(5.2, 4.2, 2.1)
  }
};

export interface WorldRefs {
  root: THREE.Group;
  walkableFloors: THREE.Mesh[];
  waterMesh: THREE.Mesh;
  bedSpot: THREE.Vector3;
  tubSpot: THREE.Vector3;
  diningSpot: THREE.Vector3;
  playSpot: THREE.Vector3;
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

function addContactShadow(parent: THREE.Object3D, x: number, z: number, sx: number, sz: number, tex: THREE.Texture): void {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.048, z);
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
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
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

function buildClosedExpansionDoor(
  id: DoorId,
  doorColor: number,
  emoji: string,
  plaqueBg1: string,
  plaqueBg2: string
): THREE.Group {
  const root = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.42 });
  const doorMat = new THREE.MeshPhysicalMaterial({ color: doorColor, roughness: 0.42, clearcoat: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 });

  // Threshold step
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.28), frameMat);
  step.position.set(0, 0.035, 0.04);
  step.receiveShadow = true;
  root.add(step);

  // Outer sculpted door frame (left, right, top arch)
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.16), frameMat);
    jamb.position.set(s * 0.52, 0.78, 0);
    jamb.castShadow = true;
    root.add(jamb);
  }
  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.068, 12, 24, Math.PI), frameMat);
  archFrame.position.set(0, 1.48, 0);
  archFrame.castShadow = true;
  root.add(archFrame);

  // Pivot group for playful knock/jiggle animation
  const leaf = new THREE.Group();
  leaf.position.set(0, 0.06, 0.01);
  root.add(leaf);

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

  // Recessed decorative molding on door
  const insetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, transparent: true, opacity: 0.3 });
  const insetBot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 0.02), insetMat);
  insetBot.position.set(0, 0.44, 0.045);
  insetBot.userData.interact = id;
  leaf.add(insetBot);

  // Brass doorknob
  const knobPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14), brassMat);
  knobPlate.rotation.x = Math.PI / 2;
  knobPlate.position.set(0.34, 0.72, 0.045);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 14), brassMat);
  knob.position.set(0.34, 0.72, 0.095);
  knob.userData.interact = id;
  leaf.add(knobPlate, knob);

  // Glossy circular themed plaque on the upper door!
  const plaqueTex = makeDoorPlaqueTexture(emoji, plaqueBg1, plaqueBg2);
  const plaque = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24),
    new THREE.MeshPhysicalMaterial({ map: plaqueTex, roughness: 0.2, clearcoat: 0.7 })
  );
  plaque.rotation.x = Math.PI / 2;
  plaque.position.set(0, 1.18, 0.055);
  plaque.userData.interact = id;
  leaf.add(plaque);

  // Tiny golden padlock charm
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.04), brassMat);
  lockBody.position.set(0.34, 0.54, 0.07);
  const lockArc = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 8, 14, Math.PI), brassMat);
  lockArc.position.set(0.34, 0.59, 0.07);
  leaf.add(lockBody, lockArc);

  root.userData.doorLeaf = leaf;
  return root;
}

export function buildWorld(): WorldRefs {
  const root = new THREE.Group();
  const walkableFloors: THREE.Mesh[] = [];
  const shadowTex = makeSoftShadowTexture();

  // ========================================================
  // ATMOSPHERIC 3D GRADIENT SKY DOME (Day & Night Crossfade)
  // ========================================================
  const daySkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(48, 32, 24),
    new THREE.MeshBasicMaterial({ map: makeSkyGradientTexture(false), side: THREE.BackSide, depthWrite: false })
  );
  root.add(daySkyMesh);

  const nightSkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(47.2, 32, 24),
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
  // 1. FLOATING DIORAMA ISLAND BASE (Rich layered wood + grass + flowers)
  // ========================================================
  const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6b88a, roughness: 0.65 });
  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.52, 10.6), woodTrimMat);
  islandBase.position.y = -0.28;
  islandBase.receiveShadow = true;
  root.add(islandBase);

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.85 });
  const grassRim = new THREE.Mesh(new THREE.BoxGeometry(11.35, 0.3, 11.35), grassMat);
  grassRim.position.y = -0.45;
  grassRim.receiveShadow = true;
  root.add(grassRim);

  // Cute pastel flowers around the floating garden rim
  const flowerCols = [0xf472b6, 0xfde047, 0xc084fc, 0x38bdf8];
  const rimSpots: [number, number][] = [
    [-5.45, 3.8], [-5.45, -1.2], [5.45, 3.2], [5.45, -2.6],
    [-3.4, 5.45], [2.9, 5.45], [-2.1, -5.45], [3.6, -5.45]
  ];
  rimSpots.forEach(([fx, fz], i) => {
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], roughness: 0.4 })
    );
    fl.position.set(fx, -0.25, fz);
    root.add(fl);
  });

  // Soft underside diorama clouds
  const underCloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const puffCoords: [number, number, number, number][] = [
    [-4.3, -1.05, 4.3, 1.35],
    [4.3, -1.05, 4.3, 1.35],
    [-4.3, -1.05, -4.3, 1.35],
    [4.3, -1.05, -4.3, 1.35],
    [0, -1.2, 0, 2.3]
  ];
  for (const [x, y, z, r] of puffCoords) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), underCloudMat);
    p.scale.set(1.5, 0.5, 1.5);
    p.position.set(x, y, z);
    root.add(p);
  }

  // ========================================================
  // 2. PBR TEXTURED FLOORS (Ceramic Tiles + Wood Planks with Bump!)
  // ========================================================
  const bathTiles = makeCeramicTileTextures("#e0f7fa", "#bae6fd");
  const diningWood = makeWoodPlankTextures("#f6cf8a", "#ecc072", "#b45309");
  const bedWood = makeWoodPlankTextures("#e9dff9", "#dfd2f7", "#7c3aed");
  const playWood = makeWoodPlankTextures("#d6f7e3", "#c3f0d4", "#059669");

  const makeFloor = (roomId: RoomId, mat: THREE.Material, cx: number, cz: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.88, 0.08, 4.88), mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    mesh.userData.walkableRoom = roomId;
    walkableFloors.push(mesh);
    root.add(mesh);
  };

  makeFloor(
    "bathroom",
    new THREE.MeshPhysicalMaterial({ map: bathTiles.map, bumpMap: bathTiles.bumpMap, bumpScale: 0.025, roughness: 0.24, clearcoat: 0.35 }),
    -2.45,
    2.45
  );
  makeFloor(
    "dining",
    new THREE.MeshStandardMaterial({ map: diningWood.map, bumpMap: diningWood.bumpMap, bumpScale: 0.022, roughness: 0.5 }),
    2.45,
    2.45
  );
  makeFloor(
    "bedroom",
    new THREE.MeshStandardMaterial({ map: bedWood.map, bumpMap: bedWood.bumpMap, bumpScale: 0.02, roughness: 0.55 }),
    -2.45,
    -2.45
  );
  makeFloor(
    "playroom",
    new THREE.MeshStandardMaterial({ map: playWood.map, bumpMap: playWood.bumpMap, bumpScale: 0.02, roughness: 0.52 }),
    2.45,
    -2.45
  );

  // ========================================================
  // 3. ARCHITECTURAL WALLS WITH WALLPAPER, BASEBOARDS & MOLDING
  // ========================================================
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
  const waveWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("waves"), roughness: 0.72 });
  const wainscotWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("wainscot"), roughness: 0.72 });
  const starWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("stars"), roughness: 0.74 });
  const dotWallMat = new THREE.MeshStandardMaterial({ map: makeWallpaperTexture("dots"), roughness: 0.74 });

  const makeTrimmedWall = (w: number, h: number, d: number, x: number, z: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2 + 0.04;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Baseboard (sokl)
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.14, d + 0.05), creamTrimMat);
    base.position.y = 0.11;
    g.add(base);

    // Top molding cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.06), creamTrimMat);
    cap.position.y = h + 0.06;
    cap.castShadow = true;
    g.add(cap);
    root.add(g);
  };

  // Central cross dividers (cutaway height so 360° orbit always sees cleanly inside)
  makeTrimmedWall(0.24, 1.45, 3.6, 0, 2.6, wainscotWallMat);
  makeTrimmedWall(0.24, 1.85, 3.8, 0, -2.6, dotWallMat);
  makeTrimmedWall(3.55, 1.7, 0.24, -2.9, 0, waveWallMat);
  makeTrimmedWall(3.55, 1.5, 0.24, 2.9, 0, dotWallMat);

  // Sculpted rounded center pillar with gold collar
  const centerPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.21, 2.18, 20),
    new THREE.MeshPhysicalMaterial({ color: 0xfbcfe8, roughness: 0.35, clearcoat: 0.35 })
  );
  centerPost.position.set(0, 1.1, 0);
  centerPost.castShadow = true;
  root.add(centerPost);
  const postCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), creamTrimMat);
  postCap.position.set(0, 2.22, 0);
  root.add(postCap);

  // Low outer perimeter curbs + feature door walls
  makeTrimmedWall(10.0, 0.32, 0.18, 0, 4.95, creamTrimMat);
  makeTrimmedWall(0.18, 0.42, 4.9, -4.95, 2.5, waveWallMat);
  makeTrimmedWall(0.18, 0.42, 4.9, 4.95, 2.5, wainscotWallMat);
  makeTrimmedWall(0.18, 0.42, 4.9, -4.95, -2.5, starWallMat);
  makeTrimmedWall(0.18, 0.42, 4.9, 4.95, -2.5, dotWallMat);
  makeTrimmedWall(5.0, 1.85, 0.2, 2.5, -4.95, dotWallMat);

  // ========================================================
  // 4 CLOSED 3D EXPANSION DOORS (One in Every Room!)
  // ========================================================
  // 1. Bathroom -> Pool & Aquarium (on left-back partition wall)
  const doorPool = buildClosedExpansionDoor("door_pool", 0x38bdf8, "🐠", "#e0f2fe", "#7dd3fc");
  doorPool.position.set(-4.84, 0.04, 2.45);
  doorPool.rotation.y = Math.PI / 2;
  root.add(doorPool);

  // 2. Dining -> Garden & Pond (on right outer edge)
  const doorGarden = buildClosedExpansionDoor("door_garden", 0x4ade80, "🌿", "#dcfce7", "#86efac");
  doorGarden.position.set(4.84, 0.04, 2.45);
  doorGarden.rotation.y = -Math.PI / 2;
  root.add(doorGarden);

  // 3. Bedroom -> Star Balcony (on left outer edge)
  const doorBalcony = buildClosedExpansionDoor("door_balcony", 0xa78bfa, "🌟", "#f3e8ff", "#d8b4fe");
  doorBalcony.position.set(-4.84, 0.04, -2.45);
  doorBalcony.rotation.y = Math.PI / 2;
  root.add(doorBalcony);

  // 4. Playroom -> Playground & Park (on back wall!)
  const doorPlayground = buildClosedExpansionDoor("door_playground", 0xfb7185, "🌈", "#fce7f3", "#fbcfe8");
  doorPlayground.position.set(2.45, 0.04, -4.82);
  root.add(doorPlayground);

  const doors: Record<DoorId, THREE.Group> = {
    door_pool: doorPool,
    door_garden: doorGarden,
    door_balcony: doorBalcony,
    door_playground: doorPlayground
  };

  // ========================================================
  // ROOM 1: KOUPELNA (BATHROOM) — Front-Left (-2.45, 0, 2.45)
  // ========================================================
  const bathGroup = new THREE.Group();
  bathGroup.position.set(-2.45, 0, 2.45);
  root.add(bathGroup);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 });
  const pinkFabric = makeFabricTexture("#f9a8d4", "#f472b6");

  // Plush woven oval bath mat
  const bathMatMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.92, 0.045, 32),
    new THREE.MeshPhysicalMaterial({ map: pinkFabric.map, bumpMap: pinkFabric.bumpMap, bumpScale: 0.015, roughness: 0.9, sheen: 0.5 })
  );
  bathMatMesh.scale.set(1.22, 1, 0.86);
  bathMatMesh.position.set(0.15, 0.06, 0.65);
  bathMatMesh.receiveShadow = true;
  bathGroup.add(bathMatMesh);

  // Sculpted Rounded 3D Porcelain Bathtub (no raw box!)
  const tubGroup = new THREE.Group();
  tubGroup.position.set(-0.65, 0, -1.05);
  addContactShadow(bathGroup, -0.65, -1.05, 2.4, 1.55, shadowTex);

  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.2
  });
  // Rounded capsule-like tub body using stretched cylinder + rounded rim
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

  // Rich glossy aqua water surface + cute floating foam puffs
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.16,
    roughness: 0.18,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.9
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

  // Curved brass showerhead pipe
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

  // Cute framed fish picture on Bathroom wall
  const bathArt = buildFramedArt("fish");
  bathArt.position.set(0.55, 1.18, -2.3);
  bathGroup.add(bathArt);

  // Rounded wooden stool + glossy pink soap + sculpted yellow rubber ducky
  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.3, 0.44, 20),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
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
  const duckBeak = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.065, 10),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
  );
  duckBeak.rotation.x = Math.PI / 2;
  duckBeak.position.set(1.36, 0.68, -1.12);
  bathGroup.add(duckBody, duckHead, duckBeak);

  // ========================================================
  // ROOM 2: JÍDELNA (DINING) — Front-Right (2.45, 0, 2.45)
  // ========================================================
  const diningGroup = new THREE.Group();
  diningGroup.position.set(2.45, 0, 2.45);
  root.add(diningGroup);

  const oakMat = new THREE.MeshStandardMaterial({ color: 0xc27832, roughness: 0.48 });
  const clothTex = makeFabricTexture("#fef08a", "#fde047");
  const clothMat = new THREE.MeshPhysicalMaterial({
    map: clothTex.map,
    bumpMap: clothTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.82,
    sheen: 0.35
  });

  // Rounded Oval Dining Table with Draped Fabric Tablecloth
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

  // Glossy ceramic plate + fork + knife + mini flower vase
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.05, 28), porcelainMat);
  plate.position.set(0, 0.96, 0.14);
  plate.userData.interact = "table";
  tableGroup.add(plate);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
  const fork = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.28, 6, 8), silverMat);
  fork.rotation.x = Math.PI / 2;
  fork.position.set(-0.38, 0.96, 0.14);
  const knife = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.3, 6, 8), silverMat);
  knife.rotation.x = Math.PI / 2;
  knife.position.set(0.38, 0.96, 0.14);
  tableGroup.add(fork, knife);

  // Cute pastel flower vase centerpiece
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 0.2, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.15, clearcoat: 0.8 })
  );
  vase.position.set(0.55, 1.04, -0.28);
  const bloom = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
  );
  bloom.position.set(0.55, 1.18, -0.28);
  tableGroup.add(vase, bloom);
  diningGroup.add(tableGroup);

  // Cushioned Wooden Chair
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

  // Lush 3D Potted Plant + Framed Sun Art
  const diningPlant = buildPottedPlant(0xfb7185);
  diningPlant.position.set(1.55, 0.04, -1.65);
  diningGroup.add(diningPlant);

  const diningArt = buildFramedArt("sun");
  diningArt.position.set(-1.1, 1.05, -2.3);
  diningGroup.add(diningArt);

  // ========================================================
  // ROOM 3: LOŽNICE (BEDROOM) — Back-Left (-2.45, 0, -2.45)
  // ========================================================
  const bedRoomGroup = new THREE.Group();
  bedRoomGroup.position.set(-2.45, 0, -2.45);
  root.add(bedRoomGroup);

  // Back wall with RECESSED 3D 4-PANE WINDOW + Starry Wallpaper
  const wLeft = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.7, 0.24), starWallMat);
  wLeft.position.set(-1.65, 1.38, -2.4);
  wLeft.castShadow = true;
  wLeft.receiveShadow = true;
  const wRight = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.7, 0.24), starWallMat);
  wRight.position.set(1.65, 1.38, -2.4);
  wRight.castShadow = true;
  wRight.receiveShadow = true;
  const wBot = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.05, 0.24), starWallMat);
  wBot.position.set(0, 0.56, -2.4);
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.35, 0.24), starWallMat);
  wTop.position.set(0, 2.55, -2.4);
  bedRoomGroup.add(wLeft, wRight, wBot, wTop);

  // Window frame, sill & 4-pane mullions
  const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.09, 0.38), creamTrimMat);
  winSill.position.set(0, 1.08, -2.38);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.34, 0.08), creamTrimMat);
  mullionV.position.set(0, 1.74, -2.4);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.08), creamTrimMat);
  mullionH.position.set(0, 1.74, -2.4);
  bedRoomGroup.add(winSill, mullionV, mullionH);

  // Sculpted Multi-Fold Draped Fabric Curtains!
  const curtainTex = makeFabricTexture("#9333ea", "#7e22ce");
  const curtainMat = new THREE.MeshPhysicalMaterial({
    map: curtainTex.map,
    bumpMap: curtainTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.85,
    sheen: 0.45
  });
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 1.5, 12), curtainMat);
      fold.position.set(side * (0.74 + f * 0.11), 1.74, -2.23 + (f % 2) * 0.03);
      fold.castShadow = true;
      bedRoomGroup.add(fold);
    }
  }
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 12), brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 2.48, -2.22);
  bedRoomGroup.add(curtainRod);

  // Cozy 3D Rounded Bed with Quilted Duvet & Plump Pillows
  const bedGroup = new THREE.Group();
  bedGroup.position.set(0.05, 0, -1.05);
  addContactShadow(bedRoomGroup, 0.05, -1.05, 2.1, 2.3, shadowTex);

  const bedWoodMat = new THREE.MeshPhysicalMaterial({ color: 0xb784f7, roughness: 0.42, clearcoat: 0.25 });
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 2.02), bedWoodMat);
  bedFrame.position.y = 0.24;
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bedFrame.userData.interact = "bed";
  bedGroup.add(bedFrame);

  // Arched rounded headboard
  const hbRect = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 0.14), bedWoodMat);
  hbRect.position.set(0, 0.46, -0.96);
  const hbArch = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 24, 1, false, 0, Math.PI), bedWoodMat);
  hbArch.rotation.x = Math.PI / 2;
  hbArch.rotation.z = Math.PI;
  hbArch.scale.set(1, 1, 0.36);
  hbArch.position.set(0, 0.74, -0.96);
  bedGroup.add(hbRect, hbArch);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.24, 1.84),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.85, sheen: 0.3 })
  );
  mattress.position.y = 0.45;
  mattress.userData.interact = "bed";
  bedGroup.add(mattress);

  const duvetTex = makeFabricTexture("#f472b6", "#ec4899");
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.18, 1.24),
    new THREE.MeshPhysicalMaterial({ map: duvetTex.map, bumpMap: duvetTex.bumpMap, bumpScale: 0.02, roughness: 0.88, sheen: 0.45 })
  );
  blanket.position.set(0, 0.56, 0.28);
  blanket.castShadow = true;
  blanket.userData.interact = "bed";
  bedGroup.add(blanket);

  // Folded cream duvet cuff
  const cuff = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 1.56, 8, 14), new THREE.MeshPhysicalMaterial({ color: 0xfff1f2, roughness: 0.85 }));
  cuff.rotation.z = Math.PI / 2;
  cuff.position.set(0, 0.62, -0.32);
  bedGroup.add(cuff);

  // Plump rounded pillow
  const pillow = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.85, sheen: 0.45 })
  );
  pillow.scale.set(1.85, 0.42, 0.85);
  pillow.position.set(0, 0.63, -0.62);
  pillow.castShadow = true;
  pillow.userData.interact = "bed";
  bedGroup.add(pillow);
  bedRoomGroup.add(bedGroup);

  // Nightstand + Glowing Mushroom/Star Night Lamp
  const nightstand = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.58, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xddd6fe, roughness: 0.5 })
  );
  nightstand.position.set(1.42, 0.32, -1.65);
  nightstand.castShadow = true;
  bedRoomGroup.add(nightstand);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.25, 12), brassMat);
  lampStem.position.set(1.42, 0.72, -1.65);
  bedRoomGroup.add(lampStem);

  const bedsideLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.3,
    roughness: 0.22
  });
  const lampShade = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 18), bedsideLampBulbMat);
  lampShade.position.set(1.42, 0.94, -1.65);
  bedRoomGroup.add(lampShade);

  const bedsideLampLight = new THREE.PointLight(0xffcf70, 0.35, 7.2);
  bedsideLampLight.position.set(-2.45 + 1.42, 1.18, -2.45 - 1.65);
  root.add(bedsideLampLight);

  // ========================================================
  // ROOM 4: HERNA (PLAYROOM) — Back-Right (2.45, 0, -2.45)
  // ========================================================
  const playGroup = new THREE.Group();
  playGroup.position.set(2.45, 0, -2.45);
  root.add(playGroup);

  // Braided Multi-Ring Woven Rug
  const rugPalettes = [
    ["#fef08a", "#fde047"],
    ["#fbcfe8", "#f9a8d4"],
    ["#bae6fd", "#7dd3fc"]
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

  // Cute Framed Rainbow Art on Playroom wall
  const playArt = buildFramedArt("rainbow");
  playArt.position.set(-1.35, 1.3, -2.3);
  playGroup.add(playArt);

  // Fuzzy Plush 3D Teddy Bear (Plyšáček)
  const plushieGroup = new THREE.Group();
  plushieGroup.position.set(-1.42, 0.04, -1.05);
  plushieGroup.rotation.y = 0.58;
  addContactShadow(playGroup, -1.42, -1.05, 0.85, 0.85, shadowTex);

  const bearTex = makeFabricTexture("#d99b66", "#c2804a");
  const bearMat = new THREE.MeshPhysicalMaterial({
    map: bearTex.map,
    bumpMap: bearTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.92,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xfff3e0)
  });
  const bearLightMat = new THREE.MeshPhysicalMaterial({ color: 0xfde6c4, roughness: 0.88, sheen: 0.5 });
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
  // Cute red bow tie on teddy bear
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

  // Glossy Retro Radio with Antenna, Speaker Mesh & Knobs
  const radioGroup = new THREE.Group();
  radioGroup.position.set(1.48, 0.04, -1.25);
  radioGroup.rotation.y = -0.5;
  addContactShadow(playGroup, 1.48, -1.25, 1.3, 0.7, shadowTex);

  const radioBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.62, 0.42),
    new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.24, clearcoat: 0.7, envMapIntensity: 1.1 })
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
  const dial = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.55 })
  );
  dial.position.set(0, 0.18, 0.21);
  radioGroup.add(dial);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.72, 10), silverMat);
  antenna.position.set(-0.4, 0.98, 0);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), brassMat);
  antTip.position.set(-0.4, 1.35, 0);
  radioGroup.add(antenna, antTip);
  playGroup.add(radioGroup);

  // Glossy Curved 3D Toy Car (Autíčko) with Headlights & Hubcap Wheels
  const toyCarGroup = new THREE.Group();
  toyCarGroup.position.set(1.15, 0.04, 0.72);
  const carChassis = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.44, 10, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.18, clearcoat: 0.9, envMapIntensity: 1.2 })
  );
  carChassis.rotation.z = Math.PI / 2;
  carChassis.scale.set(0.85, 1, 1.15);
  carChassis.position.y = 0.2;
  carChassis.castShadow = true;
  carChassis.userData.interact = "car";

  const carCabin = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.15, clearcoat: 0.85 })
  );
  carCabin.scale.set(1.05, 0.85, 0.92);
  carCabin.position.set(-0.04, 0.36, 0);
  carCabin.castShadow = true;
  carCabin.userData.interact = "car";
  toyCarGroup.add(carChassis, carCabin);

  // Glowing headlights
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 0.8 });
  for (const hz of [-0.11, 0.11]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), hlMat);
    hl.position.set(0.35, 0.21, hz);
    toyCarGroup.add(hl);
  }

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

  // Lush potted plant in Playroom corner + pastel wooden blocks
  const playPlant = buildPottedPlant(0xc084fc);
  playPlant.position.set(-1.72, 0.04, 1.38);
  playGroup.add(playPlant);

  const blockColors = [0xf472b6, 0xfacc15, 0x34d399];
  blockColors.forEach((col, i) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.26, 0.26),
      new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.35 })
    );
    b.position.set(-1.05 + i * 0.24, 0.17 + (i === 2 ? 0.26 : 0), 1.48 - (i === 2 ? 0.12 : 0));
    b.rotation.y = i * 0.35;
    b.castShadow = true;
    playGroup.add(b);
  });

  // ========================================================
  // 3D SKY PROPS (Fluffy Clouds, Sun, Moon, Stars & Sparkle Motes)
  // ========================================================
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const cloudSpots: [number, number, number, number][] = [
    [-9, 5.5, -10, 1.05],
    [0, 6.2, -12, 1.25],
    [9, 5.0, -9, 0.95],
    [-11, 4.5, 4, 0.85],
    [11, 5.5, 5, 1.05],
    [2, 6.6, 11, 0.95]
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

  // Glowing 3D Sun + soft halo
  const sunGroup = new THREE.Group();
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 24), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.28 })
  );
  sunGroup.add(sunMesh, sunHalo);
  sunGroup.position.set(-3.2, 4.5, -13.0);
  root.add(sunGroup);

  // Glowing 3D Crescent Moon
  const moonGroup = new THREE.Group();
  const moonMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.28, 14, 24, Math.PI * 1.25),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  moonMesh.rotation.z = Math.PI * 0.7;
  moonGroup.add(moonMesh);
  moonGroup.position.set(-2.6, 3.8, -12.5);
  moonGroup.visible = false;
  root.add(moonGroup);

  // Twinkling 3D Stars
  const starsGroup = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  for (let i = 0; i < 42; i++) {
    const theta = (i / 42) * Math.PI * 2;
    const radius = 12 + (i % 4) * 2.4;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 + (i % 3) * 0.045), starMat);
    star.position.set(Math.cos(theta) * radius, 2.2 + (i % 6) * 1.35, Math.sin(theta) * radius);
    starsGroup.add(star);
  }
  starsGroup.visible = false;
  root.add(starsGroup);

  // Gentle Floating Ambient Sparkle Motes
  const ambientMotes = new THREE.Group();
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), moteMat);
    m.position.set(
      (Math.random() - 0.5) * 9.5,
      0.8 + Math.random() * 3.2,
      (Math.random() - 0.5) * 9.5
    );
    m.userData.phase = Math.random() * Math.PI * 2;
    ambientMotes.add(m);
  }
  root.add(ambientMotes);

  return {
    root,
    walkableFloors,
    waterMesh,
    bedSpot: new THREE.Vector3(-2.4, 0.56, -3.45),
    tubSpot: new THREE.Vector3(-3.1, 0.42, 1.4),
    diningSpot: new THREE.Vector3(2.6, 0.04, 2.75),
    playSpot: new THREE.Vector3(2.45, 0.04, -2.2),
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
