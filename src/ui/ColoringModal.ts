import type { AudioManager } from "../audio/AudioManager";
import type { Lang } from "../i18n";

export interface ColoringModalOptions {
  lang: Lang;
  audio: AudioManager;
  onClose: (drewSomething: boolean) => void;
}

type ColoringPageId = "axolotl" | "castle" | "fish";

const PALETTE: { color: string; nameCs: string; nameEn: string }[] = [
  { color: "#f472b6", nameCs: "Růžová", nameEn: "Pink" },
  { color: "#38bdf8", nameCs: "Modrá", nameEn: "Sky Blue" },
  { color: "#facc15", nameCs: "Žlutá", nameEn: "Yellow" },
  { color: "#4ade80", nameCs: "Zelená", nameEn: "Mint" },
  { color: "#c084fc", nameCs: "Fialová", nameEn: "Lavender" },
  { color: "#fb923c", nameCs: "Oranžová", nameEn: "Orange" },
  { color: "#f43f5e", nameCs: "Červená", nameEn: "Red" },
  { color: "#a16207", nameCs: "Hnědá", nameEn: "Brown" }
];

const CANVAS_W = 720;
const CANVAS_H = 540;

export class ColoringModal {
  private overlay: HTMLDivElement | null = null;
  private paintCanvas: HTMLCanvasElement | null = null;
  private paintCtx: CanvasRenderingContext2D | null = null;
  private lineCanvas: HTMLCanvasElement | null = null;
  private lineCtx: CanvasRenderingContext2D | null = null;

  private activePage: ColoringPageId = "axolotl";
  private activeColor = PALETTE[0].color;
  private isEraser = false;
  private brushSize: "medium" | "big" = "medium";
  private isDrawing = false;
  private lastX = 0;
  private lastY = 0;
  private drewSomething = false;
  private activePointerId: number | null = null;

  private opts: ColoringModalOptions | null = null;

  open(opts: ColoringModalOptions): void {
    this.close(false);
    this.opts = opts;
    this.drewSomething = false;
    this.isEraser = false;
    this.activeColor = PALETTE[0].color;
    this.brushSize = "medium";

    const isEn = opts.lang === "en";
    const overlay = document.createElement("div");
    overlay.className = "kumbal-modal-backdrop coloring-backdrop";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");

    overlay.innerHTML = `
      <div class="coloring-shell">
        <div class="coloring-header">
          <div class="coloring-title">🎨 ${isEn ? "Coloring Book" : "Omalovánky"}</div>
          <div class="coloring-pages">
            <button type="button" class="coloring-page-btn active" data-page="axolotl">🫧 ${isEn ? "Axolotl" : "Axolotlík"}</button>
            <button type="button" class="coloring-page-btn" data-page="castle">🏰 ${isEn ? "House" : "Domeček"}</button>
            <button type="button" class="coloring-page-btn" data-page="fish">🐠 ${isEn ? "Fish" : "Rybička"}</button>
          </div>
          <button type="button" class="kumbal-close-btn" data-close-coloring aria-label="Close">✕ ${isEn ? "Done" : "Hotovo"}</button>
        </div>

        <div class="coloring-stage-wrap">
          <div class="coloring-canvas-stack">
            <canvas class="coloring-paint-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
            <canvas class="coloring-line-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
          </div>
        </div>

        <div class="coloring-toolbar">
          <div class="coloring-swatches">
            ${PALETTE.map(
              (p, i) => `
              <button
                type="button"
                class="coloring-swatch ${i === 0 ? "active" : ""}"
                data-color="${p.color}"
                title="${isEn ? p.nameEn : p.nameCs}"
                aria-label="${isEn ? p.nameEn : p.nameCs}"
                style="background:${p.color}"
              ></button>
            `
            ).join("")}
          </div>
          <div class="coloring-tools">
            <button type="button" class="coloring-tool-btn active" data-brush-toggle>
              <span class="brush-dot medium"></span>
              <span>${isEn ? "Brush" : "Štětec"}</span>
            </button>
            <button type="button" class="coloring-tool-btn" data-eraser>
              🧽 <span>${isEn ? "Eraser" : "Guma"}</span>
            </button>
            <button type="button" class="coloring-tool-btn" data-clear>
              ✨ <span>${isEn ? "New" : "Nový"}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;

    this.paintCanvas = overlay.querySelector(".coloring-paint-canvas");
    this.lineCanvas = overlay.querySelector(".coloring-line-canvas");
    this.paintCtx = this.paintCanvas?.getContext("2d") ?? null;
    this.lineCtx = this.lineCanvas?.getContext("2d") ?? null;

    this.clearPaintLayer();
    this.drawLineArt(this.activePage);
    this.bindEvents();
  }

  close(notify = true): void {
    const wasOpen = this.overlay !== null;
    const drew = this.drewSomething;
    const cb = this.opts?.onClose;
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    this.paintCanvas = null;
    this.paintCtx = null;
    this.lineCanvas = null;
    this.lineCtx = null;
    this.isDrawing = false;
    this.activePointerId = null;
    this.opts = null;
    if (notify && wasOpen && cb) {
      cb(drew);
    }
  }

  private bindEvents(): void {
    if (!this.overlay || !this.paintCanvas) return;

    this.overlay.querySelector("[data-close-coloring]")?.addEventListener("click", () => {
      this.opts?.audio.playPop();
      this.close(true);
    });

    this.overlay.querySelectorAll<HTMLButtonElement>("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const page = btn.dataset.page as ColoringPageId;
        if (!page || page === this.activePage) return;
        this.opts?.audio.playPop();
        this.activePage = page;
        this.overlay?.querySelectorAll("[data-page]").forEach((b) => b.classList.toggle("active", b === btn));
        this.clearPaintLayer();
        this.drawLineArt(page);
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const color = btn.dataset.color;
        if (!color) return;
        this.opts?.audio.playTone(620, 0.06, "sine", 0.08);
        this.activeColor = color;
        this.isEraser = false;
        this.overlay?.querySelectorAll("[data-color]").forEach((b) => b.classList.toggle("active", b === btn));
        this.overlay?.querySelector("[data-eraser]")?.classList.remove("active");
      });
    });

    const brushBtn = this.overlay.querySelector<HTMLButtonElement>("[data-brush-toggle]");
    brushBtn?.addEventListener("click", () => {
      this.opts?.audio.playTone(540, 0.06, "sine", 0.08);
      this.brushSize = this.brushSize === "medium" ? "big" : "medium";
      this.isEraser = false;
      this.overlay?.querySelector("[data-eraser]")?.classList.remove("active");
      const dot = brushBtn.querySelector(".brush-dot");
      if (dot) {
        dot.classList.toggle("medium", this.brushSize === "medium");
        dot.classList.toggle("big", this.brushSize === "big");
      }
    });

    const eraserBtn = this.overlay.querySelector<HTMLButtonElement>("[data-eraser]");
    eraserBtn?.addEventListener("click", () => {
      this.opts?.audio.playTone(440, 0.06, "triangle", 0.08);
      this.isEraser = !this.isEraser;
      eraserBtn.classList.toggle("active", this.isEraser);
    });

    this.overlay.querySelector("[data-clear]")?.addEventListener("click", () => {
      this.opts?.audio.playPop();
      this.clearPaintLayer();
    });

    const canvas = this.paintCanvas;

    const getCanvasPos = (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H
      };
    };

    const startStroke = (clientX: number, clientY: number): void => {
      const pos = getCanvasPos(clientX, clientY);
      this.isDrawing = true;
      this.lastX = pos.x;
      this.lastY = pos.y;
      this.drawSegment(pos.x, pos.y, pos.x, pos.y);
    };

    const moveStroke = (clientX: number, clientY: number): void => {
      if (!this.isDrawing) return;
      const pos = getCanvasPos(clientX, clientY);
      this.drawSegment(this.lastX, this.lastY, pos.x, pos.y);
      this.lastX = pos.x;
      this.lastY = pos.y;
    };

    const endStroke = (): void => {
      this.isDrawing = false;
      this.activePointerId = null;
    };

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      startStroke(e.clientX, e.clientY);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!this.isDrawing || (this.activePointerId !== null && e.pointerId !== this.activePointerId)) return;
      e.preventDefault();
      moveStroke(e.clientX, e.clientY);
    });

    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);

    // Prevent mobile scroll/pull-to-refresh while coloring with touch
    canvas.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        if (!this.isDrawing && e.touches.length > 0) {
          startStroke(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: false }
    );
    canvas.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
        if (this.isDrawing && e.touches.length > 0) {
          moveStroke(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: false }
    );
    canvas.addEventListener("touchend", () => endStroke());
  }

  private drawSegment(x1: number, y1: number, x2: number, y2: number): void {
    const ctx = this.paintCtx;
    if (!ctx) return;
    const width = this.brushSize === "big" ? 36 : 18;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = this.isEraser ? "#fffdf9" : this.activeColor;
    ctx.lineWidth = this.isEraser ? width + 8 : width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2 + 0.01);
    ctx.stroke();
    ctx.restore();
    if (!this.isEraser) {
      this.drewSomething = true;
    }
  }

  private clearPaintLayer(): void {
    const ctx = this.paintCtx;
    if (!ctx) return;
    ctx.fillStyle = "#fffdf9";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  private drawLineArt(page: ColoringPageId): void {
    const ctx = this.lineCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.save();
    ctx.strokeStyle = "#2b1f3a";
    ctx.fillStyle = "#2b1f3a";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (page === "axolotl") {
      this.drawAxolotlPage(ctx);
    } else if (page === "castle") {
      this.drawCastlePage(ctx);
    } else {
      this.drawFishPage(ctx);
    }
    ctx.restore();
  }

  private drawAxolotlPage(ctx: CanvasRenderingContext2D): void {
    // Cute smiling Axolotl with crown & bubbles
    // Tail
    ctx.beginPath();
    ctx.moveTo(475, 365);
    ctx.quadraticCurveTo(615, 340, 635, 255);
    ctx.quadraticCurveTo(565, 275, 488, 325);
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.ellipse(360, 360, 128, 92, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Belly oval
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(360, 380, 74, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 6.5;

    // Cute little legs
    for (const [lx, ly] of [[265, 430], [320, 446], [405, 446], [456, 430]]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 26, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Feathery gills (3 left, 3 right)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const angle = sx * (0.45 - i * 0.42);
        const gx = 360 + sx * 135;
        const gy = 170 + i * 40;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 44, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Head
    ctx.beginPath();
    ctx.ellipse(360, 215, 118, 92, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cute Crown on head
    ctx.beginPath();
    ctx.moveTo(300, 134);
    ctx.lineTo(292, 72);
    ctx.lineTo(330, 104);
    ctx.lineTo(360, 56);
    ctx.lineTo(390, 104);
    ctx.lineTo(428, 72);
    ctx.lineTo(420, 134);
    ctx.closePath();
    ctx.stroke();

    // Big cute eyes
    for (const ex of [315, 405]) {
      ctx.beginPath();
      ctx.arc(ex, 206, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex - 4, 201, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b1f3a";
    }

    // Cheeks
    ctx.lineWidth = 4;
    for (const cx of [282, 438]) {
      ctx.beginPath();
      ctx.ellipse(cx, 232, 18, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 6.5;

    // Big happy smile
    ctx.beginPath();
    ctx.arc(360, 224, 34, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Floating bubbles
    const bubbles: [number, number, number][] = [
      [115, 115, 34], [150, 185, 20], [95, 230, 14],
      [600, 110, 30], [560, 175, 18], [625, 180, 12]
    ];
    for (const [bx, by, br] of bubbles) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 6.5;
    }

    // Little heart
    this.drawHeartOutline(ctx, 130, 360, 28);
  }

  private drawCastlePage(ctx: CanvasRenderingContext2D): void {
    // Ground hill
    ctx.beginPath();
    ctx.moveTo(20, 468);
    ctx.quadraticCurveTo(360, 415, 700, 468);
    ctx.stroke();

    // Main house body
    ctx.beginPath();
    ctx.roundRect(220, 235, 280, 215, 18);
    ctx.stroke();

    // Cute roof triangle
    ctx.beginPath();
    ctx.moveTo(192, 240);
    ctx.lineTo(360, 108);
    ctx.lineTo(528, 240);
    ctx.closePath();
    ctx.stroke();

    // Chimney
    ctx.beginPath();
    ctx.roundRect(435, 130, 42, 70, 6);
    ctx.stroke();

    // Arched door
    ctx.beginPath();
    ctx.moveTo(322, 450);
    ctx.lineTo(322, 355);
    ctx.arc(360, 355, 38, Math.PI, 0);
    ctx.lineTo(398, 450);
    ctx.closePath();
    ctx.stroke();

    // Door knob
    ctx.beginPath();
    ctx.arc(382, 398, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Round windows
    for (const wx of [272, 448]) {
      ctx.beginPath();
      ctx.arc(wx, 305, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx - 32, 305);
      ctx.lineTo(wx + 32, 305);
      ctx.moveTo(wx, 273);
      ctx.lineTo(wx, 337);
      ctx.stroke();
    }

    // Heart on attic
    this.drawHeartOutline(ctx, 360, 195, 22);

    // Smiling Sun
    ctx.beginPath();
    ctx.arc(110, 105, 44, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(110 + Math.cos(a) * 56, 105 + Math.sin(a) * 56);
      ctx.lineTo(110 + Math.cos(a) * 76, 105 + Math.sin(a) * 76);
      ctx.stroke();
    }

    // Fluffy cloud
    ctx.beginPath();
    ctx.arc(575, 112, 28, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(608, 96, 32, Math.PI, Math.PI * 2);
    ctx.arc(642, 112, 26, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.stroke();

    // Two big flowers
    for (const fx of [125, 595]) {
      ctx.beginPath();
      ctx.moveTo(fx, 458);
      ctx.lineTo(fx, 365);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 24, 345 + Math.sin(a) * 24, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(fx, 345, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawFishPage(ctx: CanvasRenderingContext2D): void {
    // Sea floor wave
    ctx.beginPath();
    ctx.moveTo(20, 475);
    ctx.quadraticCurveTo(180, 435, 360, 468);
    ctx.quadraticCurveTo(540, 495, 700, 455);
    ctx.stroke();

    // Big cute fish body
    ctx.beginPath();
    ctx.ellipse(340, 260, 148, 98, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Fish tail fin
    ctx.beginPath();
    ctx.moveTo(482, 260);
    ctx.lineTo(595, 175);
    ctx.quadraticCurveTo(568, 260, 595, 345);
    ctx.closePath();
    ctx.stroke();

    // Top & bottom fins
    ctx.beginPath();
    ctx.moveTo(295, 166);
    ctx.quadraticCurveTo(355, 92, 412, 174);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(315, 355);
    ctx.quadraticCurveTo(360, 412, 405, 348);
    ctx.stroke();

    // Decorative stripes on fish
    ctx.beginPath();
    ctx.moveTo(335, 165);
    ctx.quadraticCurveTo(305, 260, 335, 355);
    ctx.moveTo(395, 175);
    ctx.quadraticCurveTo(368, 260, 395, 345);
    ctx.stroke();

    // Eye & smile
    ctx.beginPath();
    ctx.arc(248, 240, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(243, 234, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b1f3a";

    ctx.beginPath();
    ctx.arc(232, 280, 24, 0.25, Math.PI * 0.85);
    ctx.stroke();

    // Cute Starfish on bottom left
    ctx.beginPath();
    const sx = 145, sy = 412;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 52 : 24;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Bubbles
    for (const [bx, by, br] of [[155, 195, 22], [125, 130, 30], [175, 95, 16]]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Seaweed right
    for (const wx of [610, 650]) {
      ctx.beginPath();
      ctx.moveTo(wx, 462);
      ctx.bezierCurveTo(wx - 26, 405, wx + 26, 365, wx - 6, 315);
      ctx.stroke();
    }
  }

  private drawHeartOutline(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.8);
    ctx.bezierCurveTo(cx - size * 1.3, cy, cx - size * 0.9, cy - size, cx, cy - size * 0.35);
    ctx.bezierCurveTo(cx + size * 0.9, cy - size, cx + size * 1.3, cy, cx, cy + size * 0.8);
    ctx.closePath();
    ctx.stroke();
  }
}
