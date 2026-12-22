import * as THREE from "three";

function configureTex(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRTexPair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/** Smooth pastel ceramic bathroom/pool tiles with soft grout bevel & subtle warm porcelain sheen. */
export function makeCeramicTileTextures(
  baseHex: string,
  altHex: string,
  groutHex = "#dce6ef",
  repeatX = 4,
  repeatY = 4
): PBRTexPair {
  const size = 256;
  const cMap = document.createElement("canvas");
  cMap.width = cMap.height = size;
  const ctx = cMap.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = cBump.height = size;
  const bctx = cBump.getContext("2d")!;

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#5a5a5a";
  bctx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  const pad = 4;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const px = x * step + pad;
      const py = y * step + pad;
      const w = step - pad * 2;
      const h = step - pad * 2;

      ctx.fillStyle = (x + y) % 2 === 0 ? baseHex : altHex;
      ctx.beginPath();
      ctx.roundRect(px, py, w, h, 8);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.roundRect(px + 4, py + 4, w - 8, h * 0.3, 6);
      ctx.fill();

      ctx.fillStyle = "rgba(70,60,90,0.06)";
      ctx.beginPath();
      ctx.roundRect(px + 3, py + h * 0.78, w - 6, h * 0.18, 5);
      ctx.fill();

      bctx.fillStyle = "#efefef";
      bctx.beginPath();
      bctx.roundRect(px, py, w, h, 8);
      bctx.fill();
    }
  }

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false)
  };
}

/** Warm cozy hardwood planks with alternating plank tones, organic grain, and soft bevel seams. */
export function makeWoodPlankTextures(
  baseHex: string,
  altHex: string,
  grainHex: string,
  repeatX = 3,
  repeatY = 3
): PBRTexPair {
  const size = 256;
  const cMap = document.createElement("canvas");
  cMap.width = cMap.height = size;
  const ctx = cMap.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = cBump.height = size;
  const bctx = cBump.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#d4d4d4";
  bctx.fillRect(0, 0, size, size);

  const planks = 4;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    ctx.fillStyle = i % 2 === 0 ? baseHex : altHex;
    ctx.fillRect(0, y, size, ph);

    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 6; g++) {
      const gy = y + 6 + g * ((ph - 12) / 5);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x <= size; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * 0.04 + i * 2.1 + g) * 2.3);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(85, 58, 42, 0.2)";
    ctx.fillRect(0, y, size, 2.2);
    bctx.fillStyle = "#6e6e6e";
    bctx.fillRect(0, y, size, 2.5);

    const jointX = ((i * 89 + 44) % 210) + 22;
    ctx.fillRect(jointX, y, 2, ph);
    bctx.fillRect(jointX, y, 2.2, ph);
  }

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false)
  };
}

/**
 * Cozy nursery wallpaper with BAKED soft Ambient Occlusion (AO) shading gradients:
 * warm darker gradient along the bottom (where wall meets floor) and subtle corner vignette
 * so every room feels deeply dimensional and cozy like Animal Crossing / Toca Life 3D!
 */
export function makeWallpaperTexture(
  theme: "dots" | "wainscot" | "stars" | "waves",
  repeatX = 2,
  repeatY = 1
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  if (theme === "dots") {
    ctx.fillStyle = "#e6efe4";
    ctx.fillRect(0, 0, size, size);
    const colors = ["#f7a8c4", "#fde047", "#93c5fd", "#c4b5fd", "#fdba74"];
    let idx = 0;
    for (let y = 24; y < size; y += 52) {
      for (let x = 24; x < size; x += 52) {
        ctx.fillStyle = colors[idx++ % colors.length];
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.arc(x + ((y / 52) % 2) * 18, y, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else if (theme === "wainscot") {
    ctx.fillStyle = "#f2e4d3";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#e6cfa8";
    ctx.globalAlpha = 0.32;
    for (let x = 0; x < size; x += 32) {
      ctx.fillRect(x, 0, 14, size * 0.62);
    }
    ctx.globalAlpha = 1;
    // Soft beadboard lower paneling
    ctx.fillStyle = "#e4d2bc";
    ctx.fillRect(0, size * 0.62, size, size * 0.38);
    ctx.fillStyle = "rgba(130, 95, 70, 0.14)";
    ctx.fillRect(0, size * 0.62, size, 4);
    for (let x = 0; x < size; x += 24) {
      ctx.fillRect(x, size * 0.64, 2, size * 0.36);
    }
  } else if (theme === "stars") {
    ctx.fillStyle = "#e4dbf0";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#f7cf6a";
    ctx.globalAlpha = 0.42;
    const pts: [number, number, number][] = [
      [38, 42, 9], [122, 34, 6], [204, 58, 10],
      [74, 118, 7], [166, 132, 9], [230, 166, 6],
      [44, 198, 8], [134, 214, 10], [210, 224, 7]
    ];
    for (const [cx, cy, r] of pts) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.44;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = "#d9ebf0";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#8bc3d6";
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 4;
    for (let y = 26; y < size; y += 44) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 4) * 7;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // BAKED SOFT AMBIENT OCCLUSION (warm bottom wall-to-floor shadow + gentle corner vignette)
  const aoVert = ctx.createLinearGradient(0, 0, 0, size);
  aoVert.addColorStop(0.0, "rgba(255, 252, 245, 0.12)");
  aoVert.addColorStop(0.55, "rgba(120, 82, 98, 0.0)");
  aoVert.addColorStop(0.84, "rgba(105, 72, 92, 0.11)");
  aoVert.addColorStop(1.0, "rgba(85, 52, 74, 0.25)");
  ctx.fillStyle = aoVert;
  ctx.fillRect(0, 0, size, size);

  const aoHoriz = ctx.createLinearGradient(0, 0, size, 0);
  aoHoriz.addColorStop(0.0, "rgba(95, 65, 86, 0.10)");
  aoHoriz.addColorStop(0.14, "rgba(95, 65, 86, 0.0)");
  aoHoriz.addColorStop(0.86, "rgba(95, 65, 86, 0.0)");
  aoHoriz.addColorStop(1.0, "rgba(95, 65, 86, 0.10)");
  ctx.fillStyle = aoHoriz;
  ctx.fillRect(0, 0, size, size);

  return configureTex(new THREE.CanvasTexture(c), repeatX, repeatY, true);
}

/** Soft plush woven fabric texture for rugs, pillows, and plush upholstery. */
export function makeFabricTexture(baseHex: string, dotHex: string, repeat = 3): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "rgba(255,255,255,0.14)";
  for (let y = 0; y < size; y += 8) ctx.fillRect(0, y, size, 2);
  ctx.fillStyle = "rgba(80,50,70,0.05)";
  for (let x = 0; x < size; x += 8) ctx.fillRect(x, 0, 2, size);

  ctx.fillStyle = dotHex;
  ctx.globalAlpha = 0.25;
  for (let y = 16; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  return configureTex(new THREE.CanvasTexture(c), repeat, repeat, true);
}

/** Soft stitched diamond-quilted duvet texture for the bedroom bed! */
export function makeQuiltTexture(baseHex: string, stitchHex = "#f5d0dc"): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = -step; y < size + step; y += step) {
    for (let x = -step; x < size + step; x += step) {
      const g = ctx.createRadialGradient(x + step * 0.5, y + step * 0.5, 4, x + step * 0.5, y + step * 0.5, step * 0.55);
      g.addColorStop(0, "rgba(255,255,255,0.24)");
      g.addColorStop(1, "rgba(120,60,90,0.09)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y);
      ctx.lineTo(x + step, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step);
      ctx.lineTo(x, y + step * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.strokeStyle = stitchHex;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size, size);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  return configureTex(new THREE.CanvasTexture(c), 2, 2, true);
}

/** Woven vintage speaker grille mesh texture for the sculpted retro radio! */
export function makeSpeakerGrilleTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#3a3142";
  ctx.fillRect(0, 0, size, size);

  for (let y = 6; y < size; y += 10) {
    for (let x = 6; x < size; x += 10) {
      ctx.fillStyle = "#1f1926";
      ctx.beginPath();
      ctx.arc(x + ((y / 10) % 2) * 4, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, "rgba(255, 224, 185, 0.16)");
  g.addColorStop(0.7, "rgba(0, 0, 0, 0.0)");
  g.addColorStop(1, "rgba(0, 0, 0, 0.38)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Cute pastel floral fabric texture for the sundress! */
export function makeFloralSundressTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#fda4af";
  ctx.fillRect(0, 0, size, size);

  const flowers: [number, number, string][] = [
    [36, 36, "#fff7ed"], [118, 48, "#fef08a"], [206, 38, "#ffffff"],
    [76, 114, "#ffffff"], [168, 120, "#fef08a"], [232, 134, "#fff7ed"],
    [38, 198, "#fef08a"], [126, 206, "#ffffff"], [210, 202, "#fff7ed"]
  ];
  for (const [fx, fy, petalCol] of flowers) {
    ctx.fillStyle = petalCol;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTex(new THREE.CanvasTexture(c), 2, 1, true);
}

/** Cute glossy circular door plaque texture showing what future room lies behind a door. */
export function makeDoorPlaqueTexture(emoji: string, bg1: string, bg2: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.stroke();

  ctx.font = "110px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 128, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Framed nursery wall painting texture. */
export function makeArtCanvasTexture(kind: "rainbow" | "fish" | "sun" | "heart"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d")!;

  if (kind === "rainbow") {
    ctx.fillStyle = "#fff1f2";
    ctx.fillRect(0, 0, 256, 192);
    const cols = ["#f472b6", "#fb923c", "#facc15", "#4ade80", "#60a5fa"];
    cols.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(128, 154, 96 - i * 14, Math.PI, 0);
      ctx.stroke();
    });
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(48, 154, 24, 0, Math.PI * 2);
    ctx.arc(208, 154, 24, 0, Math.PI * 2);
    ctx.fill();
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
    g.addColorStop(0.0, "#6f9fd0");
    g.addColorStop(0.35, "#9ec4e2");
    g.addColorStop(0.62, "#e6c4d4");
    g.addColorStop(0.82, "#ecd7b8");
    g.addColorStop(1.0, "#b8cde0");
  } else {
    g.addColorStop(0.0, "#141433");
    g.addColorStop(0.38, "#2a2460");
    g.addColorStop(0.68, "#4a3478");
    g.addColorStop(0.88, "#6a4a88");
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
  g.addColorStop(0, "rgba(60, 30, 70, 0.45)");
  g.addColorStop(0.6, "rgba(60, 30, 70, 0.18)");
  g.addColorStop(1, "rgba(45, 22, 72, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
