import type { AudioManager } from "../audio/AudioManager";
import type { Lang } from "../i18n";

export interface RetroGameModalOptions {
  lang: Lang;
  audio: AudioManager;
  onClose: (coinsCollected: number) => void;
}

interface CoinItem {
  x: number;
  y: number;
  r: number;
  collected: boolean;
  phase: number;
}

interface ObstacleItem {
  x: number;
  w: number;
  h: number;
  kind: "bush" | "mushroom";
  bonked: boolean;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

const GAME_W = 640;
const GAME_H = 380;
const GROUND_Y = 312;

export class RetroGameModal {
  private overlay: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private coinBadge: HTMLElement | null = null;
  private rafId = 0;
  private lastTs = 0;
  private opts: RetroGameModalOptions | null = null;

  // Player (CUTE HUMAN KID - NOT an axolotl!)
  private playerX = 120;
  private playerY = GROUND_Y;
  private playerVy = 0;
  private jumpsUsed = 0;
  private runTime = 0;
  private squash = 1;
  private blinkTimer = 0;

  // World state
  private scrollX = 0;
  private speed = 205;
  private coinsCollected = 0;
  private coins: CoinItem[] = [];
  private obstacles: ObstacleItem[] = [];
  private sparkles: SparkleParticle[] = [];
  private labels: FloatingLabel[] = [];
  private nextSpawnX = 340;
  private nextObstacleX = 560;
  private lastJumpTapMs = 0;

  private keyHandler = (e: KeyboardEvent): void => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === "Escape") {
      this.close(true);
    }
  };

  open(opts: RetroGameModalOptions): void {
    this.close(false);
    this.opts = opts;
    this.resetGame();

    const isEn = opts.lang === "en";
    const overlay = document.createElement("div");
    overlay.className = "kumbal-modal-backdrop retro-backdrop";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");

    overlay.innerHTML = `
      <div class="retro-crt-frame">
        <div class="retro-crt-top">
          <div class="retro-brand">
            <span class="retro-led"></span>
            <span>AXO-PC 95 · ${isEn ? "Coin Jump" : "Skákačka pro mince"}</span>
          </div>
          <div class="retro-coin-pill">🪙 <span data-retro-coins>0</span></div>
          <button type="button" class="kumbal-close-btn" data-close-retro aria-label="Close">✕ ${isEn ? "Done" : "Hotovo"}</button>
        </div>

        <div class="retro-screen-bezel">
          <canvas class="retro-game-canvas" width="${GAME_W}" height="${GAME_H}"></canvas>
          <div class="retro-scanlines"></div>
        </div>

        <div class="retro-crt-bottom">
          <button type="button" class="retro-jump-btn" data-retro-jump>⬆️ ${isEn ? "TAP TO JUMP!" : "ŤUKNI A SKOČ!"}</button>
          <div class="retro-vent-slots"><span></span><span></span><span></span><span></span></div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = overlay.querySelector(".retro-game-canvas");
    this.ctx = this.canvas?.getContext("2d") ?? null;
    this.coinBadge = overlay.querySelector("[data-retro-coins]");

    this.bindEvents();
    window.addEventListener("keydown", this.keyHandler);

    this.lastTs = performance.now();
    const tick = (ts: number): void => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  close(notify = true): void {
    const wasOpen = this.overlay !== null;
    const coins = this.coinsCollected;
    const cb = this.opts?.onClose;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    window.removeEventListener("keydown", this.keyHandler);
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    this.canvas = null;
    this.ctx = null;
    this.coinBadge = null;
    this.opts = null;
    if (notify && wasOpen && cb) {
      cb(coins);
    }
  }

  private resetGame(): void {
    this.playerX = 120;
    this.playerY = GROUND_Y;
    this.playerVy = 0;
    this.jumpsUsed = 0;
    this.runTime = 0;
    this.squash = 1;
    this.blinkTimer = 0;
    this.scrollX = 0;
    this.coinsCollected = 0;
    this.coins = [];
    this.obstacles = [];
    this.sparkles = [];
    this.labels = [];
    this.nextSpawnX = 250;
    this.nextObstacleX = 520;

    // Seed initial welcoming coin arcs right ahead of the player!
    this.spawnCoinArc(250, 215, 4);
    this.spawnCoinArc(470, 170, 4);
    this.nextSpawnX = 240;
    this.nextObstacleX = 320;
  }

  private bindEvents(): void {
    if (!this.overlay || !this.canvas) return;

    this.overlay.querySelector("[data-close-retro]")?.addEventListener("click", () => {
      this.opts?.audio.playPop();
      this.close(true);
    });

    const jumpTrigger = (e: Event): void => {
      e.preventDefault();
      this.triggerJump();
    };

    const canvas = this.canvas;
    canvas.addEventListener("pointerdown", jumpTrigger);
    canvas.addEventListener("touchstart", jumpTrigger, { passive: false });

    const jumpBtn = this.overlay.querySelector("[data-retro-jump]");
    jumpBtn?.addEventListener("pointerdown", jumpTrigger);
    jumpBtn?.addEventListener("touchstart", jumpTrigger, { passive: false });
  }

  private triggerJump(): void {
    const now = performance.now();
    // Guard against duplicate touchstart + pointerdown in the same tap
    if (now - this.lastJumpTapMs < 70) return;
    this.lastJumpTapMs = now;

    if (this.jumpsUsed < 2) {
      const isSecond = this.jumpsUsed === 1;
      this.playerVy = isSecond ? -470 : -520;
      this.jumpsUsed += 1;
      this.squash = 1.24;
      this.opts?.audio.playTone(isSecond ? 640 : 480, 0.11, "square", 0.08);
      this.opts?.audio.playTone(isSecond ? 840 : 660, 0.09, "triangle", 0.07, 0.04);
      // Cute jump puff sparkles
      for (let i = 0; i < 6; i++) {
        this.sparkles.push({
          x: this.playerX + (Math.random() - 0.5) * 26,
          y: this.playerY - 4,
          vx: (Math.random() - 0.5) * 90,
          vy: -20 - Math.random() * 50,
          life: 0.35,
          color: isSecond ? "#f472b6" : "#ffffff"
        });
      }
    }
  }

  private spawnCoinArc(startX: number, peakY: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const arc = Math.sin(t * Math.PI);
      this.coins.push({
        x: startX + i * 44,
        y: peakY + (1 - arc) * 55,
        r: 16,
        collected: false,
        phase: i * 0.55
      });
    }
  }

  private update(dt: number): void {
    this.runTime += dt;
    this.scrollX += this.speed * dt;
    if (this.blinkTimer > 0) this.blinkTimer = Math.max(0, this.blinkTimer - dt);
    this.squash += (1 - this.squash) * Math.min(1, dt * 11);

    // Player gravity & ground landing
    this.playerVy += 1260 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY >= GROUND_Y) {
      if (this.jumpsUsed > 0) this.squash = 0.82;
      this.playerY = GROUND_Y;
      this.playerVy = 0;
      this.jumpsUsed = 0;
    }

    // Spawn upcoming coin arcs cleanly spaced apart
    this.nextSpawnX -= this.speed * dt;
    if (this.nextSpawnX <= 0) {
      const pattern = Math.floor(Math.random() * 3);
      const peakY = pattern === 0 ? 225 : pattern === 1 ? 168 : 136;
      const count = 3 + Math.floor(Math.random() * 2);
      this.spawnCoinArc(GAME_W + 50, peakY, count);
      this.nextSpawnX = 260 + Math.random() * 110;
    }

    // Spawn cute obstacles cleanly spaced apart
    this.nextObstacleX -= this.speed * dt;
    if (this.nextObstacleX <= 0) {
      this.obstacles.push({
        x: GAME_W + 60,
        w: 36,
        h: 32,
        kind: Math.random() < 0.5 ? "mushroom" : "bush",
        bonked: false
      });
      this.nextObstacleX = 380 + Math.random() * 180;
    }

    // Move coins & check collection
    const pCenterX = this.playerX;
    const pCenterY = this.playerY - 30;
    for (const c of this.coins) {
      c.x -= this.speed * dt;
      c.phase += dt * 5;
      if (!c.collected) {
        const dist = Math.hypot(c.x - pCenterX, c.y - pCenterY);
        if (dist < c.r + 28) {
          c.collected = true;
          this.coinsCollected += 1;
          if (this.coinBadge) this.coinBadge.textContent = String(this.coinsCollected);
          this.opts?.audio.playTone(880, 0.08, "sine", 0.11);
          this.opts?.audio.playTone(1318, 0.12, "sine", 0.1, 0.06);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            this.sparkles.push({
              x: c.x,
              y: c.y,
              vx: Math.cos(a) * (70 + Math.random() * 60),
              vy: Math.sin(a) * (70 + Math.random() * 60),
              life: 0.45,
              color: i % 2 === 0 ? "#fde047" : "#fb923c"
            });
          }
          this.labels.push({
            x: c.x,
            y: c.y - 10,
            text: "+1 🪙",
            life: 0.7,
            color: "#fef08a"
          });
        }
      }
    }
    this.coins = this.coins.filter((c) => !c.collected && c.x > -40);

    // Move obstacles & gentle kid-friendly bonk (never harsh!)
    for (const o of this.obstacles) {
      o.x -= this.speed * dt;
      if (!o.bonked && this.blinkTimer <= 0) {
        const hitX = Math.abs(o.x - this.playerX) < 26;
        const hitY = this.playerY > GROUND_Y - o.h + 6;
        if (hitX && hitY) {
          o.bonked = true;
          this.blinkTimer = 0.7;
          this.playerVy = -340;
          this.jumpsUsed = 1;
          this.squash = 1.18;
          this.opts?.audio.playTone(260, 0.1, "triangle", 0.11);
          this.opts?.audio.playTone(340, 0.09, "sine", 0.09, 0.05);
          this.labels.push({
            x: this.playerX,
            y: this.playerY - 64,
            text: "Hop! 🍄",
            life: 0.75,
            color: "#ffffff"
          });
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -60);

    // Sparkles & floating labels
    for (const sp of this.sparkles) {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
    }
    this.sparkles = this.sparkles.filter((sp) => sp.life > 0);

    for (const lb of this.labels) {
      lb.y -= 42 * dt;
      lb.life -= dt;
    }
    this.labels = this.labels.filter((lb) => lb.life > 0);
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    // Bright cheerful retro sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, "#7dd3fc");
    sky.addColorStop(0.65, "#bae6fd");
    sky.addColorStop(1, "#fef9c3");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Retro smiling sun
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(560, 62, 30, 0, Math.PI * 2);
    ctx.fill();

    // Parallax fluffy clouds
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 210 - (this.scrollX * 0.22)) % (GAME_W + 160) + (GAME_W + 160)) % (GAME_W + 160) - 80;
      const cy = 54 + (i % 2) * 34;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.arc(cx + 18, cy - 8, 22, 0, Math.PI * 2);
      ctx.arc(cx + 38, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rolling pastel green hills
    ctx.fillStyle = "#86efac";
    for (let i = 0; i < 5; i++) {
      const hx = ((i * 190 - (this.scrollX * 0.45)) % (GAME_W + 220) + (GAME_W + 220)) % (GAME_W + 220) - 110;
      ctx.beginPath();
      ctx.arc(hx, GROUND_Y + 24, 95, Math.PI, 0);
      ctx.fill();
    }

    // Ground grass & retro soil
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(0, GROUND_Y, GAME_W, 18);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(0, GROUND_Y + 18, GAME_W, GAME_H - GROUND_Y - 18);

    // Scrolling grass tufts
    ctx.fillStyle = "#22c55e";
    for (let i = 0; i < 12; i++) {
      const gx = ((i * 64 - this.scrollX) % (GAME_W + 64) + (GAME_W + 64)) % (GAME_W + 64) - 32;
      ctx.fillRect(gx, GROUND_Y - 4, 10, 6);
    }

    // Cute obstacles (bushes & mushrooms)
    for (const o of this.obstacles) {
      if (o.kind === "mushroom") {
        // Stem
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(o.x - 8, GROUND_Y - 16, 16, 16);
        // Red spotted cap
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.arc(o.x, GROUND_Y - 14, 18, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(o.x - 7, GROUND_Y - 22, 3.5, 0, Math.PI * 2);
        ctx.arc(o.x + 6, GROUND_Y - 24, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cute round berry bush
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.arc(o.x - 10, GROUND_Y - 12, 13, 0, Math.PI * 2);
        ctx.arc(o.x + 10, GROUND_Y - 12, 13, 0, Math.PI * 2);
        ctx.arc(o.x, GROUND_Y - 20, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(o.x - 5, GROUND_Y - 18, 3, 0, Math.PI * 2);
        ctx.arc(o.x + 7, GROUND_Y - 13, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shiny spinning golden coins
    for (const c of this.coins) {
      const spin = Math.max(0.32, Math.abs(Math.cos(c.phase)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(spin, 1);
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#ca8a04";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(-4, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw the CUTE LITTLE HUMAN PLAYER!
    this.drawHumanPlayer(ctx);

    // Sparkles
    for (const sp of this.sparkles) {
      ctx.globalAlpha = Math.max(0, sp.life * 2);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating +1 / Hop! labels
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    for (const lb of this.labels) {
      ctx.globalAlpha = Math.min(1, lb.life * 1.6);
      ctx.fillStyle = "#1e1b4b";
      ctx.fillText(lb.text, lb.x + 1.5, lb.y + 1.5);
      ctx.fillStyle = lb.color;
      ctx.fillText(lb.text, lb.x, lb.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }

  private drawHumanPlayer(ctx: CanvasRenderingContext2D): void {
    if (this.blinkTimer > 0 && Math.floor(this.blinkTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const inAir = this.playerY < GROUND_Y - 2;
    const stride = inAir ? 0.55 : Math.sin(this.runTime * 15);
    const bounce = inAir ? 0 : Math.abs(Math.sin(this.runTime * 15)) * 4;

    ctx.save();
    ctx.translate(this.playerX, this.playerY - bounce);
    ctx.scale(2 - this.squash, this.squash);

    // Ground shadow
    if (!inAir) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back leg
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3, -18);
    ctx.lineTo(-4 - stride * 12, -3);
    ctx.stroke();

    // Front leg
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.lineTo(5 + stride * 12, -3);
    ctx.stroke();

    // Little sneakers
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-4 - stride * 12 + 3, -2, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(5 + stride * 12 + 3, -2, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso (bright cozy pink hoodie/shirt)
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.roundRect(-13, -40, 26, 24, 9);
    ctx.fill();

    // Cute star on shirt
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(2, -28, 4, 0, Math.PI * 2);
    ctx.fill();

    // Arms swinging
    ctx.strokeStyle = "#fbcfe8";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(10 + stride * 9, inAir ? -44 : -24);
    ctx.stroke();

    // Head (warm human skin tone)
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -54, 16, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful brown hair + ponytail!
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.arc(-1, -58, 16.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    // Cute ponytail bouncing behind
    ctx.beginPath();
    ctx.ellipse(-18, -56 + stride * 2.5, 8, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    // Hair tie
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.arc(-13, -57, 3, 0, Math.PI * 2);
    ctx.fill();

    // Cute smiling face (facing right)
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(5, -55, 2.5, 0, Math.PI * 2);
    ctx.arc(12, -55, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheek
    ctx.fillStyle = "rgba(244, 114, 182, 0.55)";
    ctx.beginPath();
    ctx.arc(3, -50, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Happy smile
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(8, -51, 4.5, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
