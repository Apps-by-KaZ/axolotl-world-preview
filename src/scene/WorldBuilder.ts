import * as THREE from "three";
import type { RoomId } from "../state/GameState";

export interface RoomMeta {
  id: RoomId;
  center: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  cameraOffset: THREE.Vector3;
}

export const ROOM_META: Record<RoomId, RoomMeta> = {
  bathroom: {
    id: "bathroom",
    center: new THREE.Vector3(-2.45, 0, 2.45),
    bounds: { minX: -4.45, maxX: -0.45, minZ: 0.45, maxZ: 4.45 },
    cameraOffset: new THREE.Vector3(-4.2, 4.4, 6.9)
  },
  dining: {
    id: "dining",
    center: new THREE.Vector3(2.45, 0, 2.45),
    bounds: { minX: 0.45, maxX: 4.45, minZ: 0.45, maxZ: 4.45 },
    cameraOffset: new THREE.Vector3(4.2, 4.4, 6.9)
  },
  bedroom: {
    id: "bedroom",
    center: new THREE.Vector3(-2.45, 0, -2.45),
    bounds: { minX: -4.45, maxX: -0.45, minZ: -4.45, maxZ: -0.45 },
    cameraOffset: new THREE.Vector3(-4.6, 4.2, 2.0)
  },
  playroom: {
    id: "playroom",
    center: new THREE.Vector3(2.45, 0, -2.45),
    bounds: { minX: 0.45, maxX: 4.45, minZ: -4.45, maxZ: -0.45 },
    cameraOffset: new THREE.Vector3(5.0, 4.3, 2.0)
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
}

function makeCheckerTexture(c1: string, c2: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const size = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * size, y * size, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodTexture(base: string, grain: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = grain;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 40; i++) {
    ctx.fillRect((i * 53) % 256, (i * 29) % 256, 65, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorld(): WorldRefs {
  const root = new THREE.Group();
  const walkableFloors: THREE.Mesh[] = [];

  // 1. Floating Diorama Island Base
  const islandBaseMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 10.5), islandBaseMat);
  islandBase.position.y = -0.3;
  islandBase.receiveShadow = true;
  root.add(islandBase);

  const grassRimMat = new THREE.MeshStandardMaterial({ color: 0xa7f3d0, roughness: 0.85 });
  const grassRim = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.28, 11.1), grassRimMat);
  grassRim.position.y = -0.46;
  grassRim.receiveShadow = true;
  root.add(grassRim);

  // Soft underside diorama cloud puffs
  const underCloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const puffCoords: [number, number, number, number][] = [
    [-4.2, -1.0, 4.2, 1.3],
    [4.2, -1.0, 4.2, 1.3],
    [-4.2, -1.0, -4.2, 1.3],
    [4.2, -1.0, -4.2, 1.3],
    [0, -1.15, 0, 2.2]
  ];
  for (const [x, y, z, r] of puffCoords) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), underCloudMat);
    p.scale.set(1.5, 0.5, 1.5);
    p.position.set(x, y, z);
    root.add(p);
  }

  // 2. Room Floors (4 clickable walkable surfaces!)
  const makeFloor = (roomId: RoomId, mat: THREE.Material, cx: number, cz: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.08, 4.85), mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    mesh.userData.walkableRoom = roomId;
    walkableFloors.push(mesh);
    root.add(mesh);
  };

  makeFloor("bathroom", new THREE.MeshStandardMaterial({ map: makeCheckerTexture("#e0f7fa", "#b2ebf2"), roughness: 0.35 }), -2.45, 2.45);
  makeFloor("dining", new THREE.MeshStandardMaterial({ map: makeWoodTexture("#fde68a", "#f59e0b"), roughness: 0.55 }), 2.45, 2.45);
  makeFloor("bedroom", new THREE.MeshStandardMaterial({ map: makeWoodTexture("#ede9fe", "#c4b5fd"), roughness: 0.65 }), -2.45, -2.45);
  makeFloor("playroom", new THREE.MeshStandardMaterial({ map: makeWoodTexture("#dcfce7", "#86efac"), roughness: 0.6 }), 2.45, -2.45);

  // 3. Interior Cutaway Partition Walls (genuine 3D wall thickness, open for 360° orbit!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.5 });

  // Center X-divider (low cutaway with cozy rounded pillar at center)
  const midWallZ1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 3.6), wallMat);
  midWallZ1.position.set(0, 0.68, 2.6);
  midWallZ1.castShadow = true;
  midWallZ1.receiveShadow = true;
  root.add(midWallZ1);

  const midWallZ2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 3.8), wallMat);
  midWallZ2.position.set(0, 0.9, -2.6);
  midWallZ2.castShadow = true;
  midWallZ2.receiveShadow = true;
  root.add(midWallZ2);

  // Center Z-divider (with open walkway gap in each room)
  const midWallX1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.65, 0.24), wallMat);
  midWallX1.position.set(-2.9, 0.82, 0);
  midWallX1.castShadow = true;
  midWallX1.receiveShadow = true;
  root.add(midWallX1);

  const midWallX2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.45, 0.24), wallMat);
  midWallX2.position.set(2.9, 0.72, 0);
  midWallX2.castShadow = true;
  midWallX2.receiveShadow = true;
  root.add(midWallX2);

  // Center post
  const centerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 2.1, 16), trimMat);
  centerPost.position.set(0, 1.05, 0);
  centerPost.castShadow = true;
  root.add(centerPost);

  // Low outer baseboards around diorama
  const makeBaseboard = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  };
  makeBaseboard(10.0, 0.35, 0.18, 0, 0.18, 4.95);
  makeBaseboard(0.18, 0.45, 10.0, -4.95, 0.22, 0);
  makeBaseboard(0.18, 0.45, 10.0, 4.95, 0.22, 0);
  makeBaseboard(5.0, 0.9, 0.18, 2.5, 0.45, -4.95);

  // ========================================================
  // ROOM 1: KOUPELNA (BATHROOM) — Front-Left (-2.45, 0, 2.45)
  // ========================================================
  const bathGroup = new THREE.Group();
  bathGroup.position.set(-2.45, 0, 2.45);
  root.add(bathGroup);

  // Cozy pink bath mat
  const bathMatMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.88, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.95 })
  );
  bathMatMesh.scale.set(1.2, 1, 0.85);
  bathMatMesh.position.set(0.1, 0.06, 0.65);
  bathMatMesh.receiveShadow = true;
  bathGroup.add(bathMatMesh);

  // 3D Rounded Bathtub
  const tubGroup = new THREE.Group();
  tubGroup.position.set(-0.85, 0, -0.95);
  const tubOuterMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.6 });
  const tubOuter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 1.32), tubOuterMat);
  tubOuter.position.y = 0.42;
  tubOuter.castShadow = true;
  tubOuter.receiveShadow = true;
  tubOuter.userData.interact = "bathtub";
  tubGroup.add(tubOuter);

  const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 12, 28), tubOuterMat);
  tubRim.rotation.x = Math.PI / 2;
  tubRim.scale.set(1.12, 0.7, 1);
  tubRim.position.y = 0.78;
  tubRim.userData.interact = "bathtub";
  tubGroup.add(tubRim);

  // Shimmering animated bathtub water
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.12,
    roughness: 0.22,
    transparent: true,
    opacity: 0.85
  });
  const waterMesh = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 1.1), waterMat);
  waterMesh.position.y = 0.73;
  waterMesh.userData.interact = "bathtub";
  tubGroup.add(waterMesh);

  // 4 golden tub feet
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 });
  for (const fx of [-0.82, 0.82]) {
    for (const fz of [-0.46, 0.46]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), brassMat);
      foot.position.set(fx, 0.11, fz);
      tubGroup.add(foot);
    }
  }

  // Curved brass showerhead pipe
  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 12), brassMat);
  pipeVert.position.set(-0.98, 1.25, -0.45);
  tubGroup.add(pipeVert);
  const pipeArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 12), brassMat);
  pipeArm.rotation.z = Math.PI / 2;
  pipeArm.position.set(-0.72, 1.9, -0.45);
  tubGroup.add(pipeArm);
  const showerHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 16), brassMat);
  showerHead.position.set(-0.46, 1.82, -0.45);
  showerHead.rotation.z = 0.25;
  showerHead.userData.interact = "bathtub";
  tubGroup.add(showerHead);
  bathGroup.add(tubGroup);

  // Soap stool + pink soap bar + cute yellow rubber ducky
  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.45, 16),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
  );
  stool.position.set(1.15, 0.26, -1.2);
  stool.castShadow = true;
  bathGroup.add(stool);

  const soapBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.09, 0.16),
    new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.25, clearcoat: 0.5 })
  );
  soapBar.position.set(1.08, 0.53, -1.16);
  soapBar.rotation.y = 0.4;
  bathGroup.add(soapBar);

  const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), duckMat);
  duckBody.position.set(1.25, 0.58, -1.26);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), duckMat);
  duckHead.position.set(1.29, 0.69, -1.22);
  const duckBeak = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.06, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316 })
  );
  duckBeak.rotation.x = Math.PI / 2;
  duckBeak.position.set(1.31, 0.68, -1.14);
  bathGroup.add(duckBody, duckHead, duckBeak);

  // ========================================================
  // ROOM 2: JÍDELNA (DINING) — Front-Right (2.45, 0, 2.45)
  // ========================================================
  const diningGroup = new THREE.Group();
  diningGroup.position.set(2.45, 0, 2.45);
  root.add(diningGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.75 });

  // Dining Table with tablecloth (matching her drawing!)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0.35, 0, -0.75);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.25), clothMat);
  tableTop.position.y = 0.88;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableTop.userData.interact = "table";
  tableGroup.add(tableTop);

  // Scalloped tablecloth drape
  const drape = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.28), clothMat);
  drape.position.y = 0.74;
  tableGroup.add(drape);

  for (const lx of [-0.75, 0.75]) {
    for (const lz of [-0.46, 0.46]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.82, 10), woodMat);
      leg.position.set(lx, 0.41, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }
  }

  // Ceramic plate + fork + knife on the table
  const plateMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, clearcoat: 0.7 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.05, 24), plateMat);
  plate.position.set(0, 0.98, 0.08);
  plate.userData.interact = "table";
  tableGroup.add(plate);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.85 });
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.34), silverMat);
  fork.position.set(-0.4, 0.97, 0.08);
  const knife = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.36), silverMat);
  knife.position.set(0.4, 0.97, 0.08);
  tableGroup.add(fork, knife);
  diningGroup.add(tableGroup);

  // Cozy wooden chair behind the table
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.35, 0, -1.6);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.72), woodMat);
  seat.position.y = 0.52;
  seat.castShadow = true;
  chairGroup.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.1), woodMat);
  back.position.set(0, 0.9, -0.31);
  back.castShadow = true;
  chairGroup.add(back);
  for (const cx of [-0.3, 0.3]) {
    for (const cz of [-0.28, 0.28]) {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), woodMat);
      cl.position.set(cx, 0.25, cz);
      chairGroup.add(cl);
    }
  }
  diningGroup.add(chairGroup);

  // Potted cute plant in Dining corner
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.6 })
  );
  pot.position.set(1.75, 0.21, -1.55);
  pot.castShadow = true;
  diningGroup.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), leafMat);
    leaf.scale.set(0.7, 1.4, 0.5);
    leaf.position.set(1.75 + Math.cos(a) * 0.14, 0.54, -1.55 + Math.sin(a) * 0.14);
    leaf.rotation.z = Math.cos(a) * 0.4;
    diningGroup.add(leaf);
  }

  // ========================================================
  // ROOM 3: LOŽNICE (BEDROOM) — Back-Left (-2.45, 0, -2.45)
  // ========================================================
  const bedRoomGroup = new THREE.Group();
  bedRoomGroup.position.set(-2.45, 0, -2.45);
  root.add(bedRoomGroup);

  // Back wall with RECESSED 3D 4-PANE WINDOW looking out at the real 3D sky!
  const winWallMat = new THREE.MeshStandardMaterial({ color: 0xf5f3ff, roughness: 0.72 });
  // Left wall segment
  const wLeft = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.7, 0.24), winWallMat);
  wLeft.position.set(-1.65, 1.35, -2.4);
  wLeft.castShadow = true;
  wLeft.receiveShadow = true;
  bedRoomGroup.add(wLeft);
  // Right wall segment
  const wRight = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.7, 0.24), winWallMat);
  wRight.position.set(1.65, 1.35, -2.4);
  wRight.castShadow = true;
  wRight.receiveShadow = true;
  bedRoomGroup.add(wRight);
  // Bottom sill segment
  const wBot = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.05, 0.24), winWallMat);
  wBot.position.set(0, 0.52, -2.4);
  wBot.receiveShadow = true;
  bedRoomGroup.add(wBot);
  // Top header segment
  const wTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.35, 0.24), winWallMat);
  wTop.position.set(0, 2.52, -2.4);
  bedRoomGroup.add(wTop);

  // 4-pane wooden window frame + mullions
  const winFrameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.36), winFrameMat);
  winSill.position.set(0, 1.06, -2.38);
  bedRoomGroup.add(winSill);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.32, 0.08), winFrameMat);
  mullionV.position.set(0, 1.72, -2.4);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.08), winFrameMat);
  mullionH.position.set(0, 1.72, -2.4);
  bedRoomGroup.add(mullionV, mullionH);

  // Sculpted curtains on both sides of the window (just like her drawing!)
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.85 });
  for (const side of [-1, 1]) {
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.48, 12), curtainMat);
    curtain.position.set(side * 0.84, 1.72, -2.24);
    curtain.castShadow = true;
    bedRoomGroup.add(curtain);
  }
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 10), brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 2.45, -2.22);
  bedRoomGroup.add(curtainRod);

  // Cozy 3D Bed right below the window
  const bedGroup = new THREE.Group();
  bedGroup.position.set(0, 0, -1.05);
  const bedWoodMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.55 });
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 2.0), bedWoodMat);
  bedFrame.position.y = 0.25;
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bedFrame.userData.interact = "bed";
  bedGroup.add(bedFrame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.88, 0.14), bedWoodMat);
  headboard.position.set(0, 0.58, -0.96);
  headboard.castShadow = true;
  bedGroup.add(headboard);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.24, 1.84),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
  );
  mattress.position.y = 0.46;
  mattress.userData.interact = "bed";
  bedGroup.add(mattress);

  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.14, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.85 })
  );
  blanket.position.set(0, 0.56, 0.3);
  blanket.castShadow = true;
  blanket.userData.interact = "bed";
  bedGroup.add(blanket);

  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.18, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 })
  );
  pillow.position.set(0, 0.62, -0.58);
  pillow.userData.interact = "bed";
  bedGroup.add(pillow);
  bedRoomGroup.add(bedGroup);

  // Nightstand + glowing star lamp
  const nightstand = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.58, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xddd6fe, roughness: 0.6 })
  );
  nightstand.position.set(1.42, 0.32, -1.65);
  nightstand.castShadow = true;
  bedRoomGroup.add(nightstand);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.25, 10), brassMat);
  lampStem.position.set(1.42, 0.72, -1.65);
  bedRoomGroup.add(lampStem);

  const bedsideLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.25,
    roughness: 0.25
  });
  const lampShade = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), bedsideLampBulbMat);
  lampShade.position.set(1.42, 0.94, -1.65);
  bedRoomGroup.add(lampShade);

  const bedsideLampLight = new THREE.PointLight(0xffcf70, 0.3, 6.5);
  bedsideLampLight.position.set(-2.45 + 1.42, 1.15, -2.45 - 1.65);
  root.add(bedsideLampLight);

  // ========================================================
  // ROOM 4: HERNA (PLAYROOM) — Back-Right (2.45, 0, -2.45)
  // ========================================================
  const playGroup = new THREE.Group();
  playGroup.position.set(2.45, 0, -2.45);
  root.add(playGroup);

  // Big pastel circular playroom rug
  const rugColors = [0xfef08a, 0xfbcfe8, 0xbae6fd];
  rugColors.forEach((col, i) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55 - i * 0.42, 1.55 - i * 0.42, 0.03 + i * 0.004, 32),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 })
    );
    ring.position.set(0, 0.05, 0.15);
    ring.receiveShadow = true;
    playGroup.add(ring);
  });

  // 3D Teddy Bear Plushie (Plyšáček — directly from her drawing!)
  const plushieGroup = new THREE.Group();
  plushieGroup.position.set(-1.38, 0.04, -1.1);
  plushieGroup.rotation.y = 0.55;
  const bearMat = new THREE.MeshStandardMaterial({ color: 0xd99b66, roughness: 0.88 });
  const bearLightMat = new THREE.MeshStandardMaterial({ color: 0xfde6c4, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x291811, roughness: 0.25 });

  const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), bearMat);
  bBody.position.y = 0.3;
  bBody.castShadow = true;
  bBody.userData.interact = "plushie";
  const bBelly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), bearLightMat);
  bBelly.position.set(0, 0.28, 0.15);
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 16), bearMat);
  bHead.position.y = 0.68;
  bHead.castShadow = true;
  bHead.userData.interact = "plushie";
  const bSnout = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), bearLightMat);
  bSnout.position.set(0, 0.64, 0.21);
  const bNose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), darkMat);
  bNose.position.set(0, 0.67, 0.28);
  plushieGroup.add(bBody, bBelly, bHead, bSnout, bNose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), bearMat);
    ear.position.set(s * 0.2, 0.88, 0);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), darkMat);
    eye.position.set(s * 0.085, 0.72, 0.21);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.14, 6, 10), bearMat);
    arm.position.set(s * 0.28, 0.36, 0.08);
    arm.rotation.z = s * 0.6;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 6, 10), bearMat);
    leg.position.set(s * 0.15, 0.1, 0.2);
    leg.rotation.x = Math.PI / 2;
    plushieGroup.add(ear, eye, arm, leg);
  }
  playGroup.add(plushieGroup);

  // 3D Retro Radio with antenna, dual speakers & dial (from her drawing!)
  const radioGroup = new THREE.Group();
  radioGroup.position.set(1.38, 0.04, -1.45);
  radioGroup.rotation.y = -0.45;
  const radioBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 0.62, 0.42),
    new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.35, clearcoat: 0.4 })
  );
  radioBody.position.y = 0.35;
  radioBody.castShadow = true;
  radioBody.userData.interact = "radio";
  radioGroup.add(radioBody);

  const radioSpeakers: THREE.Mesh[] = [];
  const speakerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  for (const s of [-0.31, 0.31]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 18), speakerMat);
    sp.rotation.x = Math.PI / 2;
    sp.position.set(s, 0.4, 0.21);
    sp.userData.interact = "radio";
    radioSpeakers.push(sp);
    radioGroup.add(sp);
  }
  const dial = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.4 })
  );
  dial.position.set(0, 0.18, 0.21);
  radioGroup.add(dial);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.72, 8), silverMat);
  antenna.position.set(-0.4, 0.98, 0);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brassMat);
  antTip.position.set(-0.4, 1.35, 0);
  radioGroup.add(antenna, antTip);
  playGroup.add(radioGroup);

  // 3D Toy Car (Autíčko — from her drawing!)
  const toyCarGroup = new THREE.Group();
  toyCarGroup.position.set(1.2, 0.04, 0.65);
  const carChassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.22, 0.4),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.25, clearcoat: 0.7 })
  );
  carChassis.position.y = 0.19;
  carChassis.castShadow = true;
  carChassis.userData.interact = "car";
  const carCabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.2, 0.34),
    new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.2, clearcoat: 0.6 })
  );
  carCabin.position.set(-0.04, 0.38, 0);
  carCabin.castShadow = true;
  carCabin.userData.interact = "car";
  toyCarGroup.add(carChassis, carCabin);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const toyCarWheels: THREE.Mesh[] = [];
  for (const wx of [-0.21, 0.21]) {
    for (const wz of [-0.21, 0.21]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 14), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.1, wz);
      wheel.userData.interact = "car";
      toyCarWheels.push(wheel);
      toyCarGroup.add(wheel);
    }
  }
  playGroup.add(toyCarGroup);

  // Colorful pastel toy blocks
  const blockColors = [0xf472b6, 0xfacc15, 0x34d399];
  blockColors.forEach((col, i) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })
    );
    b.position.set(-1.55 + i * 0.24, 0.18 + (i === 2 ? 0.28 : 0), 1.3 - (i === 2 ? 0.12 : 0));
    b.rotation.y = i * 0.35;
    b.castShadow = true;
    playGroup.add(b);
  });

  // ========================================================
  // 3D SKY ENVIRONMENT (Clouds, Sun, Moon & Twinkling Stars)
  // ========================================================
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const cloudSpots: [number, number, number, number][] = [
    [-8, 5.2, -9, 1.0],
    [0, 6.0, -11, 1.2],
    [8.5, 4.8, -8, 0.95],
    [-10, 4.2, 4, 0.85],
    [10, 5.4, 5, 1.05],
    [2, 6.5, 10, 0.9]
  ];
  for (const [cx, cy, cz, s] of cloudSpots) {
    const c = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), cloudMat);
    p2.position.set(0.85, -0.1, 0.1);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), cloudMat);
    p3.position.set(-0.8, -0.12, -0.05);
    c.add(p1, p2, p3);
    c.position.set(cx, cy, cz);
    c.scale.setScalar(s);
    cloudsGroup.add(c);
  }
  root.add(cloudsGroup);

  // Glowing 3D Sun (positioned so it's visible through Bedroom window & in 360°!)
  const sunGroup = new THREE.Group();
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe066 })
  );
  sunGroup.add(sunMesh);
  sunGroup.position.set(-3.2, 4.4, -12.5);
  root.add(sunGroup);

  // Glowing 3D Crescent Moon
  const moonGroup = new THREE.Group();
  const moonMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.28, 14, 24, Math.PI * 1.25),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  moonMesh.rotation.z = Math.PI * 0.7;
  moonGroup.add(moonMesh);
  moonGroup.position.set(-2.6, 3.6, -12.0);
  moonGroup.visible = false;
  root.add(moonGroup);

  // Twinkling 3D Stars
  const starsGroup = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  for (let i = 0; i < 36; i++) {
    const theta = (i / 36) * Math.PI * 2;
    const radius = 12 + (i % 4) * 2.2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 + (i % 3) * 0.04), starMat);
    star.position.set(Math.cos(theta) * radius, 2.2 + (i % 6) * 1.25, Math.sin(theta) * radius);
    starsGroup.add(star);
  }
  starsGroup.visible = false;
  root.add(starsGroup);

  return {
    root,
    walkableFloors,
    waterMesh,
    bedSpot: new THREE.Vector3(-2.45, 0.56, -3.45),
    tubSpot: new THREE.Vector3(-3.3, 0.42, 1.5),
    diningSpot: new THREE.Vector3(2.8, 0.04, 2.75),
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
    cloudsGroup
  };
}
