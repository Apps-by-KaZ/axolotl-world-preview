import type { Lang } from "../i18n";

export type VoiceKey =
  | "greet"
  | "intro_welcome"
  | "hatch"
  | "happy"
  | "door_locked"
  | "eat_worm"
  | "eat_melon"
  | "eat_banana"
  | "bath_soap"
  | "bath_shower"
  | "sleep_night"
  | "wake_morning"
  | "hug"
  | "plushie"
  | "sing_1"
  | "sing_2"
  | "sing_3"
  | "sing_4"
  | "sing_5";

export interface VoiceManifestEntry {
  key: VoiceKey;
  available: boolean;
  ext: "mp3" | "wav";
  descriptionCz: string;
}

export const VOICE_MANIFEST: Record<VoiceKey, VoiceManifestEntry> = {
  greet: { key: "greet", available: false, ext: "mp3", descriptionCz: "Ahoj! Pojď si hrát!" },
  intro_welcome: { key: "intro_welcome", available: false, ext: "mp3", descriptionCz: "Vítej v mém domečku Axo Paxo!" },
  hatch: { key: "hatch", available: false, ext: "mp3", descriptionCz: "Jééé, už jsem tady!" },
  happy: { key: "happy", available: false, ext: "mp3", descriptionCz: "Veselé zachichotání" },
  door_locked: { key: "door_locked", available: false, ext: "mp3", descriptionCz: "Ťuk ťuk! Tady brzy otevřeme!" },
  eat_worm: { key: "eat_worm", available: false, ext: "mp3", descriptionCz: "Mňam, žížalka!" },
  eat_melon: { key: "eat_melon", available: false, ext: "mp3", descriptionCz: "Sladký meloun!" },
  eat_banana: { key: "eat_banana", available: false, ext: "mp3", descriptionCz: "Banánek!" },
  bath_soap: { key: "bath_soap", available: false, ext: "mp3", descriptionCz: "Bublinky šimrají!" },
  bath_shower: { key: "bath_shower", available: false, ext: "mp3", descriptionCz: "Sprcha, jupí!" },
  sleep_night: { key: "sleep_night", available: false, ext: "mp3", descriptionCz: "Dobrou noc..." },
  wake_morning: { key: "wake_morning", available: false, ext: "mp3", descriptionCz: "Dobré ráno!" },
  hug: { key: "hug", available: false, ext: "mp3", descriptionCz: "Objetí! Mám tě rád!" },
  plushie: { key: "plushie", available: false, ext: "mp3", descriptionCz: "Můj plyšáček!" },
  sing_1: { key: "sing_1", available: false, ext: "mp3", descriptionCz: "Zpěv nota Do" },
  sing_2: { key: "sing_2", available: false, ext: "mp3", descriptionCz: "Zpěv nota Re" },
  sing_3: { key: "sing_3", available: false, ext: "mp3", descriptionCz: "Zpěv nota Mi" },
  sing_4: { key: "sing_4", available: false, ext: "mp3", descriptionCz: "Zpěv nota Fa" },
  sing_5: { key: "sing_5", available: false, ext: "mp3", descriptionCz: "Zpěv nota Sol" }
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lang: Lang = "cz";
  private voiceCache = new Map<string, HTMLAudioElement>();

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playVoice(key: VoiceKey): void {
    if (this.muted) return;
    const entry = VOICE_MANIFEST[key];
    if (entry?.available) {
      const url = `./audio/voice/${this.lang}/${key}.${entry.ext}`;
      let audio = this.voiceCache.get(url);
      if (!audio) {
        audio = new Audio(url);
        this.voiceCache.set(url, audio);
      }
      audio.currentTime = 0;
      audio.play().catch(() => this.playFallbackVoiceSynth(key));
      return;
    }
    this.playFallbackVoiceSynth(key);
  }

  private playFallbackVoiceSynth(key: VoiceKey): void {
    if (key.startsWith("sing_")) {
      const idx = Number(key.split("_")[1]) - 1;
      const freqs = [523.25, 587.33, 659.25, 698.46, 783.99];
      this.playSingNote(freqs[idx] ?? 523.25);
      return;
    }
    switch (key) {
      case "hatch":
        this.playMelody([523.25, 659.25, 783.99, 1046.5], 0.11, "triangle", 0.15);
        break;
      case "intro_welcome":
        this.playMelody([523.25, 659.25, 783.99], 0.12, "sine", 0.1);
        break;
      case "door_locked":
        this.playDoorKnock();
        break;
      case "eat_worm":
      case "eat_melon":
      case "eat_banana":
        this.playChomp();
        break;
      case "bath_soap":
        this.playBubbles();
        break;
      case "bath_shower":
        this.playShower();
        break;
      case "sleep_night":
        this.playMelody([659.25, 587.33, 523.25, 392.0], 0.18, "sine", 0.12);
        break;
      case "wake_morning":
        this.playMelody([523.25, 659.25, 783.99, 880.0], 0.1, "sine", 0.14);
        break;
      case "hug":
      case "plushie":
        this.playMelody([587.33, 739.99, 880.0], 0.09, "sine", 0.13);
        break;
      default:
        this.playCuteChirp();
    }
  }

  playTone(freq: number, duration = 0.15, type: OscillatorType = "sine", volume = 0.12, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMelody(notes: number[], step = 0.12, type: OscillatorType = "sine", volume = 0.12): void {
    notes.forEach((n, i) => this.playTone(n, step * 1.4, type, volume, i * step));
  }

  /** Soft wooden door swing creak + latch click. */
  playDoorLatch(closing: boolean): void {
    this.playTone(closing ? 150 : 210, 0.12, "triangle", 0.12, 0);
    this.playTone(closing ? 120 : 260, 0.05, "square", 0.05, closing ? 0.32 : 0.05);
    this.playTone(closing ? 880 : 660, 0.06, "sine", 0.05, closing ? 0.34 : 0.1);
  }

  playDoorKnock(): void {
    // Soft playful wooden knock-knock + sparkle chime
    this.playTone(190, 0.06, "triangle", 0.18, 0);
    this.playTone(165, 0.06, "triangle", 0.16, 0.13);
    this.playTone(784, 0.14, "sine", 0.08, 0.28);
  }

  playTourChime(step: number): void {
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    this.playTone(notes[step % notes.length], 0.22, "sine", 0.09);
  }

  playHintChime(): void {
    this.playMelody([659.25, 880.0], 0.08, "sine", 0.11);
  }

  playEggTap(): void {
    this.playTone(420, 0.08, "triangle", 0.14);
    this.playTone(620, 0.09, "sine", 0.1, 0.05);
  }

  playCuteChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playSingNote(freq: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.45);
    osc2.stop(now + 0.45);
  }

  playBubbles(): void {
    [480, 620, 760, 920].forEach((f, i) => this.playTone(f, 0.08, "sine", 0.09, i * 0.07));
  }

  playShower(): void {
    [880, 780, 940, 820, 1020].forEach((f, i) => this.playTone(f, 0.07, "sine", 0.07, i * 0.055));
  }

  playChomp(): void {
    this.playTone(300, 0.08, "triangle", 0.13, 0);
    this.playTone(380, 0.08, "triangle", 0.13, 0.11);
    this.playTone(680, 0.14, "sine", 0.12, 0.24);
  }

  /** Cheerful checkout scanner "píp!" */
  playBeep(count = 1): void {
    for (let i = 0; i < Math.min(5, Math.max(1, count)); i++) this.playTone(1568, 0.09, "square", 0.06, i * 0.16);
    this.playMelody([784, 988, 1175, 1568], 0.08, "sine", 0.09);
  }

  /** Cute friend greeting sound per animal. */
  playFriend(id: string): void {
    const m: Record<string, number[]> = { bunny: [880, 1175, 1397], kitten: [1047, 988, 1319], puppy: [523, 659, 523], frog: [330, 262, 392] };
    this.playMelody(m[id] ?? [660, 880], 0.09, id === "frog" ? "triangle" : "sine", 0.1);
  }

  playPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.07);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCarVroom(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.35);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playRadioTune(): void {
    this.playMelody([523.25, 659.25, 783.99, 659.25, 880, 783.99], 0.13, "triangle", 0.12);
  }

  playCameraShutter(): void {
    this.playTone(950, 0.05, "square", 0.08, 0);
    this.playTone(1350, 0.08, "sine", 0.08, 0.05);
  }

  playStep(): void {
    this.playTone(280 + Math.random() * 80, 0.04, "sine", 0.04);
  }
}
