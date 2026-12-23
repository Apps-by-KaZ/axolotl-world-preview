// Town state: collected toys & goodies ("Moje věci") and the daily free gift. Local only, no network.
const KEY = "axopaxo_town_v1";
export interface TownData { bag: string[]; carried: string | null; giftDate: string; giftCount: number }

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

function load(): TownData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<TownData>;
      return { bag: Array.isArray(d.bag) ? d.bag.slice(0, 60) : [], carried: d.carried ?? null, giftDate: d.giftDate ?? "", giftCount: d.giftCount ?? 0 };
    }
  } catch { /* ignore */ }
  return { bag: [], carried: null, giftDate: "", giftCount: 0 };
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
  markGiftOpened(): void { this.data.giftDate = localDate(); this.data.giftCount++; this.save(); }
};
