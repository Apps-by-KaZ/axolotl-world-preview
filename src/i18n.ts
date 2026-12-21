export type Lang = "cz" | "en";

export const STRINGS = {
  cz: {
    appTitle: "Svět Axolotla",
    subtitle: "3D domeček od dítěte pro děti",
    stages: ["Vajíčko", "Miminko", "Školkáček", "Školák", "Hvězda"],
    stageHints: [
      "Ťukni na vajíčko a pomoz axolotlovi na svět!",
      "Starej se o miminko a sleduj, jak roste!",
      "Už je z něj šikovný školkáček! Zkus školku!",
      "Velký školák umí skvěle zpívat i tančit!",
      "Hvězdný axolotl! Tvoje péče je kouzelná!"
    ],
    rooms: {
      bathroom: "Koupelna",
      dining: "Jídelna",
      bedroom: "Ložnice",
      playroom: "Herna"
    },
    nav: {
      wardrobe: "Šatna",
      school: "Školka"
    },
    actions: {
      soap: "Namydlit",
      shower: "Osprchovat",
      worm: "Žížala",
      melon: "Meloun",
      banana: "Banán",
      night: "Noc",
      morning: "Ráno",
      music: "Hudba",
      hug: "Objetí",
      plushie: "Plyšáček"
    },
    camera: {
      room: "Pokoj",
      panorama: "360° Dům"
    },
    hud: {
      pearls: "Perličky",
      prestige: "Prestiž",
      photo: "3D Foťák",
      parents: "Rodiče",
      tapFloorHint: "Ťukni na podlahu pro chůzi · Otáčej prstem o 360°",
      eggTapPrompt: "Ťukni na vajíčko! ({left}×)",
      hatchedBanner: "Jééé! Axolotl se vylíhl!",
      evolvedBanner: "Hurá! Vyrostl z něj {stage}!"
    },
    wardrobe: {
      title: "Šatna a barvičky",
      colorsTitle: "Vyber barvu axolotla (všechny zdarma!)",
      accessoriesTitle: "Oblečky a doplňky",
      free: "Zdarma",
      equipped: "Nasazeno",
      equip: "Nasadit",
      remove: "Sundat",
      unlockPearls: "Odemknout ({cost} 🫧)",
      notEnoughPearls: "Potřebuješ víc perliček! Zkus pečovat nebo školku.",
      familyPackBadge: "Rodinný balíček",
      familyPackBtn: "Pro rodiče",
      colors: {
        pink: "Růžová",
        aqua: "Tyrkysová",
        golden: "Sluníčková",
        lavender: "Levandulová",
        mint: "Mátová",
        peach: "Broskvová",
        pearl: "Perlová",
        rainbow: "Duhová"
      },
      items: {
        bow: "Mašlička",
        crown: "Korunka",
        sunglasses: "Sluneční brýle",
        goggles: "Potápěčské brýle",
        hat: "Klobouček",
        backpack: "Batůžek",
        starcape: "Hvězdný plášť"
      }
    },
    school: {
      title: "Školka a škola",
      subtitle: "Minihry, zpívání a sbírání perliček!",
      bubbleTitle: "Bublinková školka",
      bubbleDesc: "Praskej 3D bublinky kolem axolotla a sbírej perličky!",
      singTitle: "Zpívánky",
      singDesc: "Zahraj axolotlovi noty a poslouchej, jak krásně zpívá!",
      artTitle: "Výtvarka",
      artDesc: "Malování vlastních obrázků na zeď pokojíčku.",
      swimTitle: "Plavecký závod",
      swimDesc: "Veselé plavání v akváriu přes kruhy.",
      play: "Hrát",
      comingSoon: "Brzy",
      bubbleHud: "Praskni 3D bublinky! Skóre: {score}",
      bubbleFinish: "Super! Získáváš +{pearls} perliček!",
      singHud: "Ťukej na noty a zazpívej si s axolotlem!",
      closeGame: "Hotovo"
    },
    photo: {
      title: "3D Fotoateliér",
      subtitle: "Tvoje pohlednice ze 3D světa",
      saveShare: "Uložit / Sdílet (Rodiče)",
      retake: "Vyfotit znovu",
      close: "Zavřít",
      savedToast: "Pohlednice uložena!"
    },
    parentGate: {
      title: "Rodičovská brána",
      subtitle: "Bezpečné pro děti · Vyřešte prosím jednoduchý příklad:",
      placeholder: "Výsledek",
      confirm: "Ověřit",
      cancel: "Zrušit",
      wrong: "Zkus to prosím ještě jednou.",
      settingsTitle: "Nastavení pro rodiče",
      safetyNote: "Hra respektuje soukromí dětí (COPPA / Google Play Families / Apple Kids): žádné sledování, žádné cílené reklamy, žádné loot boxy.",
      voiceNote: "Dabing: Hra je připravena na vlastní nahrávky v public/audio/voice/cz/ a en/.",
      resetEgg: "Vrátit na vajíčko (testování)",
      resetConfirm: "Axolotl je zpátky ve vajíčku!",
      familyPackTitle: "Rodinný balíček (náhled)",
      familyPackDesc: "V plné verzi nabídne jednorázové odemknutí prémiových oblečků a nových pokojíčků bez předplatného, bez loot boxů a bez reklam. V této alfa verzi nic neúčtujeme — můžeš si Hvězdný plášť rovnou zdarma vyzkoušet!",
      tryPreviewItem: "Vyzkoušet Hvězdný plášť (alfa zdarma)"
    },
    speech: {
      soap: "Bublinky! Šimrá to!",
      shower: "Jé, čistá vodička!",
      worm: "Mňam, žížalka!",
      melon: "Sladký melounek!",
      banana: "Banánek! Mňam!",
      night: "Dobrou noc... Zzz",
      morning: "Dobré ráno! Pojď si hrát!",
      music: "La la la! Tančíme!",
      hug: "Jůů, objetí! Mám tě rád!",
      plushie: "Můj oblíbený plyšáček!",
      car: "Brm brm! Autíčko jede!"
    }
  },
  en: {
    appTitle: "Axolotl World",
    subtitle: "3D dollhouse made by a kid for kids",
    stages: ["Egg", "Baby", "Kindergartener", "Schoolkid", "Star"],
    stageHints: [
      "Tap the glowing egg to help your axolotl hatch!",
      "Care for your baby axolotl and watch it grow!",
      "Now a playful kindergartener! Try Kindergarten!",
      "A clever schoolkid who loves to sing and dance!",
      "Superstar axolotl! Your care is pure magic!"
    ],
    rooms: {
      bathroom: "Bathroom",
      dining: "Dining",
      bedroom: "Bedroom",
      playroom: "Playroom"
    },
    nav: {
      wardrobe: "Wardrobe",
      school: "School"
    },
    actions: {
      soap: "Soap",
      shower: "Shower",
      worm: "Worm",
      melon: "Watermelon",
      banana: "Banana",
      night: "Night",
      morning: "Morning",
      music: "Music",
      hug: "Hug",
      plushie: "Plushie"
    },
    camera: {
      room: "Room",
      panorama: "360° House"
    },
    hud: {
      pearls: "Pearls",
      prestige: "Prestige",
      photo: "3D Photo",
      parents: "Parents",
      tapFloorHint: "Tap the floor to walk · Drag to look around 360°",
      eggTapPrompt: "Tap the egg! ({left}×)",
      hatchedBanner: "Yay! Your axolotl hatched!",
      evolvedBanner: "Hooray! Evolved into {stage}!"
    },
    wardrobe: {
      title: "Wardrobe & Colors",
      colorsTitle: "Pick your axolotl color (all free!)",
      accessoriesTitle: "Outfits & Accessories",
      free: "Free",
      equipped: "Wearing",
      equip: "Wear",
      remove: "Take off",
      unlockPearls: "Unlock ({cost} 🫧)",
      notEnoughPearls: "Earn a few more pearls by caring or playing!",
      familyPackBadge: "Family Pack",
      familyPackBtn: "For Parents",
      colors: {
        pink: "Pink",
        aqua: "Aqua",
        golden: "Golden",
        lavender: "Lavender",
        mint: "Mint",
        peach: "Peach",
        pearl: "Pearl",
        rainbow: "Rainbow"
      },
      items: {
        bow: "Ribbon Bow",
        crown: "Crown",
        sunglasses: "Sunglasses",
        goggles: "Swim Goggles",
        hat: "Cozy Hat",
        backpack: "Backpack",
        starcape: "Star Cape"
      }
    },
    school: {
      title: "Kindergarten & School",
      subtitle: "Minigames, singing & earning pearls!",
      bubbleTitle: "Bubble Pop Class",
      bubbleDesc: "Pop colorful 3D bubbles around your axolotl for pearls!",
      singTitle: "Singing Class",
      singDesc: "Tap musical notes to make your axolotl sing melodies!",
      artTitle: "Art Class",
      artDesc: "Paint cute pictures to hang on your room wall.",
      swimTitle: "Swim Race",
      swimDesc: "Splash and swim through glowing underwater rings.",
      play: "Play",
      comingSoon: "Coming Soon",
      bubbleHud: "Pop 3D bubbles! Score: {score}",
      bubbleFinish: "Awesome! You earned +{pearls} pearls!",
      singHud: "Tap the notes to sing together!",
      closeGame: "Done"
    },
    photo: {
      title: "3D Photo Studio",
      subtitle: "Your 3D postcard snapshot",
      saveShare: "Save / Share (Parents)",
      retake: "Retake",
      close: "Close",
      savedToast: "Postcard saved!"
    },
    parentGate: {
      title: "Parental Gate",
      subtitle: "Kid-safe area · Please solve this quick math problem:",
      placeholder: "Answer",
      confirm: "Verify",
      cancel: "Cancel",
      wrong: "Please try again.",
      settingsTitle: "Parent Settings",
      safetyNote: "Designed for children's privacy (COPPA / Google Play Families / Apple Kids): no tracking, no targeted ads, no loot boxes.",
      voiceNote: "Voice Acting: Ready for custom recordings in public/audio/voice/cz/ and en/.",
      resetEgg: "Reset to Egg (for testing)",
      resetConfirm: "Axolotl is back in its egg!",
      familyPackTitle: "Family Pack (Preview)",
      familyPackDesc: "In the full release, this offers a kid-safe one-time unlock of extra outfits and rooms—no subscriptions, no loot boxes, no ads. In this alpha, no payment is charged and you can try the Star Cape free!",
      tryPreviewItem: "Try Star Cape (Free Alpha Preview)"
    },
    speech: {
      soap: "Bubbles! That tickles!",
      shower: "Yay, sparkly water!",
      worm: "Yum, a wiggly worm!",
      melon: "Sweet watermelon!",
      banana: "Banana! Yummy!",
      night: "Good night... Zzz",
      morning: "Good morning! Let's play!",
      music: "La la la! Dance time!",
      hug: "Aww, big hug!",
      plushie: "My favorite plushie!",
      car: "Vroom vroom! Zoom!"
    }
  }
} as const;

export function t(lang: Lang) {
  return STRINGS[lang];
}
