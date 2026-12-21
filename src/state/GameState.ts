import type { Lang } from "../i18n";

export type RoomId = "bathroom" | "dining" | "bedroom" | "playroom";
export type TimeOfDay = "day" | "night";
export type CameraMode = "room" | "panorama";
export type ColorId = "pink" | "aqua" | "golden" | "lavender" | "mint" | "peach" | "pearl" | "rainbow";
export type AccessorySlot = "head" | "eyes" | "back";
export type AccessoryId = "bow" | "crown" | "sunglasses" | "goggles" | "hat" | "backpack" | "starcape";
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
  { id: "pink", bodyHex: 0xffb3cf, bellyHex: 0xffe4ef, gillHex: 0xff5f9e, swatchCss: "linear-gradient(135deg,#ffb3cf,#ff6fa8)" },
  { id: "aqua", bodyHex: 0x8be9fd, bellyHex: 0xdffaff, gillHex: 0x22b8cf, swatchCss: "linear-gradient(135deg,#8be9fd,#22b8cf)" },
  { id: "golden", bodyHex: 0xffe082, bellyHex: 0xfff8dc, gillHex: 0xff9f1c, swatchCss: "linear-gradient(135deg,#ffe082,#ffaa33)" },
  { id: "lavender", bodyHex: 0xd0bfff, bellyHex: 0xf3ecff, gillHex: 0x9775fa, swatchCss: "linear-gradient(135deg,#d0bfff,#9775fa)" },
  { id: "mint", bodyHex: 0x96f2d7, bellyHex: 0xe6fcf5, gillHex: 0x20c997, swatchCss: "linear-gradient(135deg,#96f2d7,#20c997)" },
  { id: "peach", bodyHex: 0xffcba4, bellyHex: 0xfff0e5, gillHex: 0xff7b54, swatchCss: "linear-gradient(135deg,#ffcba4,#ff7b54)" },
  { id: "pearl", bodyHex: 0xf8f9fa, bellyHex: 0xffffff, gillHex: 0xff8fab, swatchCss: "linear-gradient(135deg,#ffffff,#ffd6e7)" },
  { id: "rainbow", bodyHex: 0xffc6ff, bellyHex: 0xfffffc, gillHex: 0x9bf6ff, swatchCss: "linear-gradient(135deg,#ffadad,#ffd6a5,#fdffb6,#caffbf,#9bf6ff,#bdb2ff)", rainbow: true }
];

export interface AccessoryDef {
  id: AccessoryId;
  slot: AccessorySlot;
  icon: string;
  costPearls: number;
  isFamilyPack?: boolean;
}

export const ACCESSORIES: AccessoryDef[] = [
  { id: "bow", slot: "head", icon: "🎀", costPearls: 0 },
  { id: "crown", slot: "head", icon: "👑", costPearls: 20 },
  { id: "hat", slot: "head", icon: "🎩", costPearls: 25 },
  { id: "sunglasses", slot: "eyes", icon: "🕶️", costPearls: 15 },
  { id: "goggles", slot: "eyes", icon: "🥽", costPearls: 20 },
  { id: "backpack", slot: "back", icon: "🎒", costPearls: 30 },
  { id: "starcape", slot: "back", icon: "✨", costPearls: 0, isFamilyPack: true }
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
  ownedItems: AccessoryId[];
  equipped: Partial<Record<AccessorySlot, AccessoryId>>;
  activeRoom: RoomId;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  muted: boolean;
  needs: Record<NeedKey, number>;
}

const STORAGE_KEY = "axodream_3d_alpha_v2";

function createDefaultState(): GameStateData {
  return {
    lang: "cz",
    introSeen: false,
    stage: 0,
    eggTaps: 0,
    xp: 0,
    pearls: 30,
    careCount: 0,
    colorId: "pink",
    ownedItems: ["bow"],
    equipped: {},
    activeRoom: "bathroom",
    timeOfDay: "day",
    cameraMode: "room",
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
        needs: { ...def.needs, ...(parsed.needs ?? {}) },
        equipped: { ...(parsed.equipped ?? {}) },
        ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : def.ownedItems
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
    // Gentle gradual decay of other needs so kids always have fun care actions to do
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

  grantPreviewItem(id: AccessoryId): void {
    if (!this.state.ownedItems.includes(id)) {
      this.state.ownedItems.push(id);
    }
    const def = ACCESSORIES.find((a) => a.id === id);
    if (def) this.state.equipped[def.slot] = id;
    this.emit();
  }

  toggleEquip(id: AccessoryId): void {
    const def = ACCESSORIES.find((a) => a.id === id);
    if (!def || !this.state.ownedItems.includes(id)) return;
    if (this.state.equipped[def.slot] === id) {
      delete this.state.equipped[def.slot];
    } else {
      this.state.equipped[def.slot] = id;
    }
    this.emit();
  }

  getPrestigeStars(): number {
    const score = this.state.stage * 20 + this.state.ownedItems.length * 10 + Math.min(30, this.state.careCount * 2);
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
    this.state = createDefaultState();
    this.state.lang = lang;
    this.state.muted = muted;
    this.state.introSeen = true;
    this.emit();
  }
}
