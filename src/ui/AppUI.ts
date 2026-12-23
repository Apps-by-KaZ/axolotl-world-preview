import { addToBasket, makeShopItem, FRIEND_NAMES, SHOP_ITEM_NAMES, type FriendId, type ShopItemKind } from "../scene/KitchenShop";
import { makeToy, setGiftReady, TOY_KINDS, TOY_NAMES, type ToyKind } from "../scene/Town";
import { townStore } from "../state/TownStore";
import type * as THREE from "three";
import { toggleTvChannel, pokeMirror } from "../scene/WorldBuilder";
import { t } from "../i18n";
import {
  ACCESSORIES,
  AXOLOTL_COLORS,
  OUTFITS,
  type AccessoryId,
  type ColorId,
  type GameStateData,
  type GameStore,
  type OutfitId,
  type RoomId
} from "../state/GameState";
import type { AudioManager } from "../audio/AudioManager";
import type { SceneController } from "../scene/SceneController";
import type { FoodType } from "../scene/EffectsManager";
import type { DoorId } from "../scene/WorldBuilder";
const DOOR_FOR_ROOM: Partial<Record<RoomId, DoorId>> = { bathroom: "door_pool", pool: "door_pool", playroom: "door_spa", kumbal: "door_spa", bedroom: "door_wardrobe", wardrobe: "door_wardrobe", garden: "door_garden", shop: "door_garden", town: "door_garden", gifthouse: "door_garden", school: "door_garden" };
import { renderIcon3D, renderPointingHandSvg, type Icon3DKey } from "./Icons3D";
import { ColoringModal } from "./ColoringModal";
import { RetroGameModal } from "./RetroGameModal";

type ModalKind = null | "wardrobe" | "school" | "photo" | "parentGate" | "parentSettings";
type WardrobeTab = "color" | "casual" | "wedding" | "halloween" | "accessories";
type ActiveMinigame = null | "bubbles" | "singing";

const TOWN_ROOMS: Set<RoomId> = new Set(["town", "shop", "gifthouse", "school"]);
const PREVIEW_ROOMS: Set<RoomId> = new Set(["wardrobe", "pool", "garden", "shop", "town", "gifthouse", "school"]);

const SHOP_EMOJI: Record<string, string> = { apple: "🍎", banana: "🍌", juice: "🧃", milk: "🥛", chips: "🍿", pastry: "🧁", teddy: "🧸", ball: "⚽", smoothie: "🥤", icecream: "🍦" };
function itemInfo(id: string, en: boolean): { emoji: string; name: string } {
  const [type, kind] = id.split(":");
  if (type === "toy") { const n = TOY_NAMES[kind as ToyKind]; return { emoji: n?.[2] ?? "🎁", name: n ? n[en ? 1 : 0] : kind }; }
  const n = SHOP_ITEM_NAMES[kind as ShopItemKind]; return { emoji: SHOP_EMOJI[kind] ?? "🛍️", name: n ? n[en ? 1 : 0] : kind };
}
function itemMesh(id: string): THREE.Group {
  const [type, kind] = id.split(":");
  const g = type === "toy" ? makeToy(kind as ToyKind) : makeShopItem(kind as ShopItemKind);
  g.scale.multiplyScalar(type === "toy" ? 1.15 : 1.7);
  return g;
}

export class AppUI {
  private root: HTMLElement;
  private store: GameStore;
  private scene: SceneController;
  private audio: AudioManager;

  private modal: ModalKind = null;
  private bagOpen = false;
  private chestOpen = false;
  private basketPicked: ShopItemKind[] = [];
  private fridgeOpen = false;

  setFridgeOpen(open: boolean): void {
    if (this.fridgeOpen === open) return;
    this.fridgeOpen = open;
    this.render();
  }
  private coloringModal = new ColoringModal();
  private retroGameModal = new RetroGameModal();
  private wardrobeTab: WardrobeTab = "casual";
  private minigame: ActiveMinigame = null;
  private bubbleScore = 0;

  private toastText = "";
  private toastTimer = 0;
  private postcardDataUrl = "";

  private tourStep: number | null = null;
  private activeJoyPointerId: number | null = null;
  private activeJoyTouchId: number | null = null;
  private hintPos: { x: number; y: number } | null = null;
  private hintCycle = 0;

  private gateA = 6;
  private gateB = 4;
  private gateError = false;
  private gateOnSuccess: (() => void) | null = null;

  constructor(root: HTMLElement, store: GameStore, scene: SceneController, audio: AudioManager) {
    this.root = root;
    this.store = store;
    this.scene = scene;
    this.audio = audio;

    window.addEventListener("pointerdown", this.onGlobalPointerDown, { capture: true });
    window.addEventListener("pointermove", this.onGlobalJoyPointerMove);
    window.addEventListener("pointerup", this.onGlobalJoyPointerUp);
    window.addEventListener("pointercancel", this.onGlobalJoyReset);
    window.addEventListener("touchend", this.onGlobalJoyTouchEnd, { passive: true });
    window.addEventListener("touchcancel", this.onGlobalJoyTouchEnd, { passive: true });

    this.store.subscribe(() => this.render());
    setGiftReady(townStore.giftReadyToday());
    if (townStore.data.carried) this.scene.setCarried(itemMesh(townStore.data.carried));
    this.render();
  }

  private updateJoyFromClient(cx: number, cy: number): void {
    const zone = this.root.querySelector<HTMLElement>("[data-joystick]");
    const knob = this.root.querySelector<HTMLElement>("[data-joystick-knob]");
    if (!zone || !knob) {
      this.onGlobalJoyReset();
      return;
    }
    const maxR = 32;
    const rect = zone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    this.scene.setJoystickVector(dx / maxR, dy / maxR);
  }

  private onGlobalJoyPointerMove = (ev: PointerEvent): void => {
    if (this.activeJoyPointerId !== ev.pointerId) return;
    ev.stopPropagation();
    ev.preventDefault();
    this.updateJoyFromClient(ev.clientX, ev.clientY);
  };

  private onGlobalJoyPointerUp = (ev: PointerEvent): void => {
    if (this.activeJoyPointerId !== ev.pointerId) return;
    this.onGlobalJoyReset();
  };

  private onGlobalJoyTouchEnd = (): void => {
    if (this.activeJoyTouchId !== null || this.activeJoyPointerId !== null) {
      this.onGlobalJoyReset();
    }
  };

  private onGlobalJoyReset = (): void => {
    this.activeJoyPointerId = null;
    this.activeJoyTouchId = null;
    const knob = this.root.querySelector<HTMLElement>("[data-joystick-knob]");
    if (knob) knob.style.transform = "translate(0px, 0px)";
    this.scene.setJoystickVector(0, 0);
  };

  private onGlobalPointerDown = (ev: PointerEvent): void => {
    if (!this.hintPos) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest("[data-hint-btn]")) return;
    this.hintPos = null;
    this.render();
  };

  setTourStep(step: number | null): void {
    this.tourStep = step;
    if (step !== null) {
      this.audio.playTourChime(step);
    } else {
      this.store.markIntroSeen();
    }
    this.render();
  }

  dismissTourIfActive(): void {
    if (this.tourStep === null) return;
    this.store.markIntroSeen();
    const s = this.store.get();
    this.store.setCameraMode("room");
    this.scene.stopIntroTour(s.activeRoom, "room");
  }

  /** An animal friend noticed the axolotl walking close. */
  onFriendGreet(id: FriendId): void {
    this.audio.playFriend(id);
  }

  showToast(text: string, ms = 2600): void {
    this.toastText = text;
    window.clearTimeout(this.toastTimer);
    this.render();
    this.toastTimer = window.setTimeout(() => {
      this.toastText = "";
      this.render();
    }, ms);
  }

  onBubblePopped(): void {
    if (this.minigame !== "bubbles") return;
    this.bubbleScore += 1;
    this.audio.playPop();
    const { evolvedTo } = this.store.addReward(3, 2, { happiness: 4 });
    if (evolvedTo !== null) {
      const s = this.store.get();
      this.showToast(t(s.lang).hud.evolvedBanner.replace("{stage}", t(s.lang).stages[evolvedTo]), 3400);
      this.audio.playVoice("hatch");
    }
    this.render();
  }

  handleEggTap(): void {
    const s = this.store.get();
    if (s.stage > 0) return;
    const res = this.store.tapEgg();
    this.scene.triggerEggTap(this.store.get().eggTaps, res.hatched);
    if (res.hatched) {
      this.audio.playVoice("hatch");
      this.showToast(t(s.lang).hud.hatchedBanner, 3500);
    } else {
      this.audio.playEggTap();
    }
  }

  /** Hold a toy / goodie and optionally drop it into "Moje věci". */
  private carry(id: string, addToBag: boolean): void {
    if (addToBag) townStore.takeItem(id); else townStore.setCarried(id);
    this.scene.setCarried(itemMesh(id));
  }

  private setChest(open: boolean): void {
    this.chestOpen = open;
    const uniq = townStore.data.chest.slice().reverse().filter((id, i, a) => a.indexOf(id) === i);
    this.scene.setGiftChestOpen(open, open ? uniq.map((id) => itemMesh(id)) : []);
  }

  private renderChest(s: GameStateData): string {
    if (!this.chestOpen) return "";
    const en = s.lang === "en";
    const counts = new Map<string, number>();
    for (const id of townStore.data.chest) counts.set(id, (counts.get(id) ?? 0) + 1);
    const carried = townStore.data.carried;
    const ci = carried ? itemInfo(carried, en) : null;
    return `<div class="bag-panel chest-panel">
      <div class="bag-title">🎁 ${en ? "Gift Chest" : "Truhla na dárky"}</div>
      <div class="chest-grid">
        ${counts.size ? [...counts.entries()].reverse().map(([id, n]) => { const i = itemInfo(id, en); return `<button class="chest-item" data-action="gift_chest_take:${id}" title="${i.name}"><span class="chest-emoji">${i.emoji}</span><span class="chest-name">${i.name}${n > 1 ? " ×" + n : ""}</span><span class="chest-take">✋ ${en ? "Take" : "Vzít si"}</span></button>`; }).join("") : `<span class="bag-empty">${en ? "Empty for now: unwrap a gift in the Gift House!" : "Zatím prázdná: rozbal dárek v Dárkovně!"}</span>`}
      </div>
      <div class="bag-row">
        ${ci ? `<button class="bag-btn" data-action="gift_chest_store">${ci.emoji} ${en ? "Put in chest" : "Uložit do truhly"}</button>` : ""}
        <button class="bag-btn" data-action="gift_chest_close">✅ ${en ? "Close" : "Zavřít"}</button>
      </div>
    </div>`;
  }

  private renderBag(s: GameStateData): string {
    if (!this.bagOpen) return "";
    const en = s.lang === "en";
    const seen = new Set<string>();
    const uniq = townStore.data.bag.slice().reverse().filter((id) => (seen.has(id) ? false : (seen.add(id), true)));
    return `<div class="bag-panel">
      <div class="bag-title">🎒 ${en ? "My things" : "Moje věci"}</div>
      <div class="bag-grid">
        ${uniq.length ? uniq.map((id) => { const i = itemInfo(id, en); return `<button class="bag-item ${townStore.data.carried === id ? "on" : ""}" data-action="bag_pick:${id}" title="${i.name}">${i.emoji}</button>`; }).join("") : `<span class="bag-empty">${en ? "Empty: take toys from the Shop or the Gift House!" : "Zatím prázdno: vezmi si hračky v Obchodě nebo v Dárkovně!"}</span>`}
      </div>
      <div class="bag-row">
        <button class="bag-btn" data-action="bag_none">✋ ${en ? "Hands free" : "Nic nenosit"}</button>
        <button class="bag-btn" data-action="bag_toggle">✅ ${en ? "Close" : "Zavřít"}</button>
      </div>
    </div>`;
  }

  /** Town & gift & school taps. Returns true when handled. */
  private handleTownTag(tag: string): boolean {
    const s = this.store.get();
    const en = s.lang === "en";
    if (tag === "town_gate" || tag === "town_welcome" || tag === "town_out") {
      this.enterRoom("town");
      this.showToast(en ? "Off we go to the Town! 🏘️" : "Jdeme do městečka! 🏘️", 2000);
      return true;
    }
    if (tag === "town_home") { this.enterRoom("garden"); this.showToast(en ? "Going home! 🏠" : "Jdeme domů! 🏠", 2000); return true; }
    if (tag === "town_go_shop") { this.enterRoom("shop"); this.showToast(t(s.lang).speech.shopWelcome); return true; }
    if (tag === "town_go_gift") { this.enterRoom("gifthouse"); this.showToast(en ? "Welcome to the Gift House! 🎁" : "Vítej v Dárkovně! 🎁"); return true; }
    if (tag === "town_go_school") { this.enterRoom("school"); this.showToast(en ? "Welcome to school! 🏫" : "Vítej ve škole! 🏫"); return true; }
    if (tag === "gift_shelf") { this.audio.playPop(); this.showToast(en ? "A new toy waits in the gift box every day! 🎁" : "Každý den čeká v dárečku nová hračka! 🎁", 2400); return true; }
    if (tag === "gift_chest" || tag === "gift_chest_close") {
      const open = tag === "gift_chest" ? !this.chestOpen : false;
      if (open && this.store.get().activeRoom !== "playroom") this.enterRoom("playroom");
      this.audio.playTone(open ? 220 : 180, 0.1, "triangle", 0.12, 0);
      this.audio.playMelody(open ? [783.99, 1046.5, 1318.5] : [1046.5, 783.99], 0.08, "sine", 0.09);
      this.bagOpen = false;
      this.setChest(open);
      if (open) this.scene.walkToGiftChest(() => {});
      this.render();
      return true;
    }
    if (tag.startsWith("gift_chest_take:")) {
      const id = tag.slice(16);
      if (townStore.takeFromChest(id)) {
        this.audio.playPop();
        this.scene.setCarried(itemMesh(id));
        this.setChest(true);
        this.showToast(en ? `You take ${itemInfo(id, en).name} to play with! ✨` : `Bereš si na hraní: ${itemInfo(id, en).name}! ✨`, 2200);
      }
      this.render();
      return true;
    }
    if (tag === "gift_chest_store") {
      const c = townStore.storeCarriedInChest();
      if (c) {
        this.audio.playMelody([523.25, 659.25, 783.99], 0.08, "sine", 0.1);
        this.scene.setCarried(null);
        this.setChest(true);
        this.showToast(en ? "Tucked safely into the Gift Chest! 🎁" : "Uloženo do truhly na dárky! 🎁", 2200);
      }
      this.render();
      return true;
    }
    if (tag === "gift_box") {
      if (!townStore.giftReadyToday()) {
        this.audio.playPop();
        this.showToast(en ? "You already unwrapped today's gift. Tomorrow a new one is waiting! 💝" : "Dnešní dáreček už máš rozbalený. Zítra tu bude nový! 💝", 2800);
        return true;
      }
      const kind = TOY_KINDS[townStore.data.giftCount % TOY_KINDS.length];
      townStore.markGiftOpened();
      this.audio.playPop();
      this.scene.performGiftUnwrap(kind, () => {
        this.audio.playMelody([659.25, 783.99, 1046.5, 1318.5], 0.1, "sine", 0.12);
        townStore.addToChest("toy:" + kind);
        this.store.addReward(5, 2, { happiness: 10 });
        const nm = TOY_NAMES[kind][en ? 1 : 0];
        this.showToast(en ? `Surprise! A ${nm}! It's waiting in your Gift Chest in the Playroom 🎁✨` : `Překvapení! ${nm[0].toUpperCase() + nm.slice(1)}! Čeká na tebe v truhle v herně 🎁✨`, 3200);
      });
      return true;
    }
    if (tag === "school_class") {
      this.audio.playPop();
      this.modal = "school";
      this.render();
      return true;
    }
    if (tag === "shop_take") {
      const pool: ShopItemKind[] = ["teddy", "ball", "icecream", "pastry", "apple", "juice"];
      const kind = pool[Math.floor(Math.random() * pool.length)];
      this.audio.playPop();
      this.scene.performShopPick();
      this.carry("shop:" + kind, true);
      const nm = SHOP_ITEM_NAMES[kind][en ? 1 : 0];
      this.showToast(en ? `You take ${nm} along! 🎒` : `Bereš si s sebou: ${nm}! 🎒`, 2200);
      return true;
    }
    if (tag === "bag_toggle") { this.audio.playPop(); this.bagOpen = !this.bagOpen; this.render(); return true; }
    if (tag === "bag_none") { townStore.setCarried(null); this.scene.setCarried(null); this.render(); return true; }
    if (tag.startsWith("bag_pick:")) { this.audio.playPop(); this.carry(tag.slice(9), false); this.render(); return true; }
    return false;
  }

  toggleDoor(id: DoorId): void {
    const open = this.scene.toggleDoor(id);
    this.audio.playDoorLatch(!open);
    const en = this.store.get().lang === "en";
    this.showToast(open ? (en ? "Door open 🚪" : "Dveře otevřené 🚪") : (en ? "Door closed 🚪" : "Dveře zavřené 🚪"), 1600);
    this.render();
  }

  enterRoom(room: RoomId): void {
    if (room !== "playroom" && this.chestOpen) this.setChest(false);
    // Walking to or from a room behind a closed door opens it first so the axolotl never gets stuck.
    for (const r of [this.store.get().activeRoom, room]) {
      const d = DOOR_FOR_ROOM[r];
      if (d && !this.scene.isDoorOpen(d)) { this.scene.setDoorOpen(d, true); this.audio.playDoorLatch(false); }
    }
    const s = this.store.get();
    const tr = t(s.lang);
    if (PREVIEW_ROOMS.has(room) && !s.previewUnlockDoors) {
      const doorMap: Record<string, DoorId> = { wardrobe: "door_wardrobe", pool: "door_pool", garden: "door_garden", shop: "door_garden", town: "door_garden", gifthouse: "door_garden", school: "door_garden" };
      const d = doorMap[room];
      if (d) {
        this.scene.triggerDoorKnock(d);
        this.audio.playVoice("door_locked");
        this.showToast(tr.doors[d], 2800);
      }
      return;
    }
    this.audio.playPop();
    this.store.setRoom(room);
    const keepMode = s.cameraMode === "overview" ? "overview" : "room";
    this.scene.focusRoom(room, keepMode, true);
  }

  handleObjectInteract(tag: string): void {
    const s = this.store.get();
    const tr = t(s.lang);

    if (tag === "door_spa" || tag === "door_wardrobe" || tag === "door_pool" || tag === "door_garden") {
      this.toggleDoor(tag);
      return;
    }

    if (tag === "kumbal_paper") {
      this.audio.playPop();
      this.coloringModal.open({
        lang: s.lang,
        audio: this.audio,
        onClose: (drewSomething) => {
          if (drewSomething) {
            this.audio.playMelody([523.25, 659.25, 783.99], 0.09, "sine", 0.11);
            this.store.addReward(5, 2, { happiness: 8 });
            this.showToast(s.lang === "en" ? "Beautiful coloring page! 🎨💖" : "Krásná omalovánka! 🎨💖");
          }
        }
      });
      return;
    }
    if (tag === "kumbal_pc") {
      this.audio.playPop();
      this.retroGameModal.open({
        lang: s.lang,
        audio: this.audio,
        onClose: (coinsCollected) => {
          const rewardCoins = Math.max(3, coinsCollected);
          this.audio.playMelody([587.33, 783.99, 1046.5], 0.08, "sine", 0.11);
          this.store.addReward(rewardCoins, 2, { happiness: 8 });
          this.showToast(
            s.lang === "en"
              ? `Awesome run! You collected ${coinsCollected} coins! 🪙🕹️`
              : `Super hra! Nasbírala jsi ${coinsCollected} mincí! 🪙🕹️`
          );
        }
      });
      return;
    }
    if (tag === "bath_mirror") {
      pokeMirror();
      this.audio.playPop();
      this.store.addReward(2, 1, { happiness: 6 });
      this.showToast(s.lang === "en" ? "We can see each other in the mirror! 💖✨" : "Vidíme se spolu v zrcadle! 💖✨");
      return;
    }
    if (this.handleTownTag(tag)) return;
    if (tag === "fridge") {
      this.audio.playPop();
      if (this.fridgeOpen) this.scene.closeFridge();
      else {
        this.scene.openFridge();
        this.showToast(tr.speech.fridgeOpen, 2600);
      }
      return;
    }
    if (tag === "fridge_spaghetti" || tag === "fridge_pastry") {
      this.doAction(tag === "fridge_spaghetti" ? "spaghetti" : "pastry");
      return;
    }
    if (tag === "stove") {
      this.audio.playPop();
      this.scene.performCook();
      this.store.addReward(4, 2, { happiness: 6 });
      this.showToast(tr.speech.cook);
      return;
    }
    if (tag === "chair_north" || tag === "chair_south") {
      this.audio.playPop();
      this.scene.performSit(tag === "chair_north" ? "north" : "south");
      this.store.addReward(2, 1, { happiness: 4 });
      this.showToast(tr.speech.sit);
      return;
    }
    if (tag === "shop_turn_l" || tag === "shop_turn_r") {
      this.scene.rotateWalkView(tag === "shop_turn_l" ? 1 : -1);
      this.audio.playPop();
      return;
    }
    if (tag.startsWith("shop_friend_")) {
      const id = tag.slice(12) as FriendId;
      this.audio.playFriend(id);
      this.scene.performShopFriend(id);
      this.store.addReward(2, 1, { happiness: 6 });
      const nm = FRIEND_NAMES[id]?.[s.lang === "en" ? 1 : 0] ?? "";
      this.showToast(s.lang === "en" ? `${nm} waves at you! Hi, friend! 👋💖` : `${nm} ti mává! Ahoj, kamaráde! 👋💖`);
      return;
    }
    if (tag.startsWith("shop_item_") || tag === "shop_snacks" || tag === "shop_toys" || tag === "shop_cooler" || tag === "shop_grab") {
      const pools: Record<string, ShopItemKind[]> = {
        shop_snacks: ["chips", "pastry", "milk", "juice"], shop_toys: ["teddy", "ball", "apple", "banana"],
        shop_cooler: ["smoothie", "juice", "milk", "icecream"], shop_grab: ["apple", "banana", "juice", "pastry", "teddy", "smoothie"]
      };
      const pool = pools[tag];
      const kind = (pool ? pool[Math.floor(Math.random() * pool.length)] : tag.slice(10)) as ShopItemKind;
      const n = addToBasket(kind);
      this.basketPicked.push(kind);
      this.carry("shop:" + kind, false);
      this.audio.playPop();
      this.scene.performShopPick();
      const nm = SHOP_ITEM_NAMES[kind]?.[s.lang === "en" ? 1 : 0] ?? kind;
      this.showToast(s.lang === "en" ? `🧺 Into the basket: ${nm}! (${n})` : `🧺 Do košíku: ${nm}! (${n})`, 1800);
      return;
    }
    if (tag === "shop_checkout" || tag === "shop_counter") {
      this.audio.playPop();
      this.scene.performCheckout((n) => {
        this.audio.playBeep(n);
        for (const k of this.basketPicked) townStore.takeItem("shop:" + k);
        if (this.basketPicked.length) this.carry("shop:" + this.basketPicked[this.basketPicked.length - 1], false);
        this.basketPicked = [];
        this.store.addReward(3 + n, 1, { happiness: 8 });
        this.showToast(n > 0
          ? (s.lang === "en" ? `Beep beep! ${n}× scanned, it's all free and in your bag! 🎒✨` : `Píp píp! ${n}× napípáno, zdarma a máš to v batůžku Moje věci! 🎒✨`)
          : (s.lang === "en" ? "Beep! The basket is empty, grab some goodies from the shelves! 🧺" : "Píp! Košík je prázdný, natrhej si dobrůtky z regálů! 🧺"), 2800);
      });
      return;
    }
    if (tag === "kitchen_tv") {
      this.audio.playPop();
      const ch = toggleTvChannel();
      this.store.addReward(2, 1, { happiness: ch === 0 ? 6 : 2 });
      this.showToast(ch === 0
        ? (s.lang === "en" ? "Yay, my favorite cute show! 💖" : "Jé, můj oblíbený roztomilý pořad! 💖")
        : (s.lang === "en" ? "Yaaawn... fun for you, boring for an axolotl! 😴" : "Zííív... to baví tebe, pro axolotlíka nuda! 😴"));
      return;
    }
    if (tag === "egg" || s.stage === 0) {
      this.handleEggTap();
      return;
    }
    if (tag === "tub" || tag === "bathtub") {
      this.doAction("soap");
    } else if (tag === "table") {
      this.doAction("melon");
    } else if (tag === "bed") {
      this.doAction(s.timeOfDay === "night" ? "morning" : "night");
    } else if (tag === "plushie") {
      this.doAction("plushie");
    } else if (tag === "radio") {
      this.doAction("music");
    } else if (tag === "car") {
      this.audio.playCarVroom();
      this.scene.performToyCar();
      this.store.addReward(4, 2, { happiness: 6 });
      this.showToast(tr.speech.car);
    } else if (tag === "wardrobe_mirror" || tag === "wardrobe_rack") {
      this.audio.playPop();
      this.modal = "wardrobe";
      this.render();
    } else if (tag === "pool" || tag === "pool_water") {
      this.doAction("swim");
    } else if (tag === "sandbox") {
      this.doAction("sandbox");
    } else if (tag === "slide") {
      this.doAction("slide");
    } else if (tag === "axolotl") {
      this.doAction("hug");
    }
  }

  triggerVisualHint(): void {
    const s = this.store.get();
    this.audio.playHintChime();
    this.modal = null;

    if (s.stage === 0) {
      this.hintPos = this.scene.getWorldScreenPos("egg");
      this.render();
      return;
    }

    const pointAtSelector = (sel: string): boolean => {
      const el = this.root.querySelector<HTMLElement>(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      this.hintPos = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      return true;
    };

    const lowest = this.store.getLowestNeed();
    if (lowest.value < 86) {
      if (lowest.key === "cleanliness") {
        if (s.activeRoom !== "bathroom") pointAtSelector('[data-room="bathroom"]');
        else pointAtSelector('[data-action="soap"]');
      } else if (lowest.key === "hunger") {
        if (s.activeRoom !== "dining") pointAtSelector('[data-room="dining"]');
        else pointAtSelector('[data-action="melon"]');
      } else if (lowest.key === "energy") {
        if (s.activeRoom !== "bedroom") pointAtSelector('[data-room="bedroom"]');
        else pointAtSelector(s.timeOfDay === "night" ? '[data-action="morning"]' : '[data-action="night"]');
      } else {
        if (s.activeRoom !== "playroom") pointAtSelector('[data-room="playroom"]');
        else pointAtSelector('[data-action="music"]');
      }
      this.render();
      return;
    }

    const mod = this.hintCycle % 3;
    this.hintCycle += 1;
    if (mod === 0) pointAtSelector('[data-room="wardrobe"]');
    else if (mod === 1) pointAtSelector('[data-room="pool"]');
    else pointAtSelector('[data-room="garden"]');
    this.render();
  }

  private openParentalGate(onSuccess: () => void): void {
    this.gateA = 3 + Math.floor(Math.random() * 6);
    this.gateB = 4 + Math.floor(Math.random() * 5);
    this.gateError = false;
    this.gateOnSuccess = onSuccess;
    this.modal = "parentGate";
    this.render();
  }

  private doAction(action: string): void {
    if (action.startsWith("doortoggle:")) {
      this.toggleDoor(action.slice(11) as DoorId);
      return;
    }
    if (action.startsWith("kumbal_") || action.startsWith("shop_") || action.startsWith("town_") || action.startsWith("gift_") || action.startsWith("school_") || action.startsWith("bag_") || ["kitchen_tv", "fridge", "stove", "chair_north"].includes(action)) {
      this.handleObjectInteract(action);
      return;
    }
    if (action === "close_fridge") {
      this.scene.closeFridge();
      return;
    }
    if (false) {
      this.handleObjectInteract(action);
      return;
    }
    const s = this.store.get();
    const tr = t(s.lang);
    if (s.stage === 0) {
      this.handleEggTap();
      return;
    }

    let evolved: number | null = null;
    if (action === "soap") {
      this.scene.performSoap();
      this.audio.playVoice("bath_soap");
      evolved = this.store.addReward(6, 3, { cleanliness: 18, happiness: 5 }).evolvedTo;
      this.showToast(tr.speech.soap);
    } else if (action === "shower") {
      this.scene.performShower();
      this.audio.playVoice("bath_shower");
      evolved = this.store.addReward(6, 3, { cleanliness: 22, happiness: 5 }).evolvedTo;
      this.showToast(tr.speech.shower);
    } else if (action === "worm" || action === "melon" || action === "banana" || action === "spaghetti" || action === "pastry") {
      this.scene.performFeed(action as FoodType);
      this.audio.playVoice((action === "spaghetti" || action === "pastry" ? "eat_banana" : `eat_${action}`) as "eat_worm" | "eat_melon" | "eat_banana");
      evolved = this.store.addReward(7, 3, { hunger: 22, happiness: 6 }).evolvedTo;
      this.showToast(tr.speech[action]);
    } else if (action === "night") {
      this.store.setTimeOfDay("night");
      this.scene.performSleep("night");
      this.audio.playVoice("sleep_night");
      evolved = this.store.addReward(5, 2, { energy: 25 }).evolvedTo;
      this.showToast(tr.speech.night);
    } else if (action === "morning") {
      this.store.setTimeOfDay("day");
      this.scene.performSleep("day");
      this.audio.playVoice("wake_morning");
      evolved = this.store.addReward(5, 2, { energy: 15, happiness: 8 }).evolvedTo;
      this.showToast(tr.speech.morning);
    } else if (action === "music") {
      this.scene.performMusic();
      this.audio.playRadioTune();
      evolved = this.store.addReward(6, 3, { happiness: 16 }).evolvedTo;
      this.showToast(tr.speech.music);
    } else if (action === "hug") {
      this.scene.performHug();
      this.audio.playVoice("hug");
      evolved = this.store.addReward(6, 3, { happiness: 18 }).evolvedTo;
      this.showToast(tr.speech.hug);
    } else if (action === "plushie") {
      this.scene.performPlushie();
      this.audio.playVoice("plushie");
      evolved = this.store.addReward(6, 3, { happiness: 16 }).evolvedTo;
      this.showToast(tr.speech.plushie);
    } else if (action === "dressup") {
      this.audio.playPop();
      this.modal = "wardrobe";
      this.render();
      return;
    } else if (action === "twirl") {
      this.scene.performTwirl();
      this.audio.playPop();
      evolved = this.store.addReward(5, 2, { happiness: 12 }).evolvedTo;
      this.showToast(tr.speech.twirl);
    } else if (action === "swim") {
      this.scene.performSwim();
      this.audio.playVoice("bath_shower");
      evolved = this.store.addReward(7, 3, { happiness: 18, cleanliness: 10 }).evolvedTo;
      this.showToast(tr.speech.swim);
    } else if (action === "splash") {
      this.scene.performSplash();
      this.audio.playPop();
      evolved = this.store.addReward(6, 3, { happiness: 16 }).evolvedTo;
      this.showToast(tr.speech.splash);
    } else if (action === "sandbox") {
      this.scene.performSandbox();
      this.audio.playPop();
      evolved = this.store.addReward(7, 3, { happiness: 18 }).evolvedTo;
      this.showToast(tr.speech.sandbox);
    } else if (action === "slide") {
      this.scene.performSlide();
      this.audio.playCarVroom();
      evolved = this.store.addReward(7, 3, { happiness: 20 }).evolvedTo;
      this.showToast(tr.speech.slide);
    }

    if (evolved !== null) {
      this.audio.playVoice("hatch");
      this.showToast(tr.hud.evolvedBanner.replace("{stage}", tr.stages[evolved]), 3500);
    }
  }

  private renderTopActions(s: GameStateData): string {
    const tr = t(s.lang);
    if (this.tourStep !== null) return "";

    if (this.minigame === "bubbles") {
      return `
        <div class="action-bar">
          <div class="minigame-pill">🫧 ${tr.school.bubbleHud.replace("{score}", String(this.bubbleScore))}</div>
          <button class="action-btn accent" data-stop-minigame>✅ ${tr.school.closeGame}</button>
        </div>
      `;
    }
    if (this.minigame === "singing") {
      const notes = [
        { idx: 0, label: "C", color: "#f472b6" },
        { idx: 1, label: "D", color: "#fb923c" },
        { idx: 2, label: "E", color: "#facc15" },
        { idx: 3, label: "F", color: "#4ade80" },
        { idx: 4, label: "G", color: "#38bdf8" },
        { idx: 5, label: "A", color: "#a855f7" }
      ];
      return `
        <div class="action-bar singing-bar">
          <div class="piano-row">
            ${notes.map((n) => `<button class="note-btn" style="background:${n.color}" data-sing-note="${n.idx}">🎵 ${n.label}</button>`).join("")}
          </div>
          <button class="action-btn accent" data-stop-minigame>✅ ${tr.school.closeGame}</button>
        </div>
      `;
    }

    if (s.stage === 0) {
      const left = Math.max(0, 3 - s.eggTaps);
      return `
        <div class="action-bar">
          <button class="action-btn egg-pulse" data-tap-egg>
            🥚 <span>${tr.hud.eggTapPrompt.replace("{left}", String(left))}</span>
          </button>
        </div>
      `;
    }

    if (s.cameraMode === "overview") return "";

    const actionDefs: Record<RoomId, { key: string; icon: Icon3DKey; label: string }[]> = {
      bathroom: [
        { key: "soap", icon: "soap", label: tr.actions.soap },
        { key: "shower", icon: "shower", label: tr.actions.shower }
      ],
      dining: this.fridgeOpen
        ? [
            { key: "spaghetti", icon: "spaghetti", label: tr.actions.spaghetti },
            { key: "pastry", icon: "pastry", label: tr.actions.pastry },
            { key: "close_fridge", icon: "fridge", label: tr.actions.closeFridge }
          ]
        : [
            { key: "worm", icon: "worm", label: tr.actions.worm },
            { key: "melon", icon: "melon", label: tr.actions.melon },
            { key: "banana", icon: "banana", label: tr.actions.banana },
            { key: "fridge", icon: "fridge", label: tr.actions.fridge },
            { key: "stove", icon: "cook", label: tr.actions.cook },
            { key: "chair_north", icon: "sit", label: tr.actions.sit },
            { key: "kitchen_tv", icon: "night", label: s.lang === "en" ? "TV" : "Televize" }
          ],
      shop: [
        { key: "shop_grab", icon: "pastry", label: s.lang === "en" ? "To basket" : "Do košíku" },
        { key: "shop_cooler", icon: "fridge", label: s.lang === "en" ? "Cooler" : "Vitrínka" },
        { key: "shop_checkout", icon: "shop", label: s.lang === "en" ? "Checkout" : "Pokladna" },
        { key: "shop_take", icon: "plushie", label: s.lang === "en" ? "Take along" : "Vzít s sebou" },
        { key: "town_out", icon: "garden", label: s.lang === "en" ? "Outside" : "Ven" }
      ],
      town: [
        { key: "town_go_shop", icon: "shop", label: s.lang === "en" ? "Shop" : "Obchod" },
        { key: "town_go_gift", icon: "plushie", label: s.lang === "en" ? "Gift House" : "Dárkovna" },
        { key: "town_go_school", icon: "school", label: s.lang === "en" ? "School" : "Škola" },
        { key: "town_home", icon: "garden", label: s.lang === "en" ? "Home ➔" : "Domů ➔" }
      ],
      gifthouse: [
        { key: "gift_box", icon: "plushie", label: s.lang === "en" ? "Unwrap gift" : "Rozbalit dárek" },
        { key: "town_out", icon: "garden", label: s.lang === "en" ? "Outside" : "Ven" }
      ],
      school: [
        { key: "school_class", icon: "school", label: s.lang === "en" ? "Lesson" : "Do lavice" },
        { key: "town_out", icon: "garden", label: s.lang === "en" ? "Outside" : "Ven" }
      ],
      bedroom: [
        { key: "night", icon: "night", label: tr.actions.night },
        { key: "morning", icon: "morning", label: tr.actions.morning }
      ],
      playroom: [
        { key: "music", icon: "music", label: tr.actions.music },
        { key: "hug", icon: "hug", label: tr.actions.hug },
        { key: "plushie", icon: "plushie", label: tr.actions.plushie },
        { key: "gift_chest", icon: "plushie", label: s.lang === "en" ? "🎁 Gift Chest" : "🎁 Truhla" }
      ],
      wardrobe: [
        { key: "dressup", icon: "dressup", label: tr.actions.dressup },
        { key: "twirl", icon: "twirl", label: tr.actions.twirl }
      ],
      pool: [
        { key: "swim", icon: "swim", label: tr.actions.swim },
        { key: "splash", icon: "splash", label: tr.actions.splash }
      ],
      kumbal: [
        { key: "kumbal_paper", icon: "school", label: s.lang === "en" ? "Draw" : "Malovat" },
        { key: "kumbal_pc", icon: "music", label: s.lang === "en" ? "Computer" : "Počítač" }
      ],
      garden: [
        { key: "sandbox", icon: "sandbox", label: tr.actions.sandbox },
        { key: "slide", icon: "slide", label: tr.actions.slide },
        { key: "town_gate", icon: "shop", label: s.lang === "en" ? "To Town ➔" : "Do městečka ➔" }
      ]
    };

    const items = actionDefs[s.activeRoom] ?? [];
    const turnBtns = s.activeRoom === "shop"
      ? `<div class="shop-turn">
          <button class="shop-turn-btn" data-action="shop_turn_l" aria-label="${s.lang === "en" ? "Turn left" : "Otočit doleva"}">⟲</button>
          <button class="shop-turn-btn" data-action="shop_turn_r" aria-label="${s.lang === "en" ? "Turn right" : "Otočit doprava"}">⟳</button>
        </div>`
      : "";
    return turnBtns + `
      <div class="action-bar">
        ${items
          .map(
            (it) => `
          <button class="action-btn icon3d-btn" data-action="${it.key}">
            ${renderIcon3D(it.icon, 42)}
            <span>${it.label}</span>
          </button>
        `
          )
          .join("")}
        ${this.renderDoorButton(s)}
      </div>
    `;
  }

  private renderTourOverlay(s: GameStateData): string {
    if (this.tourStep === null) return "";
    const tr = t(s.lang);
    const step = tr.tour.steps[this.tourStep] ?? tr.tour.steps[0];
    return `
      <div class="tour-overlay">
        <div class="tour-banner">
          <div class="tour-badge">${step.badge}</div>
          <div class="tour-text">${step.text}</div>
          <div class="tour-dots">
            ${tr.tour.steps.map((_, i) => `<span class="tour-dot ${i === this.tourStep ? "active" : ""}"></span>`).join("")}
          </div>
        </div>
        <button class="tour-skip-btn" data-skip-tour>✨ ${tr.tour.skip} ▶</button>
      </div>
    `;
  }

  private renderHintOverlay(): string {
    if (!this.hintPos) return "";
    return `
      <div class="hint-finger-overlay" style="left:${this.hintPos.x}px; top:${this.hintPos.y}px;">
        <div class="hint-ring"></div>
        <div class="hint-hand-wrap">${renderPointingHandSvg()}</div>
      </div>
    `;
  }

  private renderModal(s: GameStateData): string {
    if (!this.modal) return "";
    const tr = t(s.lang);

    if (this.modal === "wardrobe") {
      const tabs: { id: WardrobeTab; icon: string; label: string }[] = [
        { id: "color", icon: "🎨", label: tr.wardrobe.tabs.color },
        { id: "casual", icon: "🧥", label: tr.wardrobe.tabs.casual },
        { id: "wedding", icon: "👰", label: tr.wardrobe.tabs.wedding },
        { id: "halloween", icon: "🎃", label: tr.wardrobe.tabs.halloween },
        { id: "accessories", icon: "🎀", label: tr.wardrobe.tabs.accessories }
      ];

      let bodyHtml = "";
      if (this.wardrobeTab === "color") {
        bodyHtml = `
          <div class="modal-section-title">${tr.wardrobe.colorsTitle}</div>
          <div class="swatch-grid">
            ${AXOLOTL_COLORS.map(
              (c) => `
              <button class="swatch-btn ${s.colorId === c.id ? "active" : ""}" data-color="${c.id}">
                <span class="swatch-circle" style="background:${c.swatchCss}"></span>
                <span class="swatch-name">${tr.wardrobe.colors[c.id]}</span>
              </button>
            `
            ).join("")}
          </div>
        `;
      } else if (this.wardrobeTab === "accessories") {
        bodyHtml = `
          <div class="modal-section-title">${tr.wardrobe.accessoriesTitle}</div>
          <div class="item-grid">
            ${ACCESSORIES.map((item) => {
              const isEquipped = s.equipped[item.slot] === item.id;
              return `
                <button class="item-card ${isEquipped ? "equipped" : ""}" data-item="${item.id}">
                  <div class="item-icon">${item.icon}</div>
                  <div class="item-name">${tr.wardrobe.items[item.id]}</div>
                  <div class="item-badge">${isEquipped ? "✅ " + tr.wardrobe.remove : tr.wardrobe.equip}</div>
                </button>
              `;
            }).join("")}
          </div>
        `;
      } else {
        const list = OUTFITS.filter((o) => o.category === this.wardrobeTab);
        bodyHtml = `
          <div class="modal-section-title">${tr.wardrobe.outfitsTitle}</div>
          <div class="item-grid">
            <button class="item-card ${s.equippedOutfit === "none" ? "equipped" : ""}" data-outfit="none">
              <div class="item-icon">🦎</div>
              <div class="item-name">${tr.wardrobe.outfits.none}</div>
              <div class="item-badge">${s.equippedOutfit === "none" ? "✅ " + tr.wardrobe.equipped : tr.wardrobe.equip}</div>
            </button>
            ${list
              .map((o) => {
                const isEq = s.equippedOutfit === o.id;
                return `
                <button class="item-card ${isEq ? "equipped" : ""}" data-outfit="${o.id}">
                  <div class="item-icon outfit-pill" style="background:${o.swatchCss}">${o.icon}</div>
                  <div class="item-name">${tr.wardrobe.outfits[o.id]}</div>
                  <div class="item-badge">${isEq ? "✅ " + tr.wardrobe.equipped : tr.wardrobe.equip}</div>
                </button>
              `;
              })
              .join("")}
          </div>
        `;
      }

      return `
        <div class="modal-backdrop" data-close-modal>
          <div class="modal-card" data-stop-prop>
            <div class="modal-header">
              <h2>👗 ${tr.wardrobe.title}</h2>
              <button class="close-btn" data-close-modal>✕</button>
            </div>
            <div class="wardrobe-tabs">
              ${tabs
                .map(
                  (tb) => `
                <button class="wtab-btn ${this.wardrobeTab === tb.id ? "active" : ""}" data-wtab="${tb.id}">
                  <span>${tb.icon}</span> ${tb.label}
                </button>
              `
                )
                .join("")}
            </div>
            ${bodyHtml}
          </div>
        </div>
      `;
    }

    if (this.modal === "school") {
      return `
        <div class="modal-backdrop" data-close-modal>
          <div class="modal-card" data-stop-prop>
            <div class="modal-header">
              <h2>🎓 ${tr.school.title}</h2>
              <button class="close-btn" data-close-modal>✕</button>
            </div>
            <p class="modal-sub">${tr.school.subtitle}</p>
            <div class="school-grid">
              <div class="school-card playable">
                <div class="school-icon">${renderIcon3D("bubbles", 44)}</div>
                <h3>${tr.school.bubbleTitle}</h3>
                <p>${tr.school.bubbleDesc}</p>
                <button class="primary-btn" data-start-minigame="bubbles">▶ ${tr.school.play}</button>
              </div>
              <div class="school-card playable">
                <div class="school-icon">${renderIcon3D("singing", 44)}</div>
                <h3>${tr.school.singTitle}</h3>
                <p>${tr.school.singDesc}</p>
                <button class="primary-btn" data-start-minigame="singing">▶ ${tr.school.play}</button>
              </div>
              <div class="school-card playable">
                <div class="school-icon">${renderIcon3D("swim", 44)}</div>
                <h3>${tr.school.swimTitle}</h3>
                <p>${tr.school.swimDesc}</p>
                <button class="primary-btn" data-goto-pool>▶ ${tr.school.play}</button>
              </div>
              <div class="school-card soon">
                <div class="school-icon">${renderIcon3D("art", 44)}</div>
                <h3>${tr.school.artTitle}</h3>
                <p>${tr.school.artDesc}</p>
                <span class="soon-pill">🔒 ${tr.school.comingSoon}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "photo") {
      return `
        <div class="modal-backdrop" data-close-modal>
          <div class="modal-card photo-modal" data-stop-prop>
            <div class="modal-header">
              <h2>📸 ${tr.photo.title}</h2>
              <button class="close-btn" data-close-modal>✕</button>
            </div>
            <img class="postcard-preview" src="${this.postcardDataUrl}" alt="Axo Paxo Postcard" />
            <div class="modal-actions">
              <button class="primary-btn" data-download-photo>💾 ${tr.photo.saveShare}</button>
              <button class="secondary-btn" data-retake-photo>🔄 ${tr.photo.retake}</button>
              <button class="secondary-btn" data-close-modal>${tr.photo.close}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "parentGate") {
      return `
        <div class="modal-backdrop" data-close-modal>
          <div class="modal-card gate-modal" data-stop-prop>
            <div class="modal-header">
              <h2>🛡️ ${tr.parentGate.title}</h2>
              <button class="close-btn" data-close-modal>✕</button>
            </div>
            <p class="modal-sub">${tr.parentGate.subtitle}</p>
            <div class="math-prompt">${this.gateA} + ${this.gateB} = ?</div>
            <form class="gate-form" data-gate-form>
              <input class="gate-input" type="number" inputmode="numeric" placeholder="${tr.parentGate.placeholder}" autofocus />
              ${this.gateError ? `<div class="gate-error">${tr.parentGate.wrong}</div>` : ""}
              <div class="modal-actions">
                <button type="submit" class="primary-btn">${tr.parentGate.confirm}</button>
                <button type="button" class="secondary-btn" data-close-modal>${tr.parentGate.cancel}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (this.modal === "parentSettings") {
      return `
        <div class="modal-backdrop" data-close-modal>
          <div class="modal-card" data-stop-prop>
            <div class="modal-header">
              <h2>🛡️ ${tr.parentGate.settingsTitle}</h2>
              <button class="close-btn" data-close-modal>✕</button>
            </div>
            <p class="safety-note">${tr.parentGate.safetyNote}</p>
            <label class="preview-toggle-row">
              <input type="checkbox" data-toggle-preview-doors ${s.previewUnlockDoors ? "checked" : ""} />
              <div>
                <div class="toggle-title">${tr.parentGate.previewDoorsLabel}</div>
                <div class="toggle-hint">${tr.parentGate.previewDoorsHint}</div>
              </div>
            </label>
            <div class="modal-actions">
              <button class="danger-btn" data-reset-egg>🥚 ${tr.parentGate.resetBtn}</button>
              <button class="secondary-btn" data-close-modal>${tr.parentGate.closeBtn}</button>
            </div>
          </div>
        </div>
      `;
    }

    return "";
  }

  private render(): void {
    const s = this.store.get();
    const tr = t(s.lang);
    const prog = this.store.getNextStageProgress();
    const stars = this.store.getPrestigeStars();
    const isTour = this.tourStep !== null;

    const rooms: { id: RoomId; icon: Icon3DKey; label: string; isPreview?: boolean }[] = [
      { id: "bathroom", icon: "bathroom", label: tr.rooms.bathroom },
      { id: "dining", icon: "dining", label: tr.rooms.dining },
      { id: "bedroom", icon: "bedroom", label: tr.rooms.bedroom },
      { id: "playroom", icon: "playroom", label: tr.rooms.playroom },
      { id: "wardrobe", icon: "wardrobe", label: tr.rooms.wardrobe, isPreview: true },
      { id: "pool", icon: "pool", label: tr.rooms.pool, isPreview: true },
      { id: "kumbal", icon: "kumbal", label: tr.rooms.kumbal, isPreview: true },
      { id: "garden", icon: "garden", label: tr.rooms.garden, isPreview: true },
      { id: "town", icon: "shop", label: s.lang === "en" ? "Town" : "Městečko", isPreview: true }
    ];

    this.root.innerHTML = `
      <div class="hud-top ${isTour ? "hud-hidden" : ""}">
        <div class="hud-left">
          <div class="brand-pill">
            <span class="brand-title">✨ ${tr.brandShort}</span>
            <span class="stage-tag">${tr.stages[s.stage]}</span>
          </div>
          <div class="xp-bar-wrap" title="${tr.stageHints[s.stage]}">
            <div class="xp-bar-fill" style="width:${Math.round(prog.ratio * 100)}%"></div>
          </div>
        </div>

        <div class="hud-right">
          <button class="pill-btn hint-q-btn" data-hint-btn title="${tr.hud.hint}">?</button>
          <div class="stat-pill" title="${tr.hud.pearls}">🫧 <strong>${s.pearls}</strong></div>
          <div class="stat-pill stars-pill" title="${tr.hud.prestige}">${"⭐".repeat(stars)}</div>
          <button class="pill-btn map-toggle-btn ${s.cameraMode === "overview" ? "map-active" : ""}" data-toggle-cam title="${tr.camera.overview}">
            ${s.cameraMode === "overview" ? "↩️ " + tr.camera.room : "🗺️ " + tr.camera.overview}
          </button>
          <button class="pill-btn" data-recenter-cam title="${tr.camera.recenter}">🎯</button>
          <button class="pill-btn" data-replay-tour title="${tr.hud.replayTour}">🎬</button>
          <button class="pill-btn" data-take-photo title="${tr.hud.photo}">📸</button>
          <button class="pill-btn bag-pill ${this.bagOpen ? "map-active" : ""}" data-action="bag_toggle" title="${s.lang === "en" ? "My things" : "Moje věci"}">🎒 <strong>${townStore.data.bag.length}</strong></button>
          <button class="pill-btn" data-toggle-mute>${s.muted ? "🔇" : "🔊"}</button>
          <button class="pill-btn lang-btn" data-toggle-lang>${s.lang === "cz" ? "CZ" : "EN"}</button>
          <button class="pill-btn" data-open-parents title="${tr.hud.parents}">🛡️</button>
        </div>
      </div>

      ${this.toastText ? `<div class="toast-banner">${this.toastText}</div>` : ""}
      ${this.renderBag(s)}
      ${this.renderChest(s)}
      ${this.renderTourOverlay(s)}
      ${this.renderHintOverlay()}
      ${this.renderMapLabels(s, isTour)}
      ${this.renderJoystick(s, isTour)}

      <div class="hud-bottom ${isTour ? "hud-hidden" : ""}">
        ${this.renderTopActions(s)}
        <div class="nav-dock">
          ${rooms
            .map(
              (r) => `
            <button class="nav-btn ${s.cameraMode === "room" && s.activeRoom === r.id ? "active" : ""}" data-room="${r.id}">
              <span class="nav-icon-wrap">
                ${renderIcon3D(r.icon, 36)}
                ${r.isPreview && !s.previewUnlockDoors ? '<span class="preview-lock-tag" title="Plánované odemknutí">🔒</span>' : ""}
              </span>
              <span class="nav-label">${r.label}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>

      ${this.renderModal(s)}
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelector("[data-skip-tour]")?.addEventListener("click", () => {
      const s = this.store.get();
      this.audio.playPop();
      this.store.markIntroSeen();
      this.scene.stopIntroTour(s.activeRoom, "room");
      this.store.setCameraMode("room");
    });

    this.root.querySelector("[data-hint-btn]")?.addEventListener("click", () => {
      this.triggerVisualHint();
    });

    this.root.querySelector("[data-recenter-cam]")?.addEventListener("click", () => {
      const s = this.store.get();
      this.audio.playPop();
      this.scene.recenterCamera(s.activeRoom, s.cameraMode);
    });

    this.root.querySelector("[data-replay-tour]")?.addEventListener("click", () => {
      this.audio.playPop();
      this.modal = null;
      this.hintPos = null;
      this.scene.startIntroTour();
    });

    this.root.querySelector("[data-tap-egg]")?.addEventListener("click", () => {
      this.handleEggTap();
    });

    this.root.querySelectorAll<HTMLElement>("[data-room]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const room = btn.dataset.room as RoomId;
        this.enterRoom(room);
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.action!;
        this.doAction(action);
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-open-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playPop();
        this.modal = btn.dataset.openModal as ModalKind;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-wtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playPop();
        this.wardrobeTab = btn.dataset.wtab as WardrobeTab;
        this.render();
      });
    });

    this.root.querySelector("[data-toggle-cam]")?.addEventListener("click", () => {
      this.audio.playPop();
      const s = this.store.get();
      const next = s.cameraMode === "overview" ? "room" : "overview";
      this.store.setCameraMode(next);
      this.scene.focusRoom(s.activeRoom, next, false);
      if (next === "overview") {
        this.startMapLabelLoop();
      }
    });
    this.bindJoystick();
    this.bindMapLabels();

    this.root.querySelector("[data-toggle-mute]")?.addEventListener("click", () => {
      const next = !this.store.get().muted;
      this.store.setMuted(next);
      this.audio.setMuted(next);
      if (!next) this.audio.playPop();
    });

    this.root.querySelector("[data-toggle-lang]")?.addEventListener("click", () => {
      const next = this.store.get().lang === "cz" ? "en" : "cz";
      this.store.setLang(next);
      this.audio.setLang(next);
      this.audio.playPop();
    });

    this.root.querySelector("[data-take-photo]")?.addEventListener("click", () => {
      this.audio.playCameraShutter();
      const s = this.store.get();
      const tr = t(s.lang);
      this.postcardDataUrl = this.scene.capturePostcard(tr.appTitle, tr.stages[s.stage], this.store.getPrestigeStars());
      this.modal = "photo";
      this.render();
    });

    this.root.querySelector("[data-retake-photo]")?.addEventListener("click", () => {
      this.audio.playCameraShutter();
      const s = this.store.get();
      const tr = t(s.lang);
      this.postcardDataUrl = this.scene.capturePostcard(tr.appTitle, tr.stages[s.stage], this.store.getPrestigeStars());
      this.render();
    });

    this.root.querySelector("[data-download-photo]")?.addEventListener("click", () => {
      this.openParentalGate(() => {
        const a = document.createElement("a");
        a.href = this.postcardDataUrl;
        a.download = "axo-paxo-postcard.png";
        a.click();
        this.modal = null;
        this.showToast(t(this.store.get().lang).photo.savedToast);
      });
    });

    this.root.querySelector("[data-open-parents]")?.addEventListener("click", () => {
      this.audio.playPop();
      this.openParentalGate(() => {
        this.modal = "parentSettings";
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        this.audio.playPop();
        this.modal = null;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-stop-prop]").forEach((el) => {
      el.addEventListener("click", (e) => e.stopPropagation());
    });

    this.root.querySelectorAll<HTMLElement>("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playPop();
        this.store.setColor(btn.dataset.color as ColorId);
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-outfit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.outfit as OutfitId;
        this.audio.playPop();
        this.store.setOutfit(id);
        this.scene.performTwirl();
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.item as AccessoryId;
        this.audio.playPop();
        this.store.toggleEquip(id);
      });
    });

    this.root.querySelector("[data-goto-pool]")?.addEventListener("click", () => {
      this.modal = null;
      this.enterRoom("pool");
    });

    this.root.querySelectorAll<HTMLElement>("[data-start-minigame]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.startMinigame as ActiveMinigame;
        const s = this.store.get();
        if (s.stage === 0) {
          this.modal = null;
          this.handleEggTap();
          return;
        }
        this.audio.playPop();
        this.modal = null;
        this.minigame = kind;
        this.bubbleScore = 0;
        if (kind === "bubbles") {
          this.scene.startBubbleMinigame();
        } else if (kind === "singing") {
          this.showToast(t(s.lang).school.singHud);
        }
        this.render();
      });
    });

    this.root.querySelector("[data-stop-minigame]")?.addEventListener("click", () => {
      this.audio.playPop();
      this.stopMinigame();
    });

    this.root.querySelectorAll<HTMLElement>("[data-sing-note]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.singNote);
        this.audio.playSingNote(idx);
        this.scene.performSingNote();
        this.store.addReward(2, 1, { happiness: 3 });
      });
    });

    this.root.querySelector<HTMLInputElement>("[data-toggle-preview-doors]")?.addEventListener("change", (ev) => {
      const checked = (ev.target as HTMLInputElement).checked;
      this.audio.playPop();
      this.store.setPreviewUnlockDoors(checked);
    });

    this.root.querySelector<HTMLFormElement>("[data-gate-form]")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = this.root.querySelector<HTMLInputElement>(".gate-input");
      const val = Number(input?.value.trim());
      if (val === this.gateA + this.gateB) {
        this.audio.playPop();
        const cb = this.gateOnSuccess;
        this.gateOnSuccess = null;
        cb?.();
      } else {
        this.gateError = true;
        this.render();
      }
    });

    this.root.querySelector("[data-reset-egg]")?.addEventListener("click", () => {
      this.audio.playPop();
      this.stopMinigame();
      this.store.resetToEgg();
      this.modal = null;
      this.scene.focusRoom("bathroom", "room", false);
    });
  }

  private stopMinigame(): void {
    if (this.minigame === "bubbles") {
      this.scene.stopBubbleMinigame();
      if (this.bubbleScore > 0) {
        const s = this.store.get();
        this.showToast(t(s.lang).school.bubbleFinish.replace("{pearls}", String(this.bubbleScore * 2)));
      }
    }
    this.minigame = null;
    this.render();
  }

  private renderDoorButton(s: GameStateData): string {
    const d = TOWN_ROOMS.has(s.activeRoom) ? undefined : DOOR_FOR_ROOM[s.activeRoom];
    if (!d) return "";
    const open = this.scene.isDoorOpen(d);
    const en = s.lang === "en";
    const label = open ? (en ? "Close door" : "Zavřít dveře") : (en ? "Open door" : "Otevřít dveře");
    return `<button class="action-btn door-toggle-btn" data-action="doortoggle:${d}" aria-label="${label}"><span class="door-emoji">${open ? "🚪" : "🔓"}</span><span>${label}</span></button>`;
  }

  private renderJoystick(s: GameStateData, isTour: boolean): string {
    if (isTour || s.stage === 0 || s.cameraMode !== "room" || this.modal) return "";
    return `
      <div class="joystick-zone" data-joystick aria-label="Walk Joystick">
        <div class="joystick-base">
          <span class="joy-arrow joy-up">▲</span>
          <span class="joy-arrow joy-down">▼</span>
          <span class="joy-arrow joy-left">◀</span>
          <span class="joy-arrow joy-right">▶</span>
          <div class="joystick-knob" data-joystick-knob></div>
        </div>
      </div>
    `;
  }

  private renderMapLabels(s: GameStateData, isTour: boolean): string {
    if (isTour || s.cameraMode !== "overview" || this.modal) return "";
    const tr = t(s.lang);
    const names: Record<RoomId, string> = {
      bathroom: tr.rooms.bathroom,
      dining: tr.rooms.dining,
      bedroom: tr.rooms.bedroom,
      playroom: tr.rooms.playroom,
      wardrobe: tr.rooms.wardrobe,
      pool: tr.rooms.pool,
      kumbal: tr.rooms.kumbal,
      garden: tr.rooms.garden,
      shop: tr.rooms.shop,
      town: s.lang === "en" ? "Town" : "Městečko",
      gifthouse: s.lang === "en" ? "Gift House" : "Dárkovna",
      school: s.lang === "en" ? "School" : "Škola"
    };
    const pts = this.scene.getProjectedMapRoomPositions();
    return `
      <div class="map-labels-layer" data-map-labels>
        ${pts
          .map(
            (p) => `
          <button class="map-room-label ${s.activeRoom === p.id ? "active" : ""}" data-map-room="${p.id}" style="left:${Math.round(p.x)}px;top:${Math.round(p.y)}px;display:${p.visible ? "flex" : "none"}">
            ${names[p.id]}
          </button>
        `
          )
          .join("")}
      </div>
    `;
  }

  private mapLabelRaf = 0;

  private startMapLabelLoop(): void {
    if (this.mapLabelRaf) window.cancelAnimationFrame(this.mapLabelRaf);
    const tick = () => {
      if (this.store.get().cameraMode !== "overview") {
        this.mapLabelRaf = 0;
        return;
      }
      this.updateMapLabelPositions();
      this.mapLabelRaf = window.requestAnimationFrame(tick);
    };
    this.mapLabelRaf = window.requestAnimationFrame(tick);
  }

  private updateMapLabelPositions(): void {
    const layer = this.root.querySelector<HTMLElement>("[data-map-labels]");
    if (!layer) return;
    const pts = this.scene.getProjectedMapRoomPositions();
    for (const p of pts) {
      const el = layer.querySelector<HTMLElement>(`[data-map-room="${p.id}"]`);
      if (!el) continue;
      el.style.left = `${Math.round(p.x)}px`;
      el.style.top = `${Math.round(p.y)}px`;
      el.style.display = p.visible ? "flex" : "none";
    }
  }

  private bindMapLabels(): void {
    this.root.querySelectorAll<HTMLElement>("[data-map-room]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const room = btn.dataset.mapRoom as RoomId;
        this.enterRoom(room);
      });
    });
  }

  private bindJoystick(): void {
    const zone = this.root.querySelector<HTMLElement>("[data-joystick]");
    if (!zone) return;

    zone.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      this.dismissTourIfActive();
      this.activeJoyPointerId = ev.pointerId;
      this.updateJoyFromClient(ev.clientX, ev.clientY);
    });

    zone.addEventListener("touchstart", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      this.dismissTourIfActive();
      if (this.activeJoyPointerId !== null || ev.touches.length === 0) return;
      const t = ev.changedTouches[0] ?? ev.touches[0];
      this.activeJoyTouchId = t.identifier;
      this.updateJoyFromClient(t.clientX, t.clientY);
    }, { passive: false });

    zone.addEventListener("touchmove", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      if (this.activeJoyPointerId !== null || this.activeJoyTouchId === null) return;
      for (let i = 0; i < ev.touches.length; i++) {
        if (ev.touches[i].identifier === this.activeJoyTouchId) {
          this.updateJoyFromClient(ev.touches[i].clientX, ev.touches[i].clientY);
          return;
        }
      }
    }, { passive: false });
  }
}
