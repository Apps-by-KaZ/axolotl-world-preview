export type Lang = "cz" | "en";

export const STRINGS = {
  cz: {
    brandShort: "Axo Paxo",
    appTitle: "Axo Paxo: My Sweet Axolotl",
    subtitle: "3D domeček od dítěte pro děti",
    stages: ["Vajíčko", "Miminko", "Školkáček", "Školák", "Hvězda"],
    stageHints: [
      "Ťukni na vajíčko!",
      "Pečuj o miminko!",
      "Zkus bublinkovou školku!",
      "Zazpívej si se školákem!",
      "Hvězdný axolotl!"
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
      soap: "Mýdlo",
      shower: "Sprcha",
      worm: "Žížala",
      melon: "Meloun",
      banana: "Banán",
      night: "Noc",
      morning: "Ráno",
      music: "Hudba",
      hug: "Objetí",
      plushie: "Plyšák"
    },
    doors: {
      door_pool: "Bazén & Akvárium · Brzy! 🐠",
      door_garden: "Zahrada & Jezírko · Brzy! 🌿",
      door_balcony: "Hvězdný balkón · Brzy! 🌟",
      door_playground: "Hřiště & Park · Brzy! 🌈"
    },
    tour: {
      skip: "Hrát",
      steps: [
        { badge: "✨ Axo Paxo", text: "Vítej ve 3D domečku!" },
        { badge: "🛁 Koupelna", text: "Bublinky a teplá sprcha" },
        { badge: "🍽️ Jídelna", text: "Žížala, meloun i banán" },
        { badge: "🌙 Ložnice", text: "Spinkání v noci a ráno" },
        { badge: "💖 Herna & Dveře", text: "Hudba, plyšák a tajné dveře!" }
      ]
    },
    camera: {
      room: "Pokoj",
      panorama: "360°",
      recenter: "Zpět"
    },
    hud: {
      pearls: "Perličky",
      prestige: "Prestiž",
      photo: "Foťák",
      parents: "Rodiče",
      hint: "Nápověda",
      replayTour: "Prohlídka",
      eggTapPrompt: "Ťukni! ({left}×)",
      hatchedBanner: "Jééé! Axolotl se vylíhl!",
      evolvedBanner: "Hurá! Vyrostl z něj {stage}!"
    },
    wardrobe: {
      title: "Šatna a barvičky",
      colorsTitle: "Barva axolotla (všechny zdarma!)",
      accessoriesTitle: "Oblečky a doplňky",
      free: "Zdarma",
      equipped: "Nasazeno",
      equip: "Nasadit",
      remove: "Sundat",
      unlockPearls: "Odemknout ({cost} 🫧)",
      notEnoughPearls: "Získej víc perliček péčí nebo ve školce!",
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
        sunglasses: "Brýle",
        goggles: "Potápěčské",
        hat: "Klobouček",
        backpack: "Batůžek",
        starcape: "Hvězdný plášť"
      }
    },
    school: {
      title: "Školka a škola",
      subtitle: "Minihry, zpívání a perličky!",
      bubbleTitle: "Bublinky",
      bubbleDesc: "Praskej 3D bublinky kolem axolotla!",
      singTitle: "Zpívánky",
      singDesc: "Zahraj noty a zazpívej si s axolotlem!",
      artTitle: "Výtvarka",
      artDesc: "Malování obrázků na zeď pokojíčku.",
      swimTitle: "Plavání",
      swimDesc: "Veselý plavecký závod v bazénu.",
      play: "Hrát",
      comingSoon: "Brzy",
      bubbleHud: "Bublinky: {score}",
      bubbleFinish: "Super! +{pearls} perliček!",
      singHud: "Ťukej na noty!",
      closeGame: "Hotovo"
    },
    photo: {
      title: "3D Fotoateliér",
      subtitle: "Pohlednice z Axo Paxo",
      saveShare: "Uložit (Rodiče)",
      retake: "Znovu",
      close: "Zavřít",
      savedToast: "Pohlednice uložena!"
    },
    parentGate: {
      title: "Rodičovská brána",
      subtitle: "Bezpečné pro děti · Vyřešte jednoduchý příklad:",
      placeholder: "Výsledek",
      confirm: "Ověřit",
      cancel: "Zrušit",
      wrong: "Zkus to prosím ještě jednou.",
      settingsTitle: "Nastavení pro rodiče",
      safetyNote: "Axo Paxo respektuje soukromí dětí (COPPA / Google Play Families / Apple Kids): žádné sledování, žádné reklamy, žádné loot boxy.",
      voiceNote: "Dabing: Hra je připravena na hlasové nahrávky v public/audio/voice/cz/ a en/.",
      resetEgg: "Vrátit na vajíčko (testování)",
      replayIntro: "Pustit úvodní 3D prohlídku",
      resetConfirm: "Axolotl je zpátky ve vajíčku!",
      familyPackTitle: "Rodinný balíček (náhled)",
      familyPackDesc: "V plné verzi nabídne jednorázové odemknutí prémiových oblečků a nových pokojíčků bez předplatného, bez loot boxů a bez reklam. V této alfa verzi nic neúčtujeme — vyzkoušejte Hvězdný plášť zdarma!",
      tryPreviewItem: "Vyzkoušet Hvězdný plášť (alfa zdarma)"
    },
    speech: {
      soap: "Bublinky! Šimrá to!",
      shower: "Jé, čistá vodička!",
      worm: "Mňam, žížalka!",
      melon: "Sladký melounek!",
      banana: "Banánek! Mňam!",
      night: "Dobrou noc... Zzz",
      morning: "Dobré ráno!",
      music: "La la la! Tančíme!",
      hug: "Jůů, objetí!",
      plushie: "Můj plyšáček!",
      car: "Brm brm! Autíčko!"
    }
  },
  en: {
    brandShort: "Axo Paxo",
    appTitle: "Axo Paxo: My Sweet Axolotl",
    subtitle: "3D dollhouse made by a kid for kids",
    stages: ["Egg", "Baby", "Kindergartener", "Schoolkid", "Star"],
    stageHints: [
      "Tap the egg!",
      "Care for your baby!",
      "Try Bubble Class!",
      "Sing together!",
      "Superstar axolotl!"
    ],
    rooms: {
      bathroom: "Bath",
      dining: "Dining",
      bedroom: "Bed",
      playroom: "Play"
    },
    nav: {
      wardrobe: "Dress",
      school: "School"
    },
    actions: {
      soap: "Soap",
      shower: "Shower",
      worm: "Worm",
      melon: "Melon",
      banana: "Banana",
      night: "Night",
      morning: "Morning",
      music: "Music",
      hug: "Hug",
      plushie: "Plushie"
    },
    doors: {
      door_pool: "Pool & Aquarium · Soon! 🐠",
      door_garden: "Garden & Pond · Soon! 🌿",
      door_balcony: "Star Balcony · Soon! 🌟",
      door_playground: "Playground & Park · Soon! 🌈"
    },
    tour: {
      skip: "Play",
      steps: [
        { badge: "✨ Axo Paxo", text: "Welcome to your 3D home!" },
        { badge: "🛁 Bathroom", text: "Bubbles & warm shower" },
        { badge: "🍽️ Dining", text: "Worm, melon & banana" },
        { badge: "🌙 Bedroom", text: "Cozy night & sunny morning" },
        { badge: "💖 Play & Doors", text: "Music, plushie & secret doors!" }
      ]
    },
    camera: {
      room: "Room",
      panorama: "360°",
      recenter: "Reset"
    },
    hud: {
      pearls: "Pearls",
      prestige: "Prestige",
      photo: "Photo",
      parents: "Parents",
      hint: "Hint",
      replayTour: "Tour",
      eggTapPrompt: "Tap! ({left}×)",
      hatchedBanner: "Yay! Your axolotl hatched!",
      evolvedBanner: "Hooray! Evolved into {stage}!"
    },
    wardrobe: {
      title: "Wardrobe & Colors",
      colorsTitle: "Axolotl colors (all free!)",
      accessoriesTitle: "Outfits & Accessories",
      free: "Free",
      equipped: "Wearing",
      equip: "Wear",
      remove: "Take off",
      unlockPearls: "Unlock ({cost} 🫧)",
      notEnoughPearls: "Earn more pearls by caring or playing!",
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
        bow: "Bow",
        crown: "Crown",
        sunglasses: "Shades",
        goggles: "Goggles",
        hat: "Hat",
        backpack: "Backpack",
        starcape: "Star Cape"
      }
    },
    school: {
      title: "Kindergarten & School",
      subtitle: "Minigames, singing & pearls!",
      bubbleTitle: "Bubbles",
      bubbleDesc: "Pop 3D bubbles around your axolotl!",
      singTitle: "Singing",
      singDesc: "Tap musical notes to sing together!",
      artTitle: "Art Class",
      artDesc: "Paint pictures for your room wall.",
      swimTitle: "Swim Race",
      swimDesc: "Splash and swim through glowing rings.",
      play: "Play",
      comingSoon: "Soon",
      bubbleHud: "Bubbles: {score}",
      bubbleFinish: "Awesome! +{pearls} pearls!",
      singHud: "Tap the notes!",
      closeGame: "Done"
    },
    photo: {
      title: "3D Photo Studio",
      subtitle: "Your Axo Paxo postcard",
      saveShare: "Save (Parents)",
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
      safetyNote: "Axo Paxo protects children's privacy (COPPA / Google Play Families / Apple Kids): no tracking, no ads, no loot boxes.",
      voiceNote: "Voice Acting: Ready for custom recordings in public/audio/voice/cz/ and en/.",
      resetEgg: "Reset to Egg (for testing)",
      replayIntro: "Replay 3D Intro Tour",
      resetConfirm: "Axolotl is back in its egg!",
      familyPackTitle: "Family Pack (Preview)",
      familyPackDesc: "In the full release, this offers a kid-safe one-time unlock of extra outfits and rooms—no subscriptions, no loot boxes, no ads. Try the Star Cape free in this alpha!",
      tryPreviewItem: "Try Star Cape (Free Alpha Preview)"
    },
    speech: {
      soap: "Bubbles! That tickles!",
      shower: "Yay, sparkly water!",
      worm: "Yum, a wiggly worm!",
      melon: "Sweet watermelon!",
      banana: "Banana! Yummy!",
      night: "Good night... Zzz",
      morning: "Good morning!",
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
