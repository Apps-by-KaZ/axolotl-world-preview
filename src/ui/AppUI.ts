import { t } from "../i18n";
import {
  ACCESSORIES,
  AXOLOTL_COLORS,
  type AccessoryId,
  type ColorId,
  type GameStateData,
  type GameStore,
  type RoomId
} from "../state/GameState";
import type { AudioManager } from "../audio/AudioManager";
import type { SceneController } from "../scene/SceneController";
import type { FoodType } from "../scene/EffectsManager";
import type { DoorId } from "../scene/WorldBuilder";
import { renderIcon3D, renderPointingHandSvg, type Icon3DKey } from "./Icons3D";

type ModalKind =
  | null
  | "wardrobe"
  | "school"
  | "photo"
  | "parentGate"
  | "parentSettings"
  | "familyPack";

type ActiveMinigame = null | "bubbles" | "singing";

export class AppUI {
  private root: HTMLElement;
  private store: GameStore;
  private scene: SceneController;
  private audio: AudioManager;

  private modal: ModalKind = null;
  private minigame: ActiveMinigame = null;
  private bubbleScore = 0;

  private toastText = "";
  private toastTimer = 0;
  private postcardDataUrl = "";

  private tourStep: number | null = null;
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

    this.store.subscribe(() => this.render());
    this.render();
  }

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

  handleObjectInteract(tag: string): void {
    const s = this.store.get();
    const tr = t(s.lang);

    if (tag === "door_pool" || tag === "door_garden" || tag === "door_balcony" || tag === "door_playground") {
      this.scene.triggerDoorKnock(tag as DoorId);
      this.audio.playVoice("door_locked");
      this.showToast(tr.doors[tag], 2800);
      return;
    }

    if (tag === "egg") {
      this.handleEggTap();
      return;
    }
    if (s.stage === 0) {
      this.handleEggTap();
      return;
    }
    if (tag === "bathtub") {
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
    if (mod === 0) {
      pointAtSelector('[data-open-modal="school"]');
    } else if (mod === 1) {
      pointAtSelector('[data-open-modal="wardrobe"]');
    } else {
      this.hintPos = this.scene.getWorldScreenPos("floor");
    }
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
    } else if (action === "worm" || action === "melon" || action === "banana") {
      this.scene.performFeed(action as FoodType);
      this.audio.playVoice(`eat_${action}` as "eat_worm" | "eat_melon" | "eat_banana");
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
    }

    if (evolved !== null) {
      this.audio.playVoice("hatch");
      this.showToast(tr.hud.evolvedBanner.replace("{stage}", tr.stages[evolved]), 3500);
    }
  }

  private renderTopActions(s: GameStateData): string {
    const tr = t(s.lang);
    if (this.minigame === "bubbles") {
      return `
        <div class="action-strip pointer-auto">
          <div class="pill">🫧 ${tr.school.bubbleHud.replace("{score}", String(this.bubbleScore))}</div>
          <button class="icon-btn active" data-close-minigame="1">✅ ${tr.school.closeGame}</button>
        </div>
      `;
    }
    if (this.minigame === "singing") {
      return `
        <div class="action-strip pointer-auto">
          <div class="pill">🎤 ${tr.school.singHud}</div>
          <button class="icon-btn active" data-close-minigame="1">✅ ${tr.school.closeGame}</button>
        </div>
      `;
    }
    if (s.stage === 0) {
      const left = Math.max(1, 3 - s.eggTaps);
      return `
        <div class="action-strip pointer-auto">
          <button class="egg-cta-3d" data-egg-tap="1">
            <span>🥚</span>
            <span>${tr.hud.eggTapPrompt.replace("{left}", String(left))}</span>
          </button>
        </div>
      `;
    }

    const byRoom: Record<RoomId, { id: Icon3DKey; label: string }[]> = {
      bathroom: [
        { id: "soap", label: tr.actions.soap },
        { id: "shower", label: tr.actions.shower }
      ],
      dining: [
        { id: "worm", label: tr.actions.worm },
        { id: "melon", label: tr.actions.melon },
        { id: "banana", label: tr.actions.banana }
      ],
      bedroom: [
        { id: "night", label: tr.actions.night },
        { id: "morning", label: tr.actions.morning }
      ],
      playroom: [
        { id: "music", label: tr.actions.music },
        { id: "hug", label: tr.actions.hug },
        { id: "plushie", label: tr.actions.plushie }
      ]
    };

    const tiles = byRoom[s.activeRoom]
      .map(
        (a) => `
          <button class="action-tile-3d" data-action="${a.id}" aria-label="${a.label}">
            ${renderIcon3D(a.id, 60)}
            <span class="tile-mini-label">${a.label}</span>
          </button>
        `
      )
      .join("");

    return `<div class="action-strip pointer-auto">${tiles}</div>`;
  }

  private renderTourOverlay(s: GameStateData): string {
    if (this.tourStep === null) return "";
    const tr = t(s.lang);
    const step = tr.tour.steps[this.tourStep] ?? tr.tour.steps[0];
    const dots = tr.tour.steps
      .map((_, i) => `<span class="tour-dot ${i === this.tourStep ? "active" : ""}"></span>`)
      .join("");

    return `
      <div class="tour-overlay">
        <div class="tour-header">
          <h1 class="tour-title">✨ ${tr.brandShort}</h1>
          <div class="tour-sub">My Sweet Axolotl</div>
        </div>
        <div class="tour-footer">
          <div class="tour-step-card">
            <span>${step.badge}</span>
            <span style="color:var(--muted);font-weight:800;">${step.text}</span>
          </div>
          <div class="tour-dots">${dots}</div>
          <button class="tour-skip-btn" data-skip-tour="1">▶ ${tr.tour.skip}</button>
        </div>
      </div>
    `;
  }

  private renderHintOverlay(): string {
    if (!this.hintPos) return "";
    return `
      <div class="hint-overlay">
        <div class="hint-target-anchor" style="left:${Math.round(this.hintPos.x)}px;top:${Math.round(this.hintPos.y)}px;">
          <div class="hint-ring"></div>
          <div class="hint-ring hint-ring-2"></div>
          <div class="hint-hand-wrap">${renderPointingHandSvg()}</div>
        </div>
      </div>
    `;
  }

  private renderModal(s: GameStateData): string {
    const tr = t(s.lang);
    if (!this.modal) return "";

    if (this.modal === "wardrobe") {
      const swatches = AXOLOTL_COLORS.map(
        (c) => `
          <button class="color-swatch-btn ${s.colorId === c.id ? "active" : ""}" data-color="${c.id}">
            <span class="swatch-dot" style="background:${c.swatchCss}"></span>
            <span>${tr.wardrobe.colors[c.id]}</span>
          </button>
        `
      ).join("");

      const items = ACCESSORIES.map((item) => {
        const owned = s.ownedItems.includes(item.id);
        const equipped = s.equipped[item.slot] === item.id;
        let btnHtml = "";
        if (item.isFamilyPack && !owned) {
          btnHtml = `
            <span class="badge">⭐ ${tr.wardrobe.familyPackBadge}</span>
            <button class="primary-btn" data-open-family="1">${tr.wardrobe.familyPackBtn}</button>
          `;
        } else if (owned) {
          btnHtml = `
            <button class="${equipped ? "secondary-btn" : "primary-btn"}" data-equip="${item.id}">
              ${equipped ? tr.wardrobe.remove : tr.wardrobe.equip}
            </button>
          `;
        } else {
          btnHtml = `
            <button class="primary-btn" data-buy="${item.id}" data-cost="${item.costPearls}">
              ${tr.wardrobe.unlockPearls.replace("{cost}", String(item.costPearls))}
            </button>
          `;
        }

        return `
          <div class="item-card ${equipped ? "equipped" : ""}">
            <div class="item-emoji">${item.icon}</div>
            <div class="item-name">${tr.wardrobe.items[item.id]}</div>
            ${btnHtml}
          </div>
        `;
      }).join("");

      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">👗 ${tr.wardrobe.title}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <div class="section-label">${tr.wardrobe.colorsTitle}</div>
            <div class="color-grid">${swatches}</div>
            <div class="section-label">${tr.wardrobe.accessoriesTitle} (🫧 ${s.pearls})</div>
            <div class="card-grid">${items}</div>
          </div>
        </div>
      `;
    }

    if (this.modal === "school") {
      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">🎒 ${tr.school.title}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <p class="item-desc" style="margin-top:0;font-size:13px;">${tr.school.subtitle}</p>
            <div class="card-grid">
              <div class="item-card">
                ${renderIcon3D("bubbles", 64)}
                <div class="item-name">${tr.school.bubbleTitle}</div>
                <div class="item-desc">${tr.school.bubbleDesc}</div>
                <button class="primary-btn" data-start-game="bubbles">▶ ${tr.school.play}</button>
              </div>
              <div class="item-card">
                ${renderIcon3D("singing", 64)}
                <div class="item-name">${tr.school.singTitle}</div>
                <div class="item-desc">${tr.school.singDesc}</div>
                <button class="primary-btn" data-start-game="singing">▶ ${tr.school.play}</button>
              </div>
              <div class="item-card coming-soon">
                ${renderIcon3D("art", 64)}
                <div class="item-name">${tr.school.artTitle}</div>
                <div class="item-desc">${tr.school.artDesc}</div>
                <span class="badge">${tr.school.comingSoon}</span>
              </div>
              <div class="item-card coming-soon">
                ${renderIcon3D("swim", 64)}
                <div class="item-name">${tr.school.swimTitle}</div>
                <div class="item-desc">${tr.school.swimDesc}</div>
                <span class="badge">${tr.school.comingSoon}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "photo") {
      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">📸 ${tr.photo.title}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <img class="postcard-img" src="${this.postcardDataUrl}" alt="Axo Paxo 3D Postcard" />
            <div class="row-actions">
              <button class="secondary-btn" data-retake-photo="1">🔄 ${tr.photo.retake}</button>
              <button class="primary-btn" data-save-photo="1">💾 ${tr.photo.saveShare}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "parentGate") {
      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">🔒 ${tr.parentGate.title}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <p class="item-desc" style="font-size:13px;">${tr.parentGate.subtitle}</p>
            <div style="text-align:center;font-size:26px;font-weight:900;color:var(--purple);margin:6px 0;">
              ${this.gateA} × ${this.gateB} = ?
            </div>
            <input id="gate-answer" class="gate-input" type="number" inputmode="numeric" placeholder="${tr.parentGate.placeholder}" />
            ${this.gateError ? `<div style="color:#e11d48;font-weight:800;font-size:13px;text-align:center;">${tr.parentGate.wrong}</div>` : ""}
            <div class="row-actions">
              <button class="secondary-btn" data-close-modal="1">${tr.parentGate.cancel}</button>
              <button class="primary-btn" data-verify-gate="1">${tr.parentGate.confirm}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "parentSettings") {
      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">⚙️ ${tr.parentGate.settingsTitle}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <div class="safety-box">🛡️ ${tr.parentGate.safetyNote}</div>
            <div class="safety-box" style="background:#eff6ff;border-color:#bfdbfe;color:#1e40af;">🎙️ ${tr.parentGate.voiceNote}</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button class="primary-btn" data-replay-tour="1">🎬 ${tr.parentGate.replayIntro}</button>
              <button class="secondary-btn" style="width:100%;" data-reset-egg="1">🥚 ${tr.parentGate.resetEgg}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.modal === "familyPack") {
      return `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">⭐ ${tr.parentGate.familyPackTitle}</h2>
              <button class="close-btn" data-close-modal="1">✕</button>
            </div>
            <div class="safety-box">${tr.parentGate.familyPackDesc}</div>
            <button class="primary-btn" data-try-starcape="1">✨ ${tr.parentGate.tryPreviewItem}</button>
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
    const stageIcons = ["🥚", "🐣", "🎒", "📚", "🌟"];

    if (this.tourStep !== null) {
      this.root.innerHTML = this.renderTourOverlay(s);
      this.root.querySelector<HTMLElement>("[data-skip-tour]")?.addEventListener("click", () => {
        this.scene.stopIntroTour(s.activeRoom, s.cameraMode);
      });
      return;
    }

    const singBarHtml =
      this.minigame === "singing"
        ? `
          <div class="sing-bar pointer-auto">
            <button class="note-btn" style="background:#f43f5e" data-sing="1">🎵 Do</button>
            <button class="note-btn" style="background:#f97316" data-sing="2">🎶 Re</button>
            <button class="note-btn" style="background:#eab308" data-sing="3">🎵 Mi</button>
            <button class="note-btn" style="background:#22c55e" data-sing="4">🎶 Fa</button>
            <button class="note-btn" style="background:#3b82f6" data-sing="5">🎵 Sol</button>
          </div>
        `
        : "";

    const navItems: { key: Icon3DKey; label: string; attr: string; active: boolean }[] = [
      { key: "bathroom", label: tr.rooms.bathroom, attr: 'data-room="bathroom"', active: s.activeRoom === "bathroom" },
      { key: "dining", label: tr.rooms.dining, attr: 'data-room="dining"', active: s.activeRoom === "dining" },
      { key: "bedroom", label: tr.rooms.bedroom, attr: 'data-room="bedroom"', active: s.activeRoom === "bedroom" },
      { key: "playroom", label: tr.rooms.playroom, attr: 'data-room="playroom"', active: s.activeRoom === "playroom" },
      { key: "wardrobe", label: tr.nav.wardrobe, attr: 'data-open-modal="wardrobe"', active: this.modal === "wardrobe" },
      { key: "school", label: tr.nav.school, attr: 'data-open-modal="school"', active: this.modal === "school" }
    ];

    const navHtml = navItems
      .map(
        (n) => `
          <button class="nav-tile-3d ${n.active ? "active" : ""}" ${n.attr} aria-label="${n.label}">
            ${renderIcon3D(n.key, 60)}
            <span class="tile-mini-label">${n.label}</span>
          </button>
        `
      )
      .join("");

    this.root.innerHTML = `
      <div>
        <div class="top-hud">
          <div class="hud-cluster pointer-auto">
            <div class="pill brand-pill">✨ ${tr.brandShort}</div>
            <div class="pill" title="${tr.stageHints[s.stage]}">
              <span>${stageIcons[s.stage]}</span>
              <div class="xp-bar"><div class="xp-fill" style="width:${Math.round(prog.ratio * 100)}%"></div></div>
            </div>
            <div class="pill">🫧 ${s.pearls}</div>
            <div class="pill" title="${tr.hud.prestige}">${"⭐".repeat(stars)}</div>
          </div>

          <div class="hud-cluster pointer-auto">
            <button class="icon-btn hint-q-btn" data-hint-btn="1" title="${tr.hud.hint}" aria-label="${tr.hud.hint}">?</button>
            <button class="icon-btn" data-recenter="1" title="${tr.camera.recenter}" aria-label="${tr.camera.recenter}">🎯</button>
            <button class="icon-btn ${s.cameraMode === "panorama" ? "active" : ""}" data-toggle-cam="1">
              🌐 ${s.cameraMode === "panorama" ? tr.camera.room : tr.camera.panorama}
            </button>
            <button class="icon-btn" data-replay-tour="1" title="${tr.hud.replayTour}" aria-label="${tr.hud.replayTour}">🎬</button>
            <button class="icon-btn" data-open-photo="1" title="${tr.hud.photo}" aria-label="${tr.hud.photo}">📸</button>
            <button class="icon-btn" data-toggle-lang="1">${s.lang === "cz" ? "🇨🇿" : "🇬🇧"}</button>
            <button class="icon-btn" data-toggle-mute="1">${s.muted ? "🔇" : "🔊"}</button>
            <button class="icon-btn" data-open-parents="1" aria-label="${tr.hud.parents}">⚙️</button>
          </div>
        </div>

        <div class="action-strip-wrap">
          ${this.renderTopActions(s)}
        </div>
      </div>

      <div class="center-toast-area">
        ${this.toastText ? `<div class="speech-bubble">${this.toastText}</div>` : ""}
      </div>

      <div>
        ${singBarHtml}
        <nav class="bottom-nav pointer-auto" aria-label="Rooms">
          ${navHtml}
        </nav>
      </div>

      ${this.renderModal(s)}
      ${this.renderHintOverlay()}
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    const s = this.store.get();
    const tr = t(s.lang);

    this.root.querySelectorAll<HTMLElement>("[data-hint-btn]").forEach((el) => {
      el.onclick = () => this.triggerVisualHint();
    });

    this.root.querySelectorAll<HTMLElement>("[data-recenter]").forEach((el) => {
      el.onclick = () => {
        this.scene.recenterCamera(s.activeRoom, s.cameraMode);
        this.audio.playTone(620, 0.08, "sine", 0.08);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-replay-tour]").forEach((el) => {
      el.onclick = () => {
        this.modal = null;
        this.hintPos = null;
        this.stopMinigame();
        this.scene.startIntroTour();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-room]").forEach((el) => {
      el.onclick = () => {
        const room = el.dataset.room as RoomId;
        this.stopMinigame();
        this.store.setRoom(room);
        this.store.setCameraMode("room");
        this.scene.focusRoom(room, "room", true);
        this.audio.playTone(540, 0.08, "sine", 0.07);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
      el.onclick = () => this.doAction(el.dataset.action!);
    });

    this.root.querySelectorAll<HTMLElement>("[data-egg-tap]").forEach((el) => {
      el.onclick = () => this.handleEggTap();
    });

    this.root.querySelectorAll<HTMLElement>("[data-toggle-cam]").forEach((el) => {
      el.onclick = () => {
        const next = s.cameraMode === "room" ? "panorama" : "room";
        this.store.setCameraMode(next);
        this.scene.focusRoom(s.activeRoom, next, false);
        this.audio.playTone(660, 0.08, "triangle", 0.07);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-toggle-lang]").forEach((el) => {
      el.onclick = () => {
        const next = s.lang === "cz" ? "en" : "cz";
        this.store.setLang(next);
        this.audio.setLang(next);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-toggle-mute]").forEach((el) => {
      el.onclick = () => {
        const next = !s.muted;
        this.store.setMuted(next);
        this.audio.setMuted(next);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-open-modal]").forEach((el) => {
      el.onclick = () => {
        this.modal = el.dataset.openModal as ModalKind;
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-close-modal]").forEach((el) => {
      el.onclick = () => {
        this.modal = null;
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-open-parents]").forEach((el) => {
      el.onclick = () => {
        this.openParentalGate(() => {
          this.modal = "parentSettings";
          this.render();
        });
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-open-family]").forEach((el) => {
      el.onclick = () => {
        this.openParentalGate(() => {
          this.modal = "familyPack";
          this.render();
        });
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-open-photo], [data-retake-photo]").forEach((el) => {
      el.onclick = () => {
        this.audio.playCameraShutter();
        this.postcardDataUrl = this.scene.capturePostcard(
          tr.appTitle,
          tr.stages[s.stage],
          this.store.getPrestigeStars()
        );
        this.modal = "photo";
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-save-photo]").forEach((el) => {
      el.onclick = () => {
        this.openParentalGate(() => {
          const link = document.createElement("a");
          link.href = this.postcardDataUrl;
          link.download = "axo-paxo-3d.png";
          link.click();
          this.modal = null;
          this.showToast(tr.photo.savedToast);
        });
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-verify-gate]").forEach((el) => {
      el.onclick = () => {
        const input = this.root.querySelector<HTMLInputElement>("#gate-answer");
        const val = Number(input?.value.trim());
        if (val === this.gateA * this.gateB) {
          this.gateError = false;
          const cb = this.gateOnSuccess;
          this.gateOnSuccess = null;
          if (cb) cb();
        } else {
          this.gateError = true;
          this.render();
        }
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-reset-egg]").forEach((el) => {
      el.onclick = () => {
        this.stopMinigame();
        this.store.resetToEgg();
        this.scene.focusRoom("bathroom", "room", true);
        this.modal = null;
        this.showToast(tr.parentGate.resetConfirm);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-try-starcape]").forEach((el) => {
      el.onclick = () => {
        this.store.grantPreviewItem("starcape");
        this.audio.playVoice("hatch");
        this.modal = "wardrobe";
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-color]").forEach((el) => {
      el.onclick = () => {
        this.store.setColor(el.dataset.color as ColorId);
        this.audio.playCuteChirp();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-equip]").forEach((el) => {
      el.onclick = () => {
        this.store.toggleEquip(el.dataset.equip as AccessoryId);
        this.audio.playTone(740, 0.08, "sine", 0.09);
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-buy]").forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.buy as AccessoryId;
        const cost = Number(el.dataset.cost);
        if (this.store.unlockItem(id, cost)) {
          this.store.toggleEquip(id);
          this.audio.playMelody([587, 740, 880], 0.08, "triangle", 0.12);
        } else {
          this.showToast(tr.wardrobe.notEnoughPearls);
        }
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-start-game]").forEach((el) => {
      el.onclick = () => {
        const kind = el.dataset.startGame as ActiveMinigame;
        if (s.stage === 0) {
          this.modal = null;
          this.showToast(tr.stageHints[0]);
          return;
        }
        this.modal = null;
        this.minigame = kind;
        this.bubbleScore = 0;
        if (kind === "bubbles") {
          this.scene.startBubbleMinigame();
        }
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLElement>("[data-close-minigame]").forEach((el) => {
      el.onclick = () => this.stopMinigame();
    });

    this.root.querySelectorAll<HTMLElement>("[data-sing]").forEach((el) => {
      el.onclick = () => {
        const n = el.dataset.sing as "1" | "2" | "3" | "4" | "5";
        this.audio.playVoice(`sing_${n}` as "sing_1" | "sing_2" | "sing_3" | "sing_4" | "sing_5");
        this.scene.performSingNote();
        this.store.addReward(3, 1, { happiness: 4 });
      };
    });
  }

  private stopMinigame(): void {
    if (this.minigame === "bubbles") {
      this.scene.stopBubbleMinigame();
      if (this.bubbleScore > 0) {
        const tr = t(this.store.get().lang);
        this.showToast(tr.school.bubbleFinish.replace("{pearls}", String(this.bubbleScore * 2)));
      }
    }
    this.minigame = null;
    this.render();
  }
}
