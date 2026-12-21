export type Icon3DKey =
  | "bathroom"
  | "dining"
  | "bedroom"
  | "playroom"
  | "wardrobe"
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
  | "swim";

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
    innerSvg: '<ellipse cx="32" cy="39" rx="18" ry="8" fill="#ffffff" /><path d="M16 39 C16 49 23 52 32 52 C41 52 48 49 48 39 Z" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/><ellipse cx="32" cy="38" rx="14" ry="4.5" fill="#38bdf8" /><circle cx="24" cy="27" r="5.5" fill="#ffffff" opacity="0.92"/><circle cx="34" cy="22" r="4.5" fill="#e0f2fe" opacity="0.92"/><circle cx="42" cy="28" r="3.5" fill="#ffffff" opacity="0.9"/><circle cx="22.5" cy="25.5" r="1.6" fill="#7dd3fc"/>'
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
    innerSvg: '<path d="M32 50 C19 41 14 33 14 25 C14 19 19 15 24.5 15 C28 15 30.8 17 32 19.5 C33.2 17 36 15 39.5 15 C45 15 50 19 50 25 C50 33 45 41 32 50 Z" fill="#ffffff"/><path d="M32 46 C22 39 18 32.5 18 26 C18 22 21 19 24.5 19 C28 19 30.5 21 32 23.5 C33.5 21 36 19 39.5 19 C43 19 46 22 46 26 C46 32.5 42 39 32 46 Z" fill="#ff4d8d"/><ellipse cx="24" cy="24" rx="3.5" ry="2" transform="rotate(-30 24 24)" fill="#ffffff" opacity="0.65"/>'
  },
  wardrobe: {
    g1: "#a78bfa",
    g2: "#7c3aed",
    rim: "#ede9fe",
    innerSvg: '<path d="M24 18 L40 18 L43 27 L50 47 C40 50 24 50 14 47 L21 27 Z" fill="#f472b6" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 18 C27 23 37 23 40 18" fill="none" stroke="#ffffff" stroke-width="2.5"/><circle cx="32" cy="30" r="3.5" fill="#fde047"/>'
  },
  school: {
    g1: "#fb923c",
    g2: "#e11d48",
    rim: "#ffedd5",
    innerSvg: '<rect x="17" y="21" width="30" height="29" rx="10" fill="#ffffff"/><rect x="20" y="24" width="24" height="23" rx="7" fill="#fb7185"/><rect x="22" y="34" width="20" height="10" rx="4" fill="#fde047"/><path d="M25 21 C25 14 39 14 39 21" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>'
  },
  soap: {
    g1: "#f9a8d4",
    g2: "#ec4899",
    rim: "#fce7f3",
    innerSvg: '<rect x="16" y="28" width="32" height="19" rx="9.5" fill="#ffffff"/><rect x="19" y="31" width="26" height="13" rx="6.5" fill="#f472b6"/><circle cx="23" cy="21" r="6" fill="#e0f2fe" stroke="#ffffff" stroke-width="2"/><circle cx="36" cy="18" r="4.5" fill="#ffffff" opacity="0.95"/><circle cx="44" cy="24" r="3.5" fill="#bae6fd"/>'
  },
  shower: {
    g1: "#38bdf8",
    g2: "#2563eb",
    rim: "#e0f2fe",
    innerSvg: '<path d="M18 22 C18 16 32 14 36 22" fill="none" stroke="#fde047" stroke-width="4.5" stroke-linecap="round"/><path d="M28 24 L44 24 L40 31 L32 31 Z" fill="#fef08a"/><circle cx="27" cy="39" r="3" fill="#ffffff"/><circle cx="36" cy="43" r="3.2" fill="#e0f2fe"/><circle cx="45" cy="39" r="3" fill="#ffffff"/><circle cx="31" cy="49" r="2.6" fill="#bae6fd"/><circle cx="41" cy="49" r="2.6" fill="#ffffff"/>'
  },
  worm: {
    g1: "#fda4af",
    g2: "#e11d48",
    rim: "#ffe4e6",
    innerSvg: '<path d="M16 42 C20 26 30 46 35 30 C39 18 48 26 48 22" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/><path d="M16 42 C20 26 30 46 35 30 C39 18 48 26 48 22" fill="none" stroke="#fb7185" stroke-width="7" stroke-linecap="round"/><circle cx="47" cy="21" r="2" fill="#1e1b4b"/>'
  },
  melon: {
    g1: "#4ade80",
    g2: "#16a34a",
    rim: "#dcfce7",
    innerSvg: '<path d="M14 28 A18 18 0 0 0 50 28 Z" fill="#ffffff"/><path d="M16 28 A16 16 0 0 0 48 28 Z" fill="#22c55e"/><path d="M19 28 A13 13 0 0 0 45 28 Z" fill="#f43f5e"/><circle cx="27" cy="33" r="1.8" fill="#1e293b"/><circle cx="32" cy="36" r="1.8" fill="#1e293b"/><circle cx="37" cy="33" r="1.8" fill="#1e293b"/>'
  },
  banana: {
    g1: "#fef08a",
    g2: "#eab308",
    rim: "#fefce8",
    innerSvg: '<path d="M18 42 C28 46 46 36 46 18 C43 26 32 34 18 35 Z" fill="#ffffff" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/><path d="M18 42 C28 46 46 36 46 18 C43 26 32 34 18 35 Z" fill="#facc15"/><circle cx="46" cy="18" r="2.6" fill="#92400e"/>'
  },
  night: {
    g1: "#818cf8",
    g2: "#312e81",
    rim: "#e0e7ff",
    innerSvg: '<path d="M36 15 A16 16 0 1 0 49 38 A12 12 0 1 1 36 15 Z" fill="#fde047"/><circle cx="45" cy="21" r="3" fill="#ffffff"/><circle cx="22" cy="22" r="2" fill="#e0e7ff"/>'
  },
  morning: {
    g1: "#fde047",
    g2: "#f97316",
    rim: "#fef9c3",
    innerSvg: '<circle cx="32" cy="32" r="12" fill="#ffffff"/><circle cx="32" cy="32" r="9.5" fill="#facc15"/><g stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"><line x1="32" y1="12" x2="32" y2="16"/><line x1="32" y1="48" x2="32" y2="52"/><line x1="12" y1="32" x2="16" y2="32"/><line x1="48" y1="32" x2="52" y2="32"/><line x1="18" y1="18" x2="21" y2="21"/><line x1="43" y1="43" x2="46" y2="46"/><line x1="46" y1="18" x2="43" y2="21"/><line x1="21" y1="43" x2="18" y2="46"/></g>'
  },
  music: {
    g1: "#c084fc",
    g2: "#db2777",
    rim: "#fae8ff",
    innerSvg: '<path d="M26 42 L26 20 L46 16 L46 38" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="43" r="6" fill="#fde047" stroke="#ffffff" stroke-width="2"/><circle cx="42" cy="39" r="6" fill="#38bdf8" stroke="#ffffff" stroke-width="2"/>'
  },
  hug: {
    g1: "#f472b6",
    g2: "#e11d48",
    rim: "#fce7f3",
    innerSvg: '<path d="M32 50 C19 41 14 33 14 25 C14 19 19 15 24.5 15 C28 15 30.8 17 32 19.5 C33.2 17 36 15 39.5 15 C45 15 50 19 50 25 C50 33 45 41 32 50 Z" fill="#ffffff"/><circle cx="25" cy="24" r="3" fill="#f472b6"/><circle cx="39" cy="24" r="3" fill="#f472b6"/><path d="M27 33 Q32 38 37 33" fill="none" stroke="#e11d48" stroke-width="3" stroke-linecap="round"/>'
  },
  plushie: {
    g1: "#fdba74",
    g2: "#b45309",
    rim: "#ffedd5",
    innerSvg: '<circle cx="21" cy="22" r="6.5" fill="#d97706" stroke="#ffffff" stroke-width="2"/><circle cx="43" cy="22" r="6.5" fill="#d97706" stroke="#ffffff" stroke-width="2"/><circle cx="32" cy="34" r="14.5" fill="#f59e0b" stroke="#ffffff" stroke-width="2.5"/><ellipse cx="32" cy="38" rx="6.5" ry="5" fill="#fef3c7"/><circle cx="27" cy="31" r="2.2" fill="#1e1b4b"/><circle cx="37" cy="31" r="2.2" fill="#1e1b4b"/><circle cx="32" cy="36.5" r="2.3" fill="#451a03"/>'
  },
  bubbles: {
    g1: "#67e8f9",
    g2: "#2563eb",
    rim: "#e0f2fe",
    innerSvg: '<circle cx="26" cy="36" r="11" fill="#ffffff" opacity="0.9"/><circle cx="26" cy="36" r="8" fill="#38bdf8" opacity="0.55"/><circle cx="42" cy="24" r="8.5" fill="#ffffff" opacity="0.95"/><circle cx="42" cy="24" r="6" fill="#f472b6" opacity="0.5"/><circle cx="42" cy="44" r="5" fill="#fde047"/>'
  },
  singing: {
    g1: "#f472b6",
    g2: "#7c3aed",
    rim: "#fce7f3",
    innerSvg: '<rect x="25" y="15" width="14" height="22" rx="7" fill="#ffffff"/><path d="M19 31 A13 13 0 0 0 45 31" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round"/><line x1="32" y1="44" x2="32" y2="51" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><line x1="25" y1="51" x2="39" y2="51" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>'
  },
  art: {
    g1: "#fbbf24",
    g2: "#ec4899",
    rim: "#fef3c7",
    innerSvg: '<circle cx="32" cy="33" r="15" fill="#ffffff"/><circle cx="25" cy="27" r="3.5" fill="#f43f5e"/><circle cx="36" cy="25" r="3.5" fill="#38bdf8"/><circle cx="40" cy="34" r="3.5" fill="#22c55e"/><circle cx="26" cy="39" r="3.5" fill="#a855f7"/>'
  },
  swim: {
    g1: "#34d399",
    g2: "#0284c7",
    rim: "#d1fae5",
    innerSvg: '<path d="M14 38 Q23 30 32 38 T50 38" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/><path d="M14 46 Q23 38 32 46 T50 46" fill="none" stroke="#bae6fd" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="24" r="8" fill="#fde047" stroke="#ffffff" stroke-width="2.5"/>'
  }
};

export function renderIcon3D(key: Icon3DKey, size = 54): string {
  const th = THEMES[key];
  const gid = `g_${key}_${size}`;
  return `<svg class="icon-3d-svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${th.g1}" /><stop offset="100%" stop-color="${th.g2}" /></linearGradient></defs><rect x="3" y="4" width="58" height="56" rx="19" fill="rgba(45, 16, 80, 0.24)" /><rect x="3" y="2" width="58" height="56" rx="19" fill="url(#${gid})" stroke="${th.rim}" stroke-width="3" /><path d="M14 8 C24 5 40 5 50 8 C46 15 18 15 14 8 Z" fill="rgba(255,255,255,0.45)" />${th.innerSvg}</svg>`;
}

export function renderPointingHandSvg(): string {
  return '<svg class="hint-hand-svg" width="76" height="76" viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="handGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fff3d6" /><stop offset="60%" stop-color="#ffd199" /><stop offset="100%" stop-color="#f4a261" /></linearGradient></defs><g filter="drop-shadow(0 6px 10px rgba(40, 15, 70, 0.35))"><rect x="31" y="6" width="15" height="36" rx="7.5" fill="url(#handGrad)" stroke="#ffffff" stroke-width="3"/><rect x="20" y="30" width="38" height="34" rx="16" fill="url(#handGrad)" stroke="#ffffff" stroke-width="3"/><rect x="44" y="24" width="12" height="19" rx="6" fill="url(#handGrad)" stroke="#ffffff" stroke-width="2.5"/><rect x="53" y="28" width="11" height="17" rx="5.5" fill="url(#handGrad)" stroke="#ffffff" stroke-width="2.5"/><rect x="25" y="58" width="28" height="12" rx="6" fill="#ec4899" stroke="#ffffff" stroke-width="2.5"/><ellipse cx="37" cy="14" rx="3" ry="5" fill="rgba(255,255,255,0.65)"/></g></svg>';
}
