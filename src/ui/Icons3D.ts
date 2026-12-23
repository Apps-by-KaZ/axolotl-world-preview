export type Icon3DKey =
  | "bathroom"
  | "dining"
  | "bedroom"
  | "playroom"
  | "wardrobe"
  | "pool"
  | "kumbal"
  | "garden"
  | "school"
  | "soap"
  | "shower"
  | "worm"
  | "melon"
  | "banana"
  | "night"
  | "morning"
  | "music"
  | "hug"
  | "plushie"
  | "bubbles"
  | "singing"
  | "art"
  | "swim"
  | "splash"
  | "sandbox"
  | "slide"
  | "dressup"
  | "twirl";

interface IconTheme {
  g1: string;
  g2: string;
  rim: string;
  innerSvg: string;
}

const THEMES: Record<Icon3DKey, IconTheme> = {
  bathroom: {
    g1: "#67e8f9",
    g2: "#0284c7",
    rim: "#e0f2fe",
    innerSvg: '<ellipse cx="32" cy="39" rx="18" ry="8" fill="#ffffff" /><path d="M16 39 C16 49 23 52 32 52 C41 52 48 49 48 39 Z" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/><ellipse cx="32" cy="38" rx="14" ry="4.5" fill="#38bdf8" /><circle cx="24" cy="27" r="5.5" fill="#ffffff" opacity="0.92"/><circle cx="34" cy="22" r="4.5" fill="#e0f2fe" opacity="0.92"/><circle cx="42" cy="28" r="3.5" fill="#ffffff" opacity="0.9"/>'
  },
  dining: {
    g1: "#fde047",
    g2: "#ea580c",
    rim: "#fef9c3",
    innerSvg: '<circle cx="32" cy="34" r="15" fill="#ffffff" stroke="#fed7aa" stroke-width="2.5"/><circle cx="32" cy="34" r="9.5" fill="#fff7ed" stroke="#fdba74" stroke-width="1.5"/><rect x="11" y="21" width="3.8" height="24" rx="2" fill="#ffffff"/><rect x="49" y="21" width="3.8" height="24" rx="2" fill="#ffffff"/><circle cx="32" cy="34" r="4.5" fill="#fb7185"/>'
  },
  bedroom: {
    g1: "#c084fc",
    g2: "#4f46e5",
    rim: "#f3e8ff",
    innerSvg: '<path d="M36 16 A16 16 0 1 0 49 38 A12.5 12.5 0 1 1 36 16 Z" fill="#fef08a"/><polygon points="44,18 46,23 51,23 47,26 48.5,31 44,28 39.5,31 41,26 37,23 42,23" fill="#ffffff"/><text x="16" y="49" font-size="11" font-weight="900" fill="#e9d5ff" font-family="system-ui">Zzz</text>'
  },
  playroom: {
    g1: "#f472b6",
    g2: "#db2777",
    rim: "#fce7f3",
    innerSvg: '<path d="M32 50 C19 41 14 33 14 25 C14 19 19 15 24.5 15 C28 15 30.8 17 32 19.5 C33.2 17 36 15 39.5 15 C45 15 50 19 50 25 C50 33 45 41 32 50 Z" fill="#ffffff"/><path d="M32 46 C22 39 18 32.5 18 26 C18 22 21 19 24.5 19 C28 19 30.5 21 32 23.5 C33.5 21 36 19 39.5 19 C43 19 46 22 46 26 C46 32.5 42 39 32 46 Z" fill="#ff4d8d"/>'
  },
  wardrobe: {
    g1: "#a78bfa",
    g2: "#7c3aed",
    rim: "#ede9fe",
    innerSvg: '<path d="M24 18 L40 18 L43 27 L50 47 C40 50 24 50 14 47 L21 27 Z" fill="#f472b6" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/><path d="M26 18 C26 13 38 13 38 18" fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><rect x="23" y="29" width="18" height="4" rx="2" fill="#fde047"/>'
  },
  pool: {
    g1: "#38bdf8",
    g2: "#0369a1",
    rim: "#e0f2fe",
    innerSvg: '<path d="M12 40 Q20 34 28 40 T44 40 T54 40 L54 50 L12 50 Z" fill="#bae6fd" opacity="0.9"/><path d="M12 45 Q20 39 28 45 T44 45 T54 45" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="27" r="10" fill="none" stroke="#f472b6" stroke-width="5"/><circle cx="32" cy="27" r="10" fill="none" stroke="#fde047" stroke-width="5" stroke-dasharray="8 8"/>'
  },
  kumbal: {
    g1: "#fbbf24",
    g2: "#b45309",
    rim: "#fef3c7",
    innerSvg: '<path d="M12 40 Q20 34 28 40 T44 40 T54 40 L54 50 L12 50 Z" fill="#bae6fd" opacity="0.9"/><path d="M12 45 Q20 39 28 45 T44 45 T54 45" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="27" r="10" fill="none" stroke="#f472b6" stroke-width="5"/><circle cx="32" cy="27" r="10" fill="none" stroke="#fde047" stroke-width="5" stroke-dasharray="8 8"/>'
  },
  garden: {
    g1: "#86efac",
    g2: "#16a34a",
    rim: "#dcfce7",
    innerSvg: '<circle cx="32" cy="29" r="6" fill="#fde047"/><circle cx="32" cy="19" r="5" fill="#f472b6"/><circle cx="41" cy="26" r="5" fill="#f472b6"/><circle cx="38" cy="36" r="5" fill="#f472b6"/><circle cx="26" cy="36" r="5" fill="#f472b6"/><circle cx="23" cy="26" r="5" fill="#f472b6"/><rect x="30" y="38" width="4" height="12" rx="2" fill="#bbf7d0"/>'
  },
  school: {
    g1: "#4ade80",
    g2: "#15803d",
    rim: "#dcfce7",
    innerSvg: '<polygon points="32,14 37,25 49,26.5 40,35 42.5,47 32,41 21.5,47 24,35 15,26.5 27,25" fill="#fde047" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>'
  },
  soap: {
    g1: "#f9a8d4",
    g2: "#ec4899",
    rim: "#fce7f3",
    innerSvg: '<rect x="16" y="25" width="32" height="20" rx="9" fill="#ffffff" stroke="#fbcfe8" stroke-width="2.5"/><rect x="21" y="29" width="22" height="12" rx="6" fill="#f472b6" opacity="0.35"/><circle cx="22" cy="19" r="4.5" fill="#e0f2fe"/><circle cx="38" cy="17" r="5.5" fill="#ffffff"/>'
  },
  shower: {
    g1: "#38bdf8",
    g2: "#0369a1",
    rim: "#e0f2fe",
    innerSvg: '<path d="M20 28 C20 18 44 18 44 28 Z" fill="#fde047" stroke="#ffffff" stroke-width="2"/><line x1="23" y1="33" x2="20" y2="45" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><line x1="32" y1="33" x2="32" y2="48" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/><line x1="41" y1="33" x2="44" y2="45" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>'
  },
  worm: {
    g1: "#fda4af",
    g2: "#e11d48",
    rim: "#ffe4e6",
    innerSvg: '<path d="M16 42 C18 28 28 28 32 36 C36 44 46 38 47 24" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round"/><path d="M16 42 C18 28 28 28 32 36 C36 44 46 38 47 24" fill="none" stroke="#fb7185" stroke-width="5.5" stroke-linecap="round"/><circle cx="46" cy="23" r="1.5" fill="#1e293b"/>'
  },
  melon: {
    g1: "#4ade80",
    g2: "#16a34a",
    rim: "#dcfce7",
    innerSvg: '<path d="M13 31 A19 19 0 0 0 51 31 Z" fill="#15803d" stroke="#ffffff" stroke-width="2"/><path d="M17 31 A15 15 0 0 0 47 31 Z" fill="#f43f5e"/><circle cx="27" cy="36" r="1.8" fill="#1e293b"/><circle cx="32" cy="39" r="1.8" fill="#1e293b"/><circle cx="37" cy="36" r="1.8" fill="#1e293b"/>'
  },
  banana: {
    g1: "#fef08a",
    g2: "#ca8a04",
    rim: "#fef9c3",
    innerSvg: '<path d="M18 42 C24 46 42 40 46 20 C41 28 30 34 18 35 Z" fill="#fde047" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>'
  },
  night: {
    g1: "#818cf8",
    g2: "#312e81",
    rim: "#e0e7ff",
    innerSvg: '<path d="M36 15 A16 16 0 1 0 49 39 A13 13 0 1 1 36 15 Z" fill="#fde047"/><circle cx="43" cy="21" r="2.5" fill="#ffffff"/>'
  },
  morning: {
    g1: "#fde047",
    g2: "#f97316",
    rim: "#fef9c3",
    innerSvg: '<circle cx="32" cy="32" r="11" fill="#ffffff"/><circle cx="32" cy="32" r="8.5" fill="#fde047"/><g stroke="#ffffff" stroke-width="3" stroke-linecap="round"><line x1="32" y1="12" x2="32" y2="17"/><line x1="32" y1="47" x2="32" y2="52"/><line x1="12" y1="32" x2="17" y2="32"/><line x1="47" y1="32" x2="52" y2="32"/></g>'
  },
  music: {
    g1: "#c084fc",
    g2: "#7c3aed",
    rim: "#f3e8ff",
    innerSvg: '<path d="M26 42 V20 L46 16 V38" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="43" r="5.5" fill="#fde047"/><circle cx="42" cy="39" r="5.5" fill="#f472b6"/>'
  },
  hug: {
    g1: "#fb7185",
    g2: "#be123c",
    rim: "#ffe4e6",
    innerSvg: '<path d="M32 49 C19 40 14 33 14 25 C14 19 19 15 24.5 15 C28 15 30.8 17 32 19.5 C33.2 17 36 15 39.5 15 C45 15 50 19 50 25 C50 33 45 40 32 49 Z" fill="#ffffff"/>'
  },
  plushie: {
    g1: "#fdba74",
    g2: "#c2410c",
    rim: "#ffedd5",
    innerSvg: '<circle cx="21" cy="21" r="6" fill="#fef3c7"/><circle cx="43" cy="21" r="6" fill="#fef3c7"/><circle cx="32" cy="33" r="14" fill="#fde68a" stroke="#ffffff" stroke-width="2"/><circle cx="27" cy="31" r="2.2" fill="#1e293b"/><circle cx="37" cy="31" r="2.2" fill="#1e293b"/><ellipse cx="32" cy="36" rx="4.5" ry="3.2" fill="#ffffff"/>'
  },
  bubbles: {
    g1: "#67e8f9",
    g2: "#0284c7",
    rim: "#cffafe",
    innerSvg: '<circle cx="26" cy="34" r="11" fill="#ffffff" opacity="0.88"/><circle cx="41" cy="24" r="8" fill="#e0f2fe" opacity="0.92"/><circle cx="41" cy="42" r="5.5" fill="#ffffff" opacity="0.88"/>'
  },
  singing: {
    g1: "#f472b6",
    g2: "#9333ea",
    rim: "#fce7f3",
    innerSvg: '<rect x="26" y="15" width="12" height="19" rx="6" fill="#ffffff"/><path d="M20 29 A12 12 0 0 0 44 29" fill="none" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/><line x1="32" y1="41" x2="32" y2="49" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>'
  },
  art: {
    g1: "#fb923c",
    g2: "#db2777",
    rim: "#ffedd5",
    innerSvg: '<circle cx="32" cy="32" r="16" fill="#ffffff"/><circle cx="25" cy="26" r="3.5" fill="#f43f5e"/><circle cx="36" cy="23" r="3.5" fill="#facc15"/><circle cx="41" cy="32" r="3.5" fill="#38bdf8"/><circle cx="24" cy="37" r="3.5" fill="#4ade80"/>'
  },
  swim: {
    g1: "#38bdf8",
    g2: "#0284c7",
    rim: "#e0f2fe",
    innerSvg: '<path d="M12 38 Q20 31 28 38 T44 38 T54 38" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><path d="M12 47 Q20 40 28 47 T44 47 T54 47" fill="none" stroke="#bae6fd" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="23" r="7" fill="#fde047"/>'
  },
  splash: {
    g1: "#67e8f9",
    g2: "#0284c7",
    rim: "#e0f2fe",
    innerSvg: '<path d="M32 14 C32 14 21 28 21 36 A11 11 0 0 0 43 36 C43 28 32 14 32 14 Z" fill="#ffffff"/><circle cx="28" cy="34" r="3" fill="#38bdf8"/>'
  },
  sandbox: {
    g1: "#fcd34d",
    g2: "#d97706",
    rim: "#fef3c7",
    innerSvg: '<path d="M18 44 L23 24 H41 L46 44 Z" fill="#f472b6" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 24 C24 16 40 16 40 24" fill="none" stroke="#ffffff" stroke-width="2.8"/><ellipse cx="32" cy="45" rx="18" ry="4.5" fill="#fde68a"/>'
  },
  slide: {
    g1: "#f472b6",
    g2: "#db2777",
    rim: "#fce7f3",
    innerSvg: '<path d="M16 46 V20 H26 C32 20 34 38 48 42 V46 H16 Z" fill="#fde047" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/><line x1="16" y1="28" x2="24" y2="28" stroke="#ffffff" stroke-width="2.5"/><line x1="16" y1="36" x2="24" y2="36" stroke="#ffffff" stroke-width="2.5"/>'
  },
  dressup: {
    g1: "#c084fc",
    g2: "#7c3aed",
    rim: "#f3e8ff",
    innerSvg: '<path d="M24 18 L40 18 L43 27 L50 47 C40 50 24 50 14 47 L21 27 Z" fill="#fda4af" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/><circle cx="32" cy="27" r="3.5" fill="#fde047"/>'
  },
  twirl: {
    g1: "#f9a8d4",
    g2: "#a855f7",
    rim: "#fce7f3",
    innerSvg: '<path d="M44 26 A13 13 0 1 0 42 40" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><polygon points="45,18 47,29 37,26" fill="#fde047"/>'
  }
};

let uid = 0;

export function renderIcon3D(key: Icon3DKey, size = 38): string {
  const th = THEMES[key];
  const id = "i3d_" + (++uid);
  return `
    <svg class="icon-3d-svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}_bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${th.g1}"/>
          <stop offset="100%" stop-color="${th.g2}"/>
        </linearGradient>
        <linearGradient id="${id}_shine" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="#ffffff" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect x="4" y="6" width="56" height="54" rx="18" fill="rgba(15,23,42,0.22)"/>
      <rect x="4" y="3" width="56" height="54" rx="18" fill="url(#${id}_bg)" stroke="${th.rim}" stroke-width="2.5"/>
      <ellipse cx="32" cy="14" rx="22" ry="8.5" fill="url(#${id}_shine)"/>
      ${th.innerSvg}
    </svg>
  `;
}

export function renderPointingHandSvg(): string {
  return `
    <svg class="hint-hand-svg" width="54" height="54" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="hand_grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff1d6"/>
          <stop offset="100%" stop-color="#f7c894"/>
        </linearGradient>
      </defs>
      <path d="M27 8 C27 5 33 5 33 8 V26 C35 24 39 24 40 27 C42 25 46 26 47 29 C49 28 52 30 52 33 V44 C52 52 45 58 36 58 H29 C22 58 17 53 15 46 L11 35 C10 32 13 29 16 30 L24 34 V8 Z" fill="url(#hand_grad)" stroke="#8c583a" stroke-width="2.5" stroke-linejoin="round"/>
    </svg>
  `;
}
