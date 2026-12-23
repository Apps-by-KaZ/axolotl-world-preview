import type { Lang } from "../i18n";

export type RoomId =
  | "bathroom"
  | "dining"
  | "bedroom"
  | "playroom"
  | "wardrobe"
  | "pool"
  | "kumbal"
  | "garden"
  | "shop"
  | "town"
  | "gifthouse"
  | "school";

export type TimeOfDay = "day" | "night";
export type CameraMode = "overview" | "room";
export type ColorId = "pink" | "aqua" | "golden" | "lavender" | "mint" | "peach" | "pearl" | "rainbow";

export type OutfitCategory = "casual" | "wedding" | "halloween";
export type OutfitId =
  | "none"
  | "hoodie"
  | "overalls"
  | "sundress"
  | "wedding_dress"
  | "tuxedo"
  | "pumpkin"
  | "wizard"
  | "bat";

export type AccessorySlot = "head" | "eyes" | "neck" | "back";
export type AccessoryId =
  | "bow"
  | "crown"
  | "flower_wreath"
  | "star_clips"
  | "sunglasses"
  | "goggles"
  | "scarf"
  | "backpack";

export type NeedKey = "cleanliness" | "hunger" | "energy" | "happiness";

export interface ColorDef {
  id: ColorId;
  bodyHex: number;
  bellyHex: number;
  gillHex: number;
  swatchCss: string;
  rainbow?: boolean;
}

export const AXOLOTL_COLORS: ColorDef[] = [
  { id: "pink", bodyHex: 0xf7a8c4, bellyHex: 0xffe3ee, gillHex: 0xf25c96, swatchCss: "linear-gradient(135deg,#f7a8c4,#f25c96)" },
  { id: "aqua", bodyHex: 0x7dd9ed, bellyHex: 0xd9f7fc, gillHex: 0x1ea8bf, swatchCss: "linear-gradient(135deg,#7dd9ed,#1ea8bf)" },
  { id: "golden", bodyHex: 0xf7d574, bellyHex: 0xfff5d4, gillHex: 0xf59718, swatchCss: "linear-gradient(135deg,#f7d574,#f59718)" },
  { id: "lavender", bodyHex: 0xc8b4f7, bellyHex: 0xefe7ff, gillHex: 0x8b68eb, swatchCss: "linear-gradient(135deg,#c8b4f7,#8b68eb)" },
  { id: "mint", bodyHex: 0x8ae8cb, bellyHex: 0xe0faf1, gillHex: 0x1cbf8e, swatchCss: "linear-gradient(135deg,#8ae8cb,#1cbf8e)" },
  { id: "peach", bodyHex: 0xf7c099, bellyHex: 0xffece0, gillHex: 0xf2714b, swatchCss: "linear-gradient(135deg,#f7c099,#f2714b)" },
  { id: "pearl", bodyHex: 0xf0eef2, bellyHex: 0xfbf9fc, gillHex: 0xf484a3, swatchCss: "linear-gradient(135deg,#f7f5f8,#f7c6da)" },
  { id: "rainbow", bodyHex: 0xf7b8f5, bellyHex: 0xfffaf5, gillHex: 0x8ce8f7, swatchCss: "linear-gradient(135deg,#ffadad,#ffd6a5,#fdffb6,#caffbf,#9bf6ff,#bdb2ff)", rainbow: true }
];

export interface OutfitDef {
  id: OutfitId;
  category: OutfitCategory;
  icon: string;
  swatchCss: string;
  costPearls: number;
}

export const OUTFITS: OutfitDef[] = [
  // Casual (Civilní)
  { id: "hoodie", category: "casual", icon: "🧥", swatchCss: "linear-gradient(135deg,#99f6e4,#5eead4)", costPearls: 0 },
  { id: "overalls", category: "casual", icon: "👖", swatchCss: "linear-gradient(135deg,#60a5fa,#3b82f6)", costPearls: 0 },
  { id: "sundress", category: "casual", icon: "👗", swatchCss: "linear-gradient(135deg,#fda4af,#fb7185)", costPearls: 0 },
  // Wedding & Formal (Svatba)
  { id: "wedding_dress", category: "wedding", icon: "👰", swatchCss: "linear-gradient(135deg,#fff7ed,#fce7f3)", costPearls: 0 },
  { id: "tuxedo", category: "wedding", icon: "🤵", swatchCss: "linear-gradient(135deg,#475569,#1e293b)", costPearls: 0 },
  // Halloween
  { id: "pumpkin", category: "halloween", icon: "🎃", swatchCss: "linear-gradient(135deg,#fb923c,#ea580c)", costPearls: 0 },
  { id: "wizard", category: "halloween", icon: "🧙", swatchCss: "linear-gradient(135deg,#7c3aed,#312e81)", costPearls: 0 },
  { id: "bat", category: "halloween", icon: "🦇", swatchCss: "linear-gradient(135deg,#581c87,#1e1b4b)", costPearls: 0 }
];

export interface AccessoryDef {
  id: AccessoryId;
  slot: AccessorySlot;
  icon: string;
  costPearls: number;
}

export const ACCESSORIES: AccessoryDef[] = [
  { id: "bow", slot: "head", icon: "🎀", costPearls: 0 },
  { id: "crown", slot: "head", icon: "👑", costPearls: 0 },
  { id: "flower_wreath", slot: "head", icon: "🌸", costPearls: 0 },
  { id: "star_clips", slot: "head", icon: "⭐", costPearls: 0 },
  { id: "sunglasses", slot: "eyes", icon: "🕶️", costPearls: 0 },
  { id: "goggles", slot: "eyes", icon: "🥽", costPearls: 0 },
  { id: "scarf", slot: "neck", icon: "🧣", costPearls: 0 },
  { id: "backpack", slot: "back", icon: "🎒", costPearls: 0 }
];

export const STAGE_XP_THRESHOLDS = [0, 1, 45, 110, 200];

export interface GameStateData {
  lang: Lang;
  introSeen: boolean;
  stage: number;
  eggTaps: number;
  xp: number;
  pearls: number;
  careCount: number;
  colorId: ColorId;
  ownedOutfits: OutfitId[];
  equippedOutfit: OutfitId;
  ownedItems: AccessoryId[];
  equipped: Partial<Record<AccessorySlot, AccessoryId>>;
  activeRoom: RoomId;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  previewUnlockDoors: boolean;
  muted: boolean;
  needs: Record<NeedKey, number>;
}

const STORAGE_KEY = "axopaxo_3d_v3";

function createDefaultState(): GameStateData {
  return {
    lang: "cz",
    introSeen: false,
    stage: 0,
    eggTaps: 0,
    xp: 0,
    pearls: 40,
    careCount: 0,
    colorId: "pink",
    ownedOutfits: ["hoodie", "overalls", "sundress", "wedding_dress", "tuxedo", "pumpkin", "wizard", "bat"],
    equippedOutfit: "sundress",
    ownedItems: ["bow", "crown", "flower_wreath", "star_clips", "sunglasses", "goggles", "scarf", "backpack"],
    equipped: { head: "bow" },
    activeRoom: "bathroom",
    timeOfDay: "day",
    cameraMode: "room",
    previewUnlockDoors: true,
    muted: false,
    needs: {
      cleanliness: 65,
      hunger: 68,
      energy: 82,
      happiness: 72
    }
  };
}

type Listener = (state: GameStateData) => void;

export class GameStore {
  private state: GameStateData;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = this.load();
  }

  private load(): GameStateData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw) as Partial<GameStateData>;
      const def = createDefaultState();
      return {
        ...def,
        ...parsed,
        previewUnlockDoors: true,
        needs: { ...def.needs, ...(parsed.needs ?? {}) },
        equipped: { ...(parsed.equipped ?? def.equipped) },
        ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : def.ownedItems,
        ownedOutfits: Array.isArray(parsed.ownedOutfits) ? parsed.ownedOutfits : def.ownedOutfits
      };
    } catch {
      return createDefaultState();
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore private browsing quota errors
    }
  }

  get(): GameStateData {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.save();
    for (const fn of this.listeners) fn(this.state);
  }

  setLang(lang: Lang): void {
    this.state.lang = lang;
    this.emit();
  }

  markIntroSeen(): void {
    if (!this.state.introSeen) {
      this.state.introSeen = true;
      this.emit();
    }
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted;
    this.emit();
  }

  setPreviewUnlockDoors(unlocked: boolean): void {
    this.state.previewUnlockDoors = unlocked;
    this.emit();
  }

  setRoom(room: RoomId): void {
    this.state.activeRoom = room;
    this.emit();
  }

  setTimeOfDay(tod: TimeOfDay): void {
    this.state.timeOfDay = tod;
    this.emit();
  }

  setCameraMode(mode: CameraMode): void {
    this.state.cameraMode = mode;
    this.emit();
  }

  setColor(colorId: ColorId): void {
    this.state.colorId = colorId;
    this.emit();
  }

  setOutfit(outfitId: OutfitId): void {
    if (outfitId !== "none" && !this.state.ownedOutfits.includes(outfitId)) {
      this.state.ownedOutfits.push(outfitId);
    }
    this.state.equippedOutfit = outfitId;
    this.emit();
  }

  tapEgg(): { hatched: boolean; tapsLeft: number } {
    if (this.state.stage > 0) return { hatched: false, tapsLeft: 0 };
    this.state.eggTaps += 1;
    const required = 3;
    if (this.state.eggTaps >= required) {
      this.state.stage = 1;
      this.state.xp = 5;
      this.state.pearls += 10;
      this.emit();
      return { hatched: true, tapsLeft: 0 };
    }
    this.emit();
    return { hatched: false, tapsLeft: required - this.state.eggTaps };
  }

  addReward(xpGain: number, pearlGain: number, needUpdates?: Partial<Record<NeedKey, number>>): { evolvedTo: number | null } {
    if (this.state.stage === 0) return { evolvedTo: null };
    this.state.xp += xpGain;
    this.state.pearls += pearlGain;
    this.state.careCount += 1;
    if (needUpdates) {
      for (const [k, delta] of Object.entries(needUpdates) as [NeedKey, number][]) {
        this.state.needs[k] = Math.max(20, Math.min(100, this.state.needs[k] + delta));
      }
    }
    for (const k of ["cleanliness", "hunger", "energy", "happiness"] as NeedKey[]) {
      if (!needUpdates || !(k in needUpdates)) {
        this.state.needs[k] = Math.max(35, this.state.needs[k] - 2);
      }
    }

    let evolvedTo: number | null = null;
    while (this.state.stage < 4 && this.state.xp >= STAGE_XP_THRESHOLDS[this.state.stage + 1]) {
      this.state.stage += 1;
      this.state.pearls += 15;
      evolvedTo = this.state.stage;
    }
    this.emit();
    return { evolvedTo };
  }

  getLowestNeed(): { key: NeedKey; value: number } {
    const entries = Object.entries(this.state.needs) as [NeedKey, number][];
    entries.sort((a, b) => a[1] - b[1]);
    return { key: entries[0][0], value: entries[0][1] };
  }

  unlockItem(id: AccessoryId, cost: number): boolean {
    if (this.state.ownedItems.includes(id)) return true;
    if (this.state.pearls < cost) return false;
    this.state.pearls -= cost;
    this.state.ownedItems.push(id);
    this.emit();
    return true;
  }

  toggleEquip(id: AccessoryId): void {
    const def = ACCESSORIES.find((a) => a.id === id);
    if (!def) return;
    if (!this.state.ownedItems.includes(id)) this.state.ownedItems.push(id);
    if (this.state.equipped[def.slot] === id) {
      delete this.state.equipped[def.slot];
    } else {
      this.state.equipped[def.slot] = id;
    }
    this.emit();
  }

  getPrestigeStars(): number {
    const score = this.state.stage * 20 + this.state.ownedOutfits.length * 4 + Math.min(30, this.state.careCount * 2);
    if (score >= 110) return 5;
    if (score >= 80) return 4;
    if (score >= 50) return 3;
    if (score >= 25) return 2;
    return 1;
  }

  getNextStageProgress(): { current: number; next: number; ratio: number } {
    if (this.state.stage === 0) return { current: this.state.eggTaps, next: 3, ratio: this.state.eggTaps / 3 };
    if (this.state.stage >= 4) return { current: this.state.xp, next: STAGE_XP_THRESHOLDS[4], ratio: 1 };
    const min = STAGE_XP_THRESHOLDS[this.state.stage];
    const max = STAGE_XP_THRESHOLDS[this.state.stage + 1];
    const ratio = Math.max(0, Math.min(1, (this.state.xp - min) / (max - min)));
    return { current: this.state.xp, next: max, ratio };
  }

  resetToEgg(): void {
    const lang = this.state.lang;
    const muted = this.state.muted;
    const previewUnlockDoors = this.state.previewUnlockDoors;
    this.state = createDefaultState();
    this.state.lang = lang;
    this.state.muted = muted;
    this.state.previewUnlockDoors = previewUnlockDoors;
    this.state.introSeen = true;
    this.emit();
  }
}
