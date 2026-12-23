// Town state: collected toys & goodies ("Moje věci") and the daily free gift. Local only, no network.
const KEY = "axopaxo_town_v1";
export interface TownData { bag: string[]; carried: string | null; giftDate: string; giftCount: number; chest: string[] }

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

function load(): TownData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<TownData>;
      return { bag: Array.isArray(d.bag) ? d.bag.slice(0, 60) : [], carried: d.carried ?? null, giftDate: d.giftDate ?? "", giftCount: d.giftCount ?? 0, chest: Array.isArray(d.chest) ? d.chest.slice(0, 80) : [] };
    }
  } catch { /* ignore */ }
  return { bag: [], carried: null, giftDate: "", giftCount: 0, chest: [] };
}

export const townStore = {
  data: load(),
  save(): void { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* ignore */ } },
  /** Every single day (Mon to Sun) a new free gift waits on the counter. */
  giftReadyToday(): boolean { return this.data.giftDate !== localDate(); },
  takeItem(id: string): void {
    this.data.bag.push(id);
    if (this.data.bag.length > 60) this.data.bag.shift();
    this.data.carried = id;
    this.save();
  },
  setCarried(id: string | null): void { this.data.carried = id; this.save(); },
  /** Gift Chest: Dárkovna gifts land here automatically. */
  addToChest(id: string): void { this.data.chest.push(id); if (this.data.chest.length > 80) this.data.chest.shift(); if (!this.data.bag.includes(id)) this.data.bag.push(id); this.save(); },
  takeFromChest(id: string): boolean {
    const i = this.data.chest.indexOf(id); if (i < 0) return false;
    this.data.chest.splice(i, 1);
    if (this.data.carried) this.data.chest.push(this.data.carried);
    this.data.carried = id; this.save(); return true;
  },
  storeCarriedInChest(): string | null { const c = this.data.carried; if (!c) return null; this.data.chest.push(c); this.data.carried = null; this.save(); return c; },
  markGiftOpened(): void { this.data.giftDate = localDate(); this.data.giftCount++; this.save(); }
};
