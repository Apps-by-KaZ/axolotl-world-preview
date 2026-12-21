import * as THREE from "three";

export interface PBRTexPair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function makeWoodPlankTextures(c1: string, c2: string, grain: string): PBRTexPair {
  const size = 512;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = colCanvas.height = size;
  const ctx = colCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d")!;

  bctx.fillStyle = "#b8b8b8";
  bctx.fillRect(0, 0, size, size);

  const plankH = 64;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
    grad.addColorStop(0, row % 2 === 0 ? c1 : c2);
    grad.addColorStop(1, row % 2 === 0 ? c2 : c1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, plankH);

    // Subtle organic wood grain streaks
    ctx.fillStyle = grain;
    for (let g = 0; g < 18; g++) {
      ctx.globalAlpha = 0.08 + (g % 3) * 0.04;
      const gy = y + 4 + ((g * 19) % (plankH - 8));
      ctx.fillRect((g * 73) % size, gy, 110 + (g % 4) * 35, 2);
    }
    ctx.globalAlpha = 1;

    // Plank seam bevels (color + bump)
    ctx.fillStyle = "rgba(92, 55, 24, 0.22)";
    ctx.fillRect(0, y, size, 3);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(0, y + 3, size, 2);

    bctx.fillStyle = "#303030";
    bctx.fillRect(0, y, size, 3);
    bctx.fillStyle = "#e0e0e0";
    bctx.fillRect(0, y + 3, size, 2);

    // Staggered vertical joint
    const jointX = ((row * 179 + 96) % (size - 80)) + 40;
    ctx.fillStyle = "rgba(92, 55, 24, 0.2)";
    ctx.fillRect(jointX, y, 3, plankH);
    bctx.fillStyle = "#404040";
    bctx.fillRect(jointX, y, 3, plankH);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

export function makeCeramicTileTextures(c1: string, c2: string, grout = "#d8f3f7"): PBRTexPair {
  const size = 512;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = colCanvas.height = size;
  const ctx = colCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d")!;

  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#282828";
  bctx.fillRect(0, 0, size, size);

  const cells = 4;
  const cell = size / cells;
  const pad = 6;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const tx = x * cell + pad;
      const ty = y * cell + pad;
      const tw = cell - pad * 2;
      const th = cell - pad * 2;

      const grad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      const base = (x + y) % 2 === 0 ? c1 : c2;
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.18, base);
      grad.addColorStop(1, base);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 14);
      ctx.fill();

      // Subtle glossy highlight
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.beginPath();
      ctx.roundRect(tx + 8, ty + 8, tw - 24, 14, 7);
      ctx.fill();

      bctx.fillStyle = "#e6e6e6";
      bctx.beginPath();
      bctx.roundRect(tx, ty, tw, th, 14);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

export function makeWallpaperTexture(style: "waves" | "wainscot" | "stars" | "dots"): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  if (style === "waves") {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, "#ecfeff");
    g.addColorStop(1, "#cffafe");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
    ctx.lineWidth = 5;
    for (let y = 32; y < size; y += 56) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 6) * 10;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else if (style === "wainscot") {
    ctx.fillStyle = "#fffbeb";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
    for (let x = 0; x < size; x += 48) {
      ctx.fillRect(x, 0, 22, size);
    }
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(0, size * 0.62, size, size * 0.38);
    ctx.fillStyle = "#f59e0b";
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, size * 0.62, size, 8);
    ctx.globalAlpha = 1;
  } else if (style === "stars") {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, "#f5f3ff");
    g.addColorStop(1, "#ede9fe");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "rgba(167, 139, 250, 0.28)";
    for (let i = 0; i < 28; i++) {
      const sx = (i * 97 + 31) % size;
      const sy = (i * 131 + 23) % size;
      const r = 6 + (i % 3) * 4;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#f0fdf4";
    ctx.fillRect(0, 0, size, size);
    const cols = ["rgba(244,114,182,0.22)", "rgba(56,189,248,0.22)", "rgba(250,204,21,0.26)"];
    for (let y = 32; y < size; y += 64) {
      for (let x = 32; x < size; x += 64) {
        ctx.fillStyle = cols[(x + y) % cols.length];
        ctx.beginPath();
        ctx.arc(x + ((y / 64) % 2) * 24, y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFabricTexture(base: string, stripe: string): PBRTexPair {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement("canvas");
  b.width = b.height = size;
  const bctx = b.getContext("2d")!;
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, size, size);

  // Subtle woven cross-hatch micro-texture
  ctx.fillStyle = stripe;
  for (let i = 0; i < size; i += 8) {
    ctx.globalAlpha = 0.12;
    ctx.fillRect(i, 0, 2, size);
    ctx.fillRect(0, i, size, 2);
    bctx.fillStyle = "#b0b0b0";
    bctx.fillRect(i, 0, 3, size);
    bctx.fillStyle = "#686868";
    bctx.fillRect(0, i, size, 2);
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, bumpMap };
}

export function makeDoorPlaqueTexture(emoji: string, bg1: string, bg2: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  const g = ctx.createRadialGradient(90, 80, 20, 128, 128, 124);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 12;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.font = "116px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 128, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeArtCanvasTexture(kind: "rainbow" | "fish" | "sun" | "heart"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, 256, 192);

  if (kind === "rainbow") {
    const cols = ["#fb7185", "#fbbf24", "#34d399", "#38bdf8", "#a78bfa"];
    cols.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(128, 160, 102 - i * 15, Math.PI, 0);
      ctx.stroke();
    });
  } else if (kind === "fish") {
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(0, 0, 256, 192);
    ctx.font = "86px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🐠", 128, 100);
  } else if (kind === "sun") {
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(0, 0, 256, 192);
    ctx.font = "86px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🌻", 128, 100);
  } else {
    ctx.fillStyle = "#fce7f3";
    ctx.fillRect(0, 0, 256, 192);
    ctx.font = "86px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("💖", 128, 100);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSkyGradientTexture(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  if (!isNight) {
    g.addColorStop(0.0, "#60b8ff");
    g.addColorStop(0.35, "#a5e1ff");
    g.addColorStop(0.62, "#ffe5f1");
    g.addColorStop(0.82, "#fff5d6");
    g.addColorStop(1.0, "#e0f2fe");
  } else {
    g.addColorStop(0.0, "#0b1033");
    g.addColorStop(0.38, "#1e1b5e");
    g.addColorStop(0.68, "#3b237a");
    g.addColorStop(0.88, "#4c2c85");
    g.addColorStop(1.0, "#17183b");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, "rgba(45, 22, 72, 0.32)");
  g.addColorStop(0.6, "rgba(45, 22, 72, 0.12)");
  g.addColorStop(1, "rgba(45, 22, 72, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
