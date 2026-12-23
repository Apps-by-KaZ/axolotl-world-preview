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
      "Zkus bublinky nebo bazén!",
      "Zazpívej si a převlékni se!",
      "Hvězdný axolotl!"
    ],
    rooms: {
      bathroom: "Koupelna",
      dining: "Jídelna",
      bedroom: "Ložnice",
      playroom: "Herna",
      wardrobe: "Šatník",
      pool: "Bazén",
      kumbal: "Kumbál",
      garden: "Zahrada",
      shop: "Obchod"
    },
    nav: {
      wardrobe: "Šatník",
      school: "Školka"
    },
    actions: {
      soap: "Mýdlo",
      shower: "Sprcha",
      worm: "Žížala",
      melon: "Meloun",
      banana: "Banán",
      spaghetti: "Špagety",
      pastry: "Koláček",
      fridge: "Lednička",
      closeFridge: "Zavřít",
      cook: "Vařit",
      sit: "Sednout",
      snacks: "Dobrůtky",
      outfits: "Oblečky",
      toys: "Hračky",
      counter: "Pultík",
      night: "Noc",
      morning: "Ráno",
      music: "Hudba",
      hug: "Objetí",
      plushie: "Plyšák",
      dressup: "Oblečky",
      twirl: "Zatočit",
      swim: "Plavat",
      splash: "Cákat",
      sandbox: "Pískoviště",
      slide: "Skluzavka"
    },
    doors: {
      door_spa: "Kumbál 📦",
      door_wardrobe: "Šatník · Plánované odemknutí 🔒",
      door_pool: "Plavecký bazén · Plánované odemknutí 🔒",
      door_garden: "Terasa a Zahrada · Plánované odemknutí 🔒"
    },
    tour: {
      skip: "Hrát",
      steps: [
        { badge: "✨ Axo Paxo", text: "Vítej ve 3D domečku!" },
        { badge: "🛁 Koupelna", text: "Bublinky a teplá sprcha" },
        { badge: "🍽️ Jídelna & Zahrada", text: "Papáníčko a terasa s pískovištěm" },
        { badge: "🌙 Ložnice & Šatník", text: "Spinkání a kouzelný šatník" },
        { badge: "🏊 Herna & Bazén", text: "Hudba, plyšák i plavecký bazén!" }
      ]
    },
    camera: {
      overview: "Mapa",
      room: "Zpět",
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
      title: "Šatník a oblečky",
      tabs: {
        color: "Barva",
        casual: "Civilní",
        wedding: "Svatba",
        halloween: "Halloween",
        accessories: "Doplňky"
      },
      colorsTitle: "Barva axolotla (všechny zdarma!)",
      outfitsTitle: "Celé šaty a kostýmy",
      accessoriesTitle: "Ťuťu doplňky (jdou přes každý obleček!)",
      noOutfit: "Bez oblečku",
      free: "Zdarma",
      equipped: "Oblečeno",
      equip: "Obléct",
      remove: "Sundat",
      unlockPearls: "Odemknout ({cost} 🫧)",
      notEnoughPearls: "Získej víc perliček péčí nebo ve školce!",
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
      outfits: {
        none: "Bez oblečku",
        hoodie: "Mikina",
        overalls: "Lacláče",
        sundress: "Letní šatičky",
        wedding_dress: "Svatební šaty",
        tuxedo: "Slavnostní oblek",
        pumpkin: "Dýňový kostým",
        wizard: "Čarodějnický plášť",
        bat: "Netopýří kostým"
      },
      items: {
        bow: "Mašlička",
        crown: "Korunka",
        flower_wreath: "Věneček",
        star_clips: "Hvězdičky",
        sunglasses: "Brýle",
        goggles: "Potápěčské",
        scarf: "Šálka",
        backpack: "Batůžek"
      }
    },
    school: {
      title: "Školka a minihry",
      subtitle: "Hry, zpívání a perličky!",
      bubbleTitle: "Bublinky",
      bubbleDesc: "Praskej 3D bublinky kolem axolotla!",
      singTitle: "Zpívánky",
      singDesc: "Zahraj noty a zazpívej si s axolotlem!",
      artTitle: "Výtvarka",
      artDesc: "Malování obrázků na zeď pokojíčku.",
      swimTitle: "Plavání v bazénu",
      swimDesc: "Skoč do bazénu a zaplavej si!",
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
    speech: {
      soap: "Bublinky! Mňam, to voní! 🫧",
      shower: "Teplá sprška, to je paráda! 🚿",
      worm: "Mňam, žížalka! 🪱",
      melon: "Sladký meloun! 🍉",
      banana: "Banánek pro energii! 🍌",
      spaghetti: "Mňam, špagetky s omáčkou! 🍝",
      pastry: "Mňam, sladký koláček! 🥮",
      fridgeOpen: "Lednička je otevřená! Vyber si špagety nebo koláček 🍝🥮",
      cook: "Vařím, vařím, voní to! 🍳",
      sit: "Sedím u stolečku na čaj! ☕",
      shopSnacks: "Jé, dobrůtka zdarma na ochutnání! 🧁",
      shopOutfits: "Zkouším si oblečky, sluší mi to? 👗",
      shopToys: "Ty hračky jsou krásné! 🧸",
      shopCounter: "Cink! Paní prodavačka dává lízátko zdarma! 🍭",
      shopWelcome: "Vítej v obchodě! 🛍️",
      night: "Dobrou noc, sladké sny... 🌙",
      morning: "Dobré ránko! Jdeme si hrát! ☀️",
      music: "Tancuj se mnou! 🎵",
      hug: "Jéé, děkuji za objetí! 💖",
      plushie: "Můj oblíbený méďa! 🧸",
      car: "Vrrrm! Autíčko jede! 🚗",
      swim: "Jupí, plavu v bazénu! 🏊",
      splash: "Cák, cák! To je legrace! 💦",
      sandbox: "Stavím hrad z písku! 🏖️",
      slide: "Jupííí, jedu na skluzavce! 🛝",
      twirl: "Podívej, jak mi to sluší! ✨"
    },
    parentGate: {
      title: "Rodičovská brána",
      subtitle: "Bezpečné pro děti · Vyřešte jednoduchý příklad:",
      placeholder: "Výsledek",
      confirm: "Ověřit",
      cancel: "Zrušit",
      wrong: "Zkus to prosím ještě jednou.",
      settingsTitle: "Nastavení pro rodiče",
      safetyNote: "Axo Paxo respektuje soukromí dětí (COPPA / Google Play Families / Apple Kids). Žádné sledování, žádné cílené reklamy ani loot boxy.",
      previewDoorsLabel: "Testovací režim: otevřít budoucí dveře (Šatník, Bazén, Zahrada)",
      previewDoorsHint: "Pro plánování teď můžete do nových pokojů volně chodit. Při vydání je můžeme zamknout.",
      resetBtn: "Nové vajíčko (Reset)",
      closeBtn: "Zavřít"
    }
  },
  en: {
    brandShort: "Axo Paxo",
    appTitle: "Axo Paxo: My Sweet Axolotl",
    subtitle: "3D dollhouse by a kid, for kids",
    stages: ["Egg", "Baby", "Toddler", "School Kid", "Star"],
    stageHints: [
      "Tap the egg!",
      "Care for baby!",
      "Try bubbles or the pool!",
      "Sing & try new outfits!",
      "Star Axolotl!"
    ],
    rooms: {
      bathroom: "Bath",
      dining: "Dining",
      bedroom: "Bed",
      playroom: "Play",
      wardrobe: "Closet",
      pool: "Pool",
      kumbal: "Cubby",
      garden: "Garden",
      shop: "Shop"
    },
    nav: {
      wardrobe: "Closet",
      school: "School"
    },
    actions: {
      soap: "Soap",
      shower: "Shower",
      worm: "Worm",
      melon: "Melon",
      banana: "Banana",
      spaghetti: "Spaghetti",
      pastry: "Pastry",
      fridge: "Fridge",
      closeFridge: "Close",
      cook: "Cook",
      sit: "Sit",
      snacks: "Treats",
      outfits: "Outfits",
      toys: "Toys",
      counter: "Counter",
      night: "Night",
      morning: "Morning",
      music: "Music",
      hug: "Hug",
      plushie: "Plushie",
      dressup: "Outfits",
      twirl: "Twirl",
      swim: "Swim",
      splash: "Splash",
      sandbox: "Sandbox",
      slide: "Slide"
    },
    doors: {
      door_spa: "Cozy Cubby 📦",
      door_wardrobe: "Walk-in Closet · Planned Unlock 🔒",
      door_pool: "Swimming Pool · Planned Unlock 🔒",
      door_garden: "Terrace & Garden · Planned Unlock 🔒"
    },
    tour: {
      skip: "Play",
      steps: [
        { badge: "✨ Axo Paxo", text: "Welcome to the 3D dollhouse!" },
        { badge: "🛁 Bathroom", text: "Bubbles and a warm shower" },
        { badge: "🍽️ Dining & Garden", text: "Yummy food & sunny terrace" },
        { badge: "🌙 Bedroom & Closet", text: "Cozy sleep & magical wardrobe" },
        { badge: "🏊 Playroom & Pool", text: "Music, plushie & swimming pool!" }
      ]
    },
    camera: {
      overview: "Map",
      room: "Back",
      recenter: "Reset"
    },
    hud: {
      pearls: "Pearls",
      prestige: "Prestige",
      photo: "Photo",
      parents: "Parents",
      hint: "Help",
      replayTour: "Tour",
      eggTapPrompt: "Tap! ({left}×)",
      hatchedBanner: "Yay! Your axolotl hatched!",
      evolvedBanner: "Hooray! Evolved to {stage}!"
    },
    wardrobe: {
      title: "Wardrobe & Outfits",
      tabs: {
        color: "Color",
        casual: "Casual",
        wedding: "Wedding",
        halloween: "Halloween",
        accessories: "Extras"
      },
      colorsTitle: "Axolotl Color (all free!)",
      outfitsTitle: "Full Dresses & Costumes",
      accessoriesTitle: "Cute Accessories (layer on any outfit!)",
      noOutfit: "No Outfit",
      free: "Free",
      equipped: "Wearing",
      equip: "Wear",
      remove: "Take off",
      unlockPearls: "Unlock ({cost} 🫧)",
      notEnoughPearls: "Earn more pearls by caring or playing!",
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
      outfits: {
        none: "Natural",
        hoodie: "Cozy Hoodie",
        overalls: "Overalls",
        sundress: "Sundress",
        wedding_dress: "Wedding Dress",
        tuxedo: "Little Tuxedo",
        pumpkin: "Pumpkin Suit",
        wizard: "Wizard Robe",
        bat: "Bat Costume"
      },
      items: {
        bow: "Ribbon Bow",
        crown: "Crown",
        flower_wreath: "Flower Wreath",
        star_clips: "Star Clips",
        sunglasses: "Shades",
        goggles: "Swim Goggles",
        scarf: "Cozy Scarf",
        backpack: "Backpack"
      }
    },
    school: {
      title: "School & Minigames",
      subtitle: "Play, sing & earn pearls!",
      bubbleTitle: "Bubble Pop",
      bubbleDesc: "Pop 3D bubbles around your axolotl!",
      singTitle: "Singing",
      singDesc: "Tap musical notes and sing together!",
      artTitle: "Art Class",
      artDesc: "Paint cute pictures for the room walls.",
      swimTitle: "Pool Swim",
      swimDesc: "Jump into the swimming pool!",
      play: "Play",
      comingSoon: "Soon",
      bubbleHud: "Bubbles: {score}",
      bubbleFinish: "Awesome! +{pearls} pearls!",
      singHud: "Tap the notes!",
      closeGame: "Done"
    },
    photo: {
      title: "3D Photo Studio",
      subtitle: "Postcard from Axo Paxo",
      saveShare: "Save (Parents)",
      retake: "Retake",
      close: "Close",
      savedToast: "Postcard saved!"
    },
    speech: {
      soap: "Bubbles! Smells so nice! 🫧",
      shower: "Warm shower, yay! 🚿",
      worm: "Yummy little worm! 🪱",
      melon: "Sweet watermelon! 🍉",
      banana: "Yummy banana! 🍌",
      spaghetti: "Yummy spaghetti with sauce! 🍝",
      pastry: "Yummy sweet pastry! 🥮",
      fridgeOpen: "The fridge is open! Pick spaghetti or a pastry 🍝🥮",
      cook: "Cooking, cooking, smells so good! 🍳",
      sit: "Sitting at the tea table! ☕",
      shopSnacks: "Yay, a free treat to taste! 🧁",
      shopOutfits: "Trying on outfits, do I look cute? 👗",
      shopToys: "These toys are so lovely! 🧸",
      shopCounter: "Ding! A free lollipop from the shopkeeper! 🍭",
      shopWelcome: "Welcome to the shop! 🛍️",
      night: "Goodnight, sweet dreams... 🌙",
      morning: "Good morning! Let's play! ☀️",
      music: "Dance with me! 🎵",
      hug: "Aww, thank you for the hug! 💖",
      plushie: "My favorite teddy bear! 🧸",
      car: "Vroom! Here goes the car! 🚗",
      swim: "Yay, swimming in the pool! 🏊",
      splash: "Splash, splash! So fun! 💦",
      sandbox: "Building a sandcastle! 🏖️",
      slide: "Wheee! Down the slide! 🛝",
      twirl: "Look at my cute outfit! ✨"
    },
    parentGate: {
      title: "Parent Gate",
      subtitle: "Kid-safe check · Solve this quick sum:",
      placeholder: "Answer",
      confirm: "Verify",
      cancel: "Cancel",
      wrong: "Please try again.",
      settingsTitle: "Parent Settings",
      safetyNote: "Axo Paxo respects children's privacy (COPPA / Google Play Families / Apple Kids). No tracking, no targeted ads, no loot boxes.",
      previewDoorsLabel: "Preview Mode: Unlock future doors (Wardrobe, Pool, Garden)",
      previewDoorsHint: "Lets you enter all new rooms freely during planning. Can be locked for launch.",
      resetBtn: "New Egg (Reset)",
      closeBtn: "Close"
    }
  }
} as const;

export function t(lang: Lang) {
  return STRINGS[lang];
}
