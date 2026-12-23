import "./style.css";
import { GameStore } from "./state/GameState";
import { AudioManager } from "./audio/AudioManager";
import { SceneController } from "./scene/SceneController";
import { AppUI } from "./ui/AppUI";

const canvas = document.getElementById("scene-canvas") as HTMLCanvasElement;
const uiRoot = document.getElementById("ui-root") as HTMLElement;

const store = new GameStore();
const audio = new AudioManager();

const initial = store.get();
audio.setLang(initial.lang);
audio.setMuted(initial.muted);

let ui: AppUI;

const scene = new SceneController(canvas, {
  onEggTap: () => ui?.handleEggTap(),
  onBubblePop: () => ui?.onBubblePopped(),
  onObjectInteract: (tag) => ui?.handleObjectInteract(tag),
  onStepSound: () => audio.playStep(),
  onTourStep: (step) => ui?.setTourStep(step),
  onTourDismiss: () => ui?.dismissTourIfActive(),
  onFridgeChange: (open) => ui?.setFridgeOpen(open),
  onFriendGreet: (id) => ui?.onFriendGreet(id),
  onRoomChanged: (room) => {
    if (store.get().activeRoom !== room) {
      store.setRoom(room);
    }
  }
});

ui = new AppUI(uiRoot, store, scene, audio);

scene.syncState(initial);

if (!initial.introSeen) {
  scene.startIntroTour();
} else {
  scene.focusRoom(initial.activeRoom, initial.cameraMode, true, true);
}

store.subscribe((next) => {
  scene.syncState(next);
});

// Automatic fresh-version check so home-screen shortcuts always load newly deployed updates immediately
const RELOAD_GUARD_KEY = "axopaxo_reloaded_build";
async function checkForFreshBuild(): Promise<void> {
  try {
    const res = await fetch(`./version.json?ts=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: string };
    if (data.buildId && data.buildId !== __APP_BUILD_ID__) {
      const alreadyReloaded = sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (alreadyReloaded !== data.buildId) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, data.buildId);
        window.location.reload();
      }
    }
  } catch {
    // Offline or network unavailable — fail silently with zero console noise
  }
}

window.setTimeout(() => {
  void checkForFreshBuild();
}, 1500);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void checkForFreshBuild();
  }
});
