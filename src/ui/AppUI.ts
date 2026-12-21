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

  // Math Parental Gate state
  private gateA = 6;
  private gateB = 4;
  private gateError = false;
  private gateOnSuccess: (() => void) | null = null;

  constructor(root: HTMLElement, store: GameStore, scene: SceneController, audio: AudioManager) {
    this.root = root;
    this.store = store;
    this.scene = scene;
    this.audio = audio;

    this.store.subscribe(() => this.render());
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
      this.showToast(t(s.lang).speech.car);
    } else if (tag === "axolotl") {
      this.doAction("hug");
    }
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
      evolved = this.store.addReward(6, 3, { cleanliness: 15, happiness: 5 }).evolvedTo;
      this.showToast(tr.speech.soap);
    } else if (action === "shower") {
      this.scene.performShower();
      this.audio.playVoice("bath_shower");
      evolved = this.store.addReward(6, 3, { cleanliness: 20, happiness: 5 }).evolvedTo;
      this.showToast(tr.speech.shower);
    } else if (action === "worm" || action === "melon" || action === "banana") {
      this.scene.performFeed(action as FoodType);
      this.audio.playVoice(`eat_${action}` as "eat_worm" | "eat_melon" | "eat_banana");
      evolved = this.store.addReward(7, 3, { hunger: 20, happiness: 6 }).evolvedTo;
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
      evolved = this.store.addReward(6, 3, { happiness: 14 }).evolvedTo;
      this.showToast(tr.speech.music);
    } else if (action === "hug") {
      this.scene.performHug();
      this.audio.playVoice("hug");
      evolved = this.store.addReward(6, 3, { happiness: 18 }).evolvedTo;
      this.showToast(tr.speech.hug);
    } else if (action === "plushie") {
      this.scene.performPlushie();
      this.audio.playVoice("plushie");
      evolved = this.store.addReward(6, 3, { happiness: 15 }).evolvedTo;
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
          <button class="action-tile egg-cta" data-egg-tap="1">
            <span>🥚</span>
            <span>${tr.hud.eggTapPrompt.replace("{left}", String(left))}</span>
          </button>
        </div>
      `;
    }

    const byRoom: Record<RoomId, { id: string; emoji: string; label: string }[]> = {
      bathroom: [
        { id: "soap", emoji: "🧼", label: tr.actions.soap },
        { id: "shower", emoji: "🚿", label: tr.actions.shower }
      ],
      dining: [
        { id: "worm", emoji: "🪱", label: tr.actions.worm },
        { id: "melon", emoji: "🍉", label: tr.actions.melon },
        { id: "banana", emoji: "🍌", label: tr.actions.banana }
      ],
      bedroom: [
        { id: "night", emoji: "🌙", label: tr.actions.night },
        { id: "morning", emoji: "☀️", label: tr.actions.morning }
      ],
      playroom: [
        { id: "music", emoji: "🎵", label: tr.actions.music },
        { id: "hug", emoji: "💖", label: tr.actions.hug },
        { id: "plushie", emoji: "🧸", label: tr.actions.plushie }
      ]
    };

    const tiles = byRoom[s.activeRoom]
      .map(
        (a) => `
          <button class="action-tile" data-action="${a.id}">
            <span class="emoji">${a.emoji}</span>
            <span>${a.label}</span>
          </button>
        `
      )
      .join("");

    return `
      <div class="action-strip pointer-auto">${tiles}</div>
      <div class="hint-chip">${tr.hud.tapFloorHint}</div>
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
                <div class="item-emoji">🫧</div>
                <div class="item-name">${tr.school.bubbleTitle}</div>
                <div class="item-desc">${tr.school.bubbleDesc}</div>
                <button class="primary-btn" data-start-game="bubbles">${tr.school.play}</button>
              </div>
              <div class="item-card">
                <div class="item-emoji">🎤</div>
                <div class="item-name">${tr.school.singTitle}</div>
                <div class="item-desc">${tr.school.singDesc}</div>
                <button class="primary-btn" data-start-game="singing">${tr.school.play}</button>
              </div>
              <div class="item-card coming-soon">
                <div class="item-emoji">🎨</div>
                <div class="item-name">${tr.school.artTitle}</div>
                <div class="item-desc">${tr.school.artDesc}</div>
                <span class="badge">${tr.school.comingSoon}</span>
              </div>
              <div class="item-card coming-soon">
                <div class="item-emoji">🏊</div>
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
            <img class="postcard-img" src="${this.postcardDataUrl}" alt="3D Axolotl Postcard" />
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
            <button class="secondary-btn" style="width:100%;" data-reset-egg="1">🥚 ${tr.parentGate.resetEgg}</button>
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

    this.root.innerHTML = `
      <div>
        <div class="top-hud">
          <div class="hud-cluster pointer-auto">
            <div class="pill stage-pill" title="${tr.stageHints[s.stage]}">
              <span>${stageIcons[s.stage]}</span>
              <span>${tr.stages[s.stage]}</span>
              <div class="xp-bar"><div class="xp-fill" style="width:${Math.round(prog.ratio * 100)}%"></div></div>
            </div>
            <div class="pill">🫧 ${s.pearls}</div>
            <div class="pill" title="${tr.hud.prestige}">${"⭐".repeat(stars)}</div>
          </div>

          <div class="hud-cluster pointer-auto">
            <button class="icon-btn ${s.cameraMode === "panorama" ? "active" : ""}" data-toggle-cam="1">
              🌐 ${s.cameraMode === "panorama" ? tr.camera.room : tr.camera.panorama}
            </button>
            <button class="icon-btn" data-open-photo="1">📸 ${tr.hud.photo}</button>
            <button class="icon-btn" data-toggle-lang="1">${s.lang === "cz" ? "🇨🇿 CZ" : "🇬🇧 EN"}</button>
            <button class="icon-btn" data-toggle-mute="1">${s.muted ? "🔇" : "🔊"}</button>
            <button class="icon-btn" data-open-parents="1">⚙️</button>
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
          <button class="nav-tile ${s.activeRoom === "bathroom" ? "active" : ""}" data-room="bathroom">
            <span class="emoji">🛁</span><span>${tr.rooms.bathroom}</span>
          </button>
          <button class="nav-tile ${s.activeRoom === "dining" ? "active" : ""}" data-room="dining">
            <span class="emoji">🍽️</span><span>${tr.rooms.dining}</span>
          </button>
          <button class="nav-tile ${s.activeRoom === "bedroom" ? "active" : ""}" data-room="bedroom">
            <span class="emoji">🌙</span><span>${tr.rooms.bedroom}</span>
          </button>
          <button class="nav-tile ${s.activeRoom === "playroom" ? "active" : ""}" data-room="playroom">
            <span class="emoji">💖</span><span>${tr.rooms.playroom}</span>
          </button>
          <button class="nav-tile" data-open-modal="wardrobe">
            <span class="emoji">👗</span><span>${tr.nav.wardrobe}</span>
          </button>
          <button class="nav-tile" data-open-modal="school">
            <span class="emoji">🎒</span><span>${tr.nav.school}</span>
          </button>
        </nav>
      </div>

      ${this.renderModal(s)}
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    const s = this.store.get();
    const tr = t(s.lang);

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
          link.download = "axolotl-world-3d.png";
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
