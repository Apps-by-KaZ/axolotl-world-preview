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
