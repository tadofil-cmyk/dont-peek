import type { Color, ItemType, SpecialKind, WindowCard } from '../engine/types';

export type Language = 'sk' | 'en';

export const DEFAULT_LANGUAGE: Language = 'sk';
const STORAGE_KEY = 'dont-peek-lang-v1';

export function loadLanguage(): Language {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'sk') return raw;
    return DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export interface TranslationDict {
  lang: {
    label: string;
    sk: string;
    en: string;
    switchTitle: string;
  };
  common: {
    close: string;
    cancel: string;
    back: string;
    menu: string;
    pointsShort: string;
    you: string;
    youCap: string;
    host: string;
    aiBot: string;
    online: string;
    offline: string;
    playerNum: (n: number) => string;
    aiBotNum: (n: number) => string;
    opponentFallback: string;
    playerFallback: string;
    cardsWord: (n: number) => string;
    opponentsWord: (n: number) => string;
    eliminated: string;
    rotateHint: string;
    rotateClose: string;
    appVersionLabel: string;
  };
  roles: Record<'player' | 'detective' | 'widow' | 'priest' | 'guard', string>;
  colors: Record<Color, string>;
  specials: Record<SpecialKind, { name: string; desc: string }>;
  items: Record<ItemType, { name: string; recipe: string; desc: string }>;
  window: Record<WindowCard, string>;
  itemTags: {
    active: string;
    passive: string;
    use: string;
    activeLong: string;
    passiveLong: string;
  };
  menu: {
    fullscreenExit: string;
    fullscreenEnter: string;
    fullscreenExitTitle: string;
    fullscreenEnterTitle: string;
    windowShort: string;
    fullscreenShort: string;
    musicOn: string;
    musicOff: string;
    musicDisableTitle: string;
    musicEnableTitle: string;
    muted: string;
    sound: string;
    unmuteTitle: string;
    muteTitle: string;
    newGame: string;
    vsAi: string;
    createRoom: string;
    joinRoom: string;
    tutorial: string;
    settings: string;
    rules: string;
  };
  setup: {
    title: string;
    playerCount: string;
    playersBtn: (n: number, recommended: boolean) => string;
    participants: string;
    youSuffix: string;
    anonNote: string;
    enterHouse: string;
  };
  lobby: {
    roomTitle: (code: string) => string;
    createTitle: string;
    joinTitle: string;
    leave: string;
    menu: string;
    supabaseTitle: string;
    supabaseMissing: string;
    hide: string;
    supabaseHelp: string;
    supabaseUrlPlaceholder: string;
    supabaseKeyPlaceholder: string;
    saveKeys: string;
    clearKeys: string;
    createTab: string;
    joinTab: string;
    codeLabel: string;
    anonNote: string;
    createBtn: string;
    joinBtn: string;
    editKeys: string;
    creatingRoom: (code: string) => string;
    joiningRoom: (code: string) => string;
    connectError: string;
    tryAgain: string;
    mainMenu: string;
    hostLost: string;
    roomCodeCaption: string;
    copyCode: string;
    codeCopied: string;
    shareLink: string;
    linkCopied: string;
    shareTitle: string;
    shareText: (code: string) => string;
    promptCopy: string;
    playersInRoom: (total: number) => string;
    hostedByHost: string;
    rolesAssignedNote: string;
    fillWithBots: string;
    noBots: string;
    addBots: (n: number) => string;
    startError: string;
    startGame: (total: number) => string;
    waitingPlayers: (total: number) => string;
    waitingHostStart: string;
  };
  game: {
    brand: string;
    night: (r: number) => string;
    doorLocked: string;
    doorUnlocked: string;
    doorUnknown: string;
    doorTooltip: (label: string) => string;
    doorPrefix: (label: string) => string;
    doorShortLocked: string;
    doorShortUnlocked: string;
    doorShortUnknown: string;
    turnRoundEnd: string;
    turnGameOver: string;
    turnYoursDiscard: string;
    turnYoursDraw: string;
    turnYours: string;
    turnOtherDiscarding: (name: string) => string;
    turnOther: (name: string) => string;
    onlineRoomTitle: (code: string, isHost: boolean) => string;
    roleHost: string;
    roleClient: string;
    quickAccessAria: string;
    notebookTitle: string;
    newIntelAria: string;
    menuBtn: string;
    menuBtnTitle: string;
    sanityTitle: (val: number, max: number) => string;
    mySanityTitle: (val: number, max: number) => string;
    oppHandTitle: string;
    oppTableTitle: string;
    tableLabel: string;
    peekedTag: string;
    keyTag: string;
    spiedTag: string;
    spiedTitle: string;
    targetBoot: string;
    targetSteal: string;
    targetAxeBarricade: string;
    targetSpy: string;
    deckTitle: string;
    deckDrawTitle: string;
    deckLabel: string;
    deckDrawCta: string;
    deckLastTurn: string;
    discardTitle: string;
    marketTitle: (count: number) => string;
    marketCta: string;
    marketEmpty: string;
    takeBadge: string;
    windowAriaRotation: string;
    windowAriaClose: string;
    windowAriaSneak: string;
    windowAriaIdle: string;
    windowBlindAlt: string;
    windowMonsterBanner: string;
    windowEmptyBanner: string;
    sillDeckHint: (monsters: number, empty: number) => string;
    sillStale: (cardName: string) => string;
    sillSeen: (cardName: string) => string;
    itemsShelfTitle: (count: number) => string;
    itemsShelfEmpty: string;
    itemCraftNow: string;
    itemHasCards: string;
    hostDisconnected: string;
    leaveRoom: string;
    playerOffline: (name: string) => string;
    aiTakeoverBtn: (name: string) => string;
    drawBanner: string;
    eliminatedBanner: string;
    limitBanner: (limit: number, handLen: number, excess: number, selected: number) => string;
    openDiscardPicker: (selected: number, excess: number) => string;
    confirmDiscard: string;
    backToActions: string;
    backToActionsTitle: string;
    rotationBanner: (pts: number) => string;
    playEffect: string;
    bootLockedWarn: string;
    bootPickTarget: string;
    axeBreakPickTarget: string;
    stealStep2: (targetName: string) => string;
    stealNoOtherCard: (pts: number) => string;
    stealStep1: (pts: number) => string;
    stealNoOppCards: (pts: number) => string;
    spyBanner: (pts: number) => string;
    backToChoice: string;
    craftTitle: (selected: number) => string;
    craftBtn: (name: string, recipe: string) => string;
    craftAlreadyTaken: (names: string) => string;
    craftInvalid: string;
    hudScore: string;
    hudScoreTitle: string;
    hudActions: string;
    hudHand: string;
    hudHandTitleOver: (excess: number) => string;
    hudHandTitleOk: (limit: number) => string;
    endTurnDiscardBtn: (excess: number) => string;
    endTurnBtn: string;
    endTurnTitleOver: (excess: number, limit: number) => string;
    endTurnTitleOk: string;
    discardBtnReady: (sel: number, req: number) => string;
    discardBtnOpen: (sel: number, req: number) => string;
    discardBtnBackTitle: string;
    discardBtnConfirmTitle: string;
    discardBtnOpenTitle: string;
    zoneTableLabel: (count: number) => string;
    zoneHandLabel: (count: number) => string;
    zoneItemsLabel: (count: number) => string;
    dropHere: string;
    emptyHand: string;
    discardBadge: string;
    stealBadge: string;
    myRoleTitle: (name: string) => string;
    myHandRatioTitle: string;
    myActionsTitle: string;
    myTablePointsTitle: string;
    gameMenuTitle: string;
    gameMenuCloseAria: string;
    soundOn: string;
    soundMuted: string;
    musicEnabledLabel: string;
    musicDisabledLabel: string;
    musicVolumeLabel: (pct: number) => string;
    notebookBtn: string;
    logBtn: string;
    tutorialBtn: string;
    rulesBtn: string;
    settingsBtn: string;
    fullscreenBtnOff: string;
    fullscreenBtnOn: string;
    leaveGameOnline: string;
    leaveGameLocal: string;
    spyModalTitle: (targetName: string) => string;
    spyModalNote: string;
    spyModalEmpty: string;
    spyModalConfirm: string;
    mpWaiting: (ready: number, total: number) => string;
    mpReadyBtn: (nextRound: number, ready: number, total: number) => string;
    mpForceStart: (nextRound: number) => string;
    toastDrawFirst: string;
    toastNoActions: string;
    toastSneakAtOne: string;
    toastAlreadyPeeked: string;
    toastSpecialInRecipe: string;
    calloutSneak: string;
    calloutRotation: string;
    calloutSteal: string;
    calloutCrafted: (item: string) => string;
    calloutKey: string;
    calloutLocked: string;
    calloutAxe: (level: number) => string;
    calloutBarricadeBroken: (name: string) => string;
    monsterAlt: string;
    monsterThumbAlt: string;
  };
  peek: {
    kickTag: (round: number) => string;
    nightEndTag: (round: number) => string;
    headlineKick: (kicker: string, victim: string) => string;
    headlineTie: (score: number | null, victims: string) => string;
    headlineSingle: (victim: string, score: number | null) => string;
    barricadeSaved: (names: string) => string;
    flashlightSaved: (names: string) => string;
    monsterTitle: string;
    emptyTitle: string;
    penaltySanity: (loss: number) => string;
    clickForSummary: string;
    pullBlind: string;
    ariaReveal: string;
    ariaSummary: string;
    blindAlt: string;
    windowCardTag: (round: number) => string;
    kickedLabel: string;
    tieAtWindowLabel: string;
    atWindowLabel: string;
    summaryTitle: (round: number) => string;
    colPlayer: string;
    colPoints: string;
    colDamage: string;
    colSanity: string;
    tagTie: string;
    tagKicked: string;
    tagWindow: string;
    tagBarricade: string;
    tagFlashlight: string;
    eliminatedEarlier: string;
    dmgValue: (dmg: number) => string;
    dmgFlashlight: string;
    dmgBarricade: string;
    dmgNone: string;
    elimOne: (names: string) => string;
    elimMany: (names: string) => string;
    resetNote: string;
    showWinner: string;
    continueNight: (nextRound: number) => string;
    outcomeTieMonster: (score: number | null, victims: string, loss: number) => string;
    outcomeTieMixed: (score: number | null, damaged: string, loss: number, saved: string) => string;
    outcomeTieEmpty: (score: number | null, damaged: string, loss: number) => string;
    outcomeTieAllSaved: (score: number | null) => string;
    outcomeSingleMonster: (victim: string, loss: number) => string;
    outcomeSingleSaved: (victim: string) => string;
    outcomeSingleEmpty: (victim: string, loss: number) => string;
  };
  rules: {
    title: string;
    goalTitle: string;
    goalText: string;
    turnTitle: string;
    turnItems: { bold: string; text: string }[];
    endTitle: string;
    endItems: { bold: string; text: string }[];
    monsterBoxTitle: string;
    monsterBoxText: string;
    deckTitle: string;
    deckText: string;
    itemsTitle: string;
    specialsTitle: string;
    specialsIntro: string;
  };
  settings: {
    title: string;
    muteAll: string;
    musicToggle: string;
    ambientVol: (pct: number) => string;
    sfxVol: (pct: number) => string;
    disableJumpscare: string;
    botSpeed: string;
    speedSlow: string;
    speedNormal: string;
    speedFast: string;
  };
  notebook: {
    title: (round: number) => string;
    windowLabel: string;
    windowNone: string;
    staleBadge: string;
    doorLabel: string;
    peekersLabel: string;
    keyUsersLabel: string;
    nobody: string;
    spyTitle: string;
    spyNone: string;
    spyMeta: (round: number, turn: number) => string;
    emptyHand: string;
  };
  keyModal: {
    title: string;
    desc: string;
    unlock: string;
    lock: string;
  };
  axeModal: {
    title: string;
    desc: string;
    equalizeTitle: string;
    equalizeSome: (count: number, level: number) => string;
    equalizeNone: (level: number) => string;
    breakTitle: string;
    breakSome: (names: string) => string;
    breakNone: string;
    breakNoneTooltip: string;
    breakSomeTooltip: (names: string) => string;
  };
  discardModal: {
    aria: string;
    title: string;
    peekTable: string;
    peekTableTitle: string;
    lead: (handLen: number, limit: number, req: number) => string;
    selected: (sel: number, req: number) => string;
    kept: (kept: number, limit: number) => string;
    handPoints: (pts: number) => string;
    sending: string;
    pickMore: (rem: number) => string;
    confirmBtn: (req: number) => string;
    backToActions: string;
    backToActionsTitle: string;
  };
  gameOver: {
    tag: (rounds: number) => string;
    wonTitle: string;
    lostTitle: string;
    winnerLabel: string;
    sanityLeft: (sanity: number, max: number) => string;
    noSurvivor: string;
    aliveSanity: (sanity: number) => string;
    dead: string;
    waitingHost: string;
    playAgain: string;
    backToLobby: string;
    mainMenu: string;
  };
  itemDetail: {
    recipe: (r: string) => string;
    craftBtn: string;
  };
  logModal: {
    title: (round: number) => string;
    empty: string;
  };
  tutorial: {
    aria: string;
    closeAria: string;
    stepsAria: string;
    prev: string;
    next: string;
    startGame: string;
    gotIt: string;
    clickPeekTitle: string;
    blindRevealed: string;
    blindClosedTop: string;
    blindClosedBot: string;
    actionsPill: string;
    handPill: string;
    discardBadge: string;
    jokerBadge: string;
    doorLocked: string;
    doorUnlocked: string;
    doorClickHint: string;
    tieRowA: string;
    tieRowB: string;
    tieRowC: string;
    tieTablePts: (pts: number) => string;
    tieFullHit: string;
    tieSafe: string;
    steps: {
      id: string;
      tag: string;
      title: string;
      summary: string;
      bullets?: { bold: string; text: string }[];
      note?: string;
    }[];
  };
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  sk: {
    lang: {
      label: 'Jazyk',
      sk: 'SK',
      en: 'EN',
      switchTitle: 'Prepnúť jazyk (SK / EN)',
    },
    common: {
      close: 'Zavrieť',
      cancel: 'Zrušiť',
      back: '← Späť',
      menu: '← Menu',
      pointsShort: 'b.',
      you: 'ty',
      youCap: 'TY',
      host: 'HOST',
      aiBot: 'AI BOT',
      online: 'online',
      offline: 'offline',
      playerNum: (n) => `Hráč ${n}`,
      aiBotNum: (n) => `AI Bot ${n}`,
      opponentFallback: 'Súper',
      playerFallback: 'Hráč',
      cardsWord: (n) => (n === 1 ? 'kartu' : n >= 2 && n <= 4 ? 'karty' : 'kariet'),
      opponentsWord: (n) => (n === 1 ? '1 súperovi' : `${n} súperom`),
      eliminated: 'VYRADENÝ',
      rotateHint: 'Otoč mobil na šírku pre najlepší zážitok',
      rotateClose: 'Zavrieť upozornenie',
      appVersionLabel: 'Verzia aplikácie',
    },
    roles: {
      player: 'Detektív',
      detective: 'Inšpektor',
      widow: 'Pani Vdova',
      priest: 'Kňaz',
      guard: 'Strážnik',
    },
    colors: {
      blue: 'modrá',
      red: 'červená',
      green: 'zelená',
      yellow: 'žltá',
    },
    specials: {
      rotation: {
        name: 'Rotation',
        desc: '4 body. Zahraj efekt (odhodí sa): zamieša balíček Okna a zneplatní všetky nakuknutia – alebo vylož na stôl pre isté 4 body. Nedá sa použiť v žiadnom recepte.',
      },
      steal: {
        name: 'Steal Blind',
        desc: '4 body. Zahraj efekt (odhodí sa): vyber súpera a 1 inú kartu zo svojej ruky – vymeníš ju za 1 náhodnú (slepú) kartu z jeho ruky (vyžaduje aspoň 1 ďalšiu kartu v ruke). Alebo vylož na stôl pre isté 4 body. Nedá sa použiť v žiadnom recepte.',
      },
      spy: {
        name: 'Spy',
        desc: '2 body. Zahraj efekt (odhodí sa): tajne si pozri celú ruku súpera – alebo vylož na stôl pre isté 2 body. Nedá sa použiť v žiadnom recepte.',
      },
      universal: {
        name: 'Universal',
        desc: '5 bodov (najvyššia karta v hre). Žolík pri výrobe predmetu (max 2 v štvorici), len kým je v tajnej ruke – po vyložení na stôl sa už na výrobu nedá použiť.',
      },
    },
    items: {
      flashlight: {
        name: 'Baterka',
        recipe: '4 modré',
        desc: 'Pasívna. Ak je za oknom prázdno, Peek ani Kick Out ťa nestojí žiadnu Sanity.',
      },
      key: {
        name: 'Kľúč',
        recipe: '4 rovnaké čísla',
        desc: 'Na svojom ťahu odomkni alebo zamkni dvere (stav pretrváva medzi nocami, okrem úspešného vykopnutia Topánkou, po ktorom sa dvere pre ďalšiu noc znova zamknú). Nový stav vidíš len ty.',
      },
      boot: {
        name: 'Topánka',
        recipe: '4 červené',
        desc: 'Vykopni súpera von. Funguje len pri odomknutých dverách (pri zamknutých sa zničí a stav dverí sa odhalí). Po úspešnom vykopnutí sa dvere pre ďalšiu noc automaticky znova zamknú.',
      },
      axe: {
        name: 'Sekera',
        recipe: '4 zelené',
        desc: 'Vyber si 1 z 2 akcií: zrovnať Sanity všetkých ostatných na tvoju úroveň, alebo rozbiť a zničiť Barikádu vybranému súperovi.',
      },
      barricade: {
        name: 'Barikáda',
        recipe: '4 žlté',
        desc: 'Pasívna. Plná ochrana pred Peekom na konci noci (aj pred Príšerou) – k oknu ide ďalší najnižší. Nechráni pred Topánkou a dá sa rozbiť Sekerou.',
      },
    },
    window: {
      monster: 'PRÍŠERA',
      empty: 'prázdno',
    },
    itemTags: {
      active: 'AKTÍVNY',
      passive: 'PASÍVNY',
      use: 'POUŽIŤ',
      activeLong: 'AKTÍVNY PREDMET',
      passiveLong: 'PASÍVNY PREDMET',
    },
    menu: {
      fullscreenExit: 'Ukončiť celú obrazovku',
      fullscreenEnter: 'Celá obrazovka (Fullscreen)',
      fullscreenExitTitle: 'Ukončiť celú obrazovku',
      fullscreenEnterTitle: 'Celá obrazovka (Fullscreen)',
      windowShort: 'Okno',
      fullscreenShort: 'Celá obr.',
      musicOn: 'Hudba',
      musicOff: 'Hudba vyp.',
      musicDisableTitle: 'Vypnúť atmosférickú hudbu',
      musicEnableTitle: 'Zapnúť atmosférickú hudbu',
      muted: 'Stíšené',
      sound: 'Zvuk',
      unmuteTitle: 'Zapnúť zvuk a hudbu',
      muteTitle: 'Stíšiť zvuk (Mute)',
      newGame: 'Nová hra',
      vsAi: 'PROTI AI',
      createRoom: '🏠 Vytvoriť miestnosť',
      joinRoom: '🔑 Pripojiť sa kódom',
      tutorial: '🎓 Tutoriál',
      settings: '⚙ Nastavenia',
      rules: '? Pravidlá',
    },
    setup: {
      title: 'PRÍPRAVA NOCI',
      playerCount: 'Počet hráčov v dome',
      playersBtn: (n, rec) => `${n} hráči${rec ? ' (odporúčané)' : ''}`,
      participants: 'Účastníci noci',
      youSuffix: '(Ty)',
      anonNote: 'Postavy sa pridelia náhodne a tajne až pri štarte hry.',
      enterHouse: 'Vstúpiť do domu (Noc 1)',
    },
    lobby: {
      roomTitle: (code) => `MIESTNOSŤ ${code}`,
      createTitle: 'VYTVORIŤ MIESTNOSŤ',
      joinTitle: 'PRIPOJIŤ SA KÓDOM',
      leave: '✕ Opustiť',
      menu: '← Menu',
      supabaseTitle: '⚙ Supabase pripojenie',
      supabaseMissing: '⚠ Chýba Supabase konfigurácia',
      hide: 'Skryť',
      supabaseHelp:
        'Online multiplayer beží cez Supabase Realtime (Broadcast + Presence). Nastav VITE_SUPABASE_URL a VITE_SUPABASE_ANON_KEY v prostredí, alebo ich vlož priamo nižšie (uložia sa len do tohto prehliadača):',
      supabaseUrlPlaceholder: 'https://tvoj-projekt.supabase.co',
      supabaseKeyPlaceholder: 'Supabase Anon (public) Key',
      saveKeys: 'Uložiť kľúče',
      clearKeys: 'Zmazať lokálne kľúče',
      createTab: '🏠 Vytvoriť miestnosť',
      joinTab: '🔑 Pripojiť sa kódom',
      codeLabel: '4-znakový kód miestnosti',
      anonNote: 'Všetci hráči vstupujú anonymne — postavy sa náhodne pridelia až pri štarte hry.',
      createBtn: 'Vytvoriť online miestnosť',
      joinBtn: 'Pripojiť sa do domu',
      editKeys: '⚙ Upraviť Supabase kľúče',
      creatingRoom: (code) => `Vytváram miestnosť ${code} cez Supabase Realtime...`,
      joiningRoom: (code) => `Pripájam sa do miestnosti ${code}...`,
      connectError: 'Nepodarilo sa pripojiť do miestnosti.',
      tryAgain: 'Skúsiť znova',
      mainMenu: 'Hlavné menu',
      hostLost: '⚠ Hostiteľ stratil pripojenie alebo opustil miestnosť.',
      roomCodeCaption: 'KÓD MIESTNOSTI',
      copyCode: '📋 Kopírovať kód',
      codeCopied: 'Kód miestnosti skopírovaný!',
      shareLink: '🔗 Zdieľať link',
      linkCopied: 'Pozvánka (link) skopírovaná!',
      shareTitle: "Don't Peek – Pozvánka do hry",
      shareText: (code) => `Pripoj sa do mojej miestnosti v Don't Peek! Kód: ${code}`,
      promptCopy: 'Skopíruj tento text:',
      playersInRoom: (total) => `Hráči v miestnosti (${total}/5 • min 3)`,
      hostedByHost: 'riadi Host',
      rolesAssignedNote: 'Roly a postavy sa pridelia náhodne až pri spustení hry.',
      fillWithBots: 'Doplniť prázdne miesta AI botmi (voliteľné)',
      noBots: 'Bez botov',
      addBots: (n) => `+${n} AI`,
      startError: 'Nepodarilo sa spustiť hru.',
      startGame: (total) => `Spustiť hru (${total} hráči • Noc 1)`,
      waitingPlayers: (total) => `Čaká sa na hráčov (${total}/3 minimum)`,
      waitingHostStart: '⏳ Čakáš, kým Hostiteľ spustí hru...',
    },
    game: {
      brand: "DON'T PEEK",
      night: (r) => `NOC ${r}`,
      doorLocked: 'Zamknuté',
      doorUnlocked: 'Odomknuté',
      doorUnknown: 'Neznáme (?)',
      doorTooltip: (label) => `Dvere do ulice: ${label}`,
      doorPrefix: (label) => `Dvere: ${label}`,
      doorShortLocked: 'Zamk.',
      doorShortUnlocked: 'Odomk.',
      doorShortUnknown: 'Dvere ?',
      turnRoundEnd: 'Vyhodnotenie noci',
      turnGameOver: 'Koniec hry',
      turnYoursDiscard: 'TVOJ ŤAH • ODHOĎ',
      turnYoursDraw: 'TVOJ ŤAH • DOBRATIE',
      turnYours: 'TVOJ ŤAH',
      turnOtherDiscarding: (name) => `${name} odhadzuje...`,
      turnOther: (name) => `Na ťahu: ${name}`,
      onlineRoomTitle: (code, isHost) =>
        `Online miestnosť ${code} (${isHost ? 'Hostiteľ' : 'Klient'})`,
      roleHost: 'Hostiteľ',
      roleClient: 'Klient',
      quickAccessAria: 'Rýchly prístup',
      notebookTitle: 'Detektívny zápisník',
      newIntelAria: 'Nové informácie',
      menuBtn: 'Menu',
      menuBtnTitle: 'Menu hry, zvuk, tutoriál, pravidlá a nastavenia',
      sanityTitle: (val, max) => `Sanity: ${val} / ${max}`,
      mySanityTitle: (val, max) => `Tvoja Sanity: ${val} / ${max}`,
      oppHandTitle: 'Počet tajných kariet v ruke',
      oppTableTitle: 'Súčet vyložených kariet na stole',
      tableLabel: 'Stôl:',
      peekedTag: '👁 Nakukol',
      keyTag: '🔑 Kľúč',
      spiedTag: '🔍 Špeh.',
      spiedTitle: 'Máš snímku ruky v zápisníku',
      targetBoot: 'VYKOPNÚŤ VON',
      targetSteal: 'VYMENIŤ KARTU',
      targetAxeBarricade: '🪓 ROZBIŤ BARIKÁDU',
      targetSpy: 'POZRIEŤ RUKU',
      deckTitle: 'Ťahací balíček',
      deckDrawTitle: 'Potiahnuť 1 kartu z balíčka',
      deckLabel: 'Balíček',
      deckDrawCta: 'Potiahnuť',
      deckLastTurn: 'Posledný ťah!',
      discardTitle: 'Odhadzovací balíček',
      marketTitle: (count) => `OTVORENÁ PONUKA (${count})`,
      marketCta: 'Vyber 1',
      marketEmpty: 'Ponuka je prázdna',
      takeBadge: 'VZIAŤ',
      windowAriaRotation: 'Zahrať Rotation – zamiešať balíček Okna',
      windowAriaClose: 'Zatiahnuť roletu späť nadol',
      windowAriaSneak: 'Sneak Peek (−1 Sanity)',
      windowAriaIdle: 'Okno s roletou',
      windowBlindAlt: 'Okno s roletou',
      windowMonsterBanner: 'PRÍŠERA!',
      windowEmptyBanner: 'PRÁZDNA ULICA',
      sillDeckHint: (monsters, empty) => `Okno: ${monsters} Príšery / ${empty} Prázdno`,
      sillStale: (cardName) => `Zastarané: ${cardName}`,
      sillSeen: (cardName) => `👁 Videl si: ${cardName}`,
      itemsShelfTitle: (count) => `VOĽNÉ PREDMETY (${count}/5)`,
      itemsShelfEmpty: 'Žiadne voľné predmety',
      itemCraftNow: 'ZLOŽIŤ A VZIAŤ',
      itemHasCards: 'Máš karty!',
      hostDisconnected: '⚠ Hostiteľ stratil pripojenie alebo ukončil miestnosť.',
      leaveRoom: 'Opustiť miestnosť',
      playerOffline: (name) => `⚠ Hráč ${name} je momentálne offline.`,
      aiTakeoverBtn: (name) => `🤖 Odohrať krok za ${name} (AI)`,
      drawBanner: 'vyber 1 kartu z ponuky alebo balíčka',
      eliminatedBanner: '☠ Bol si vyradený. Sleduješ zvyšok partie, kým nezostane posledný preživší...',
      limitBanner: (limit, handLen, excess, selected) =>
        `Limit ruky (${limit}): Máš ${handLen} kariet – vyber ${excess} ${TRANSLATIONS.sk.common.cardsWord(excess)} na odhadzovací balíček (vybrané: ${selected}/${excess}).`,
      openDiscardPicker: (selected, excess) => `🃏 Otvoriť výber (${selected}/${excess})`,
      confirmDiscard: '✓ Potvrdiť odhodenie',
      backToActions: '← Späť na akcie',
      backToActionsTitle: 'Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu',
      rotationBanner: (pts) => `klikni na okno (zamiešať) alebo na Stôl (+${pts} b.)`,
      playEffect: 'Zahrať efekt',
      bootLockedWarn:
        '⚠ Pozor: Dvere sú ZAMKNUTÉ – vykopnutie zlyhá a Topánka sa zničí! (Najprv ich musí niekto odomknúť Kľúčom.)',
      bootPickTarget: 'Vyber súpera hore, ktorého chceš vykopnúť von Topánkou!',
      axeBreakPickTarget: '🪓 Sekera – Rozbiť Barikádu: klikni na súpera hore s Barikádou a znič ju do konca noci!',
      stealStep2: (targetName) => `Steal Blind (2/2): vyber 1 kartu z ruky pre ${targetName}`,
      stealNoOtherCard: (pts) => `Steal Blind: nemáš inú kartu na výmenu – vylož na Stôl (+${pts} b.)`,
      stealStep1: (pts) => `Steal Blind (1/2): vyber súpera na výmenu alebo Stôl (+${pts} b.)`,
      stealNoOppCards: (pts) => `Steal Blind: žiadny súper nemá karty – vylož na Stôl (+${pts} b.)`,
      spyBanner: (pts) => `Spy: vyber súpera alebo klikni na Stôl (+${pts} b.)`,
      backToChoice: '← Späť na výber',
      craftTitle: (selected) => `Výroba (${selected}/4):`,
      craftBtn: (name, recipe) => `Zložiť: ${name} (${recipe})`,
      craftAlreadyTaken: (names) => `${names} už túto noc niekto vzal z plochy.`,
      craftInvalid: 'Neplatná štvorica kariet.',
      hudScore: 'Body:',
      hudScoreTitle: 'Tvoje body vyložené na stole (iba tie sa rátajú na konci noci)',
      hudActions: 'Akcie:',
      hudHand: 'Ruka:',
      hudHandTitleOver: (excess) =>
        `Počas ťahu môžeš držať nad limit – pri ukončení ťahu odhodíš ${excess}`,
      hudHandTitleOk: (limit) => `Limit ruky na konci ťahu je ${limit} kariet`,
      endTurnDiscardBtn: (excess) => `Ukončiť (−${excess})`,
      endTurnBtn: 'Ukončiť ťah →',
      endTurnTitleOver: (excess, limit) =>
        `Ukončí ťah a otvorí výber ${excess} kariet na odhodenie do limitu ${limit}`,
      endTurnTitleOk: 'Ukončí tvoj ťah a posunie hru ďalšiemu hráčovi',
      discardBtnReady: (sel, req) => `✓ Odhoď (${sel}/${req})`,
      discardBtnOpen: (sel, req) => `Odhoď karty (${sel}/${req})`,
      discardBtnBackTitle: 'Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu',
      discardBtnConfirmTitle: 'Potvrdiť odhodenie vybraných kariet',
      discardBtnOpenTitle: 'Otvorí výber prebytočných kariet na odhodenie',
      zoneTableLabel: (count) => `STÔL (${count})`,
      zoneHandLabel: (count) => `RUKA (${count})`,
      zoneItemsLabel: (count) => `PREDMETY (${count})`,
      dropHere: 'Vyložiť sem',
      emptyHand: 'Prázdna ruka',
      discardBadge: 'ODHODIŤ',
      stealBadge: 'STEAL',
      myRoleTitle: (name) => `Tvoja rola: ${name}`,
      myHandRatioTitle: 'Karty v ruke / limit',
      myActionsTitle: 'Kartové akcie',
      myTablePointsTitle: 'Body na stole',
      gameMenuTitle: 'MENU HRY',
      gameMenuCloseAria: 'Zavrieť menu',
      soundOn: '🔊 Zvuk: Zapnutý',
      soundMuted: '🔇 Zvuk: Stíšené',
      musicEnabledLabel: '🎵 Hudba: Zapnutá',
      musicDisabledLabel: '🎶 Hudba: Vypnutá',
      musicVolumeLabel: (pct) => `Hudba a dážď: ${pct} %`,
      notebookBtn: '📓 Detektívny zápisník',
      logBtn: '📜 Záznam noci',
      tutorialBtn: '🎓 Tutoriál',
      rulesBtn: '? Pravidlá hry',
      settingsBtn: '⚙ Nastavenia',
      fullscreenBtnOff: '⛶ Celá obrazovka',
      fullscreenBtnOn: '🗗 Okno (Fullscreen vyp.)',
      leaveGameOnline: 'Opustiť miestnosť',
      leaveGameLocal: 'Odísť do hlavného menu',
      spyModalTitle: (targetName) => `🔍 TAJNÁ RUKA: ${targetName}`,
      spyModalNote: 'Snímka bola uložená do tvojho Detektívneho zápisníka.',
      spyModalEmpty: 'Súper má prázdnu ruku.',
      spyModalConfirm: 'Zapamätať si',
      mpWaiting: (ready, total) => `✓ Čakám na ostatných (${ready}/${total})...`,
      mpReadyBtn: (nextRound, ready, total) =>
        `Pripravený na Noc ${nextRound} (${ready}/${total})`,
      mpForceStart: (nextRound) => `Spustiť Noc ${nextRound} hneď`,
      toastDrawFirst: 'Najprv si dober 1 kartu z otvorenej ponuky alebo naslepo z balíčka.',
      toastNoActions: 'Už si minul obe kartové akcie v tomto ťahu.',
      toastSneakAtOne: 'Pri Sanity 1 sa nedá robiť Sneak Peek.',
      toastAlreadyPeeked: 'V tomto ťahu si už cez roletu nakukol.',
      toastSpecialInRecipe:
        'Špeciálne karty (Rotation, Steal Blind, Spy) sa nedajú použiť v žiadnom recepte.',
      calloutSneak: 'ŠUCH... (Sneak Peek)',
      calloutRotation: 'ROTATION!',
      calloutSteal: 'SLEPÁ VÝMENA!',
      calloutCrafted: (item) => `VYROBENÉ: ${item.toUpperCase()}!`,
      calloutKey: 'CVAK!',
      calloutLocked: 'ZAMKNUTÉ!',
      calloutAxe: (level) => `SEKERA! SANITY → ${level}`,
      calloutBarricadeBroken: (name) => `BARIKÁDA ROZBITÁ! (${name})`,
      monsterAlt: 'Príšera za oknom',
      monsterThumbAlt: 'Príšera',
    },
    peek: {
      kickTag: (round) => `VYKOPNUTIE • NOC ${round}`,
      nightEndTag: (round) => `KONIEC NOCI ${round}`,
      headlineKick: (kicker, victim) => `${kicker} vykopol ${victim} von!`,
      headlineTie: (score, victims) =>
        `Remíza (${score ?? 0} b.)! ${victims} idú k oknu...`,
      headlineSingle: (victim, score) =>
        `${victim} má najmenej bodov${score !== null ? ` (${score} b.)` : ''} a ide k oknu...`,
      barricadeSaved: (names) => `Barikáda ochránila: ${names}`,
      flashlightSaved: (names) => `Baterka ochránila: ${names}`,
      monsterTitle: 'PRÍŠERA!',
      emptyTitle: 'PRÁZDNA ULICA',
      penaltySanity: (loss) => `−${loss} Sanity`,
      clickForSummary: 'Klikni pre súhrn',
      pullBlind: 'Odhrnúť roletu',
      ariaReveal: 'Klikni na roletu a odhrň ju',
      ariaSummary: 'Pokračovať na súhrn noci',
      blindAlt: 'Zatiahnutá roleta na okne',
      windowCardTag: (round) => `KARTA OKNA • NOC ${round}`,
      kickedLabel: 'Vykopnutý:',
      tieAtWindowLabel: 'Remíza pri okne:',
      atWindowLabel: 'Pri okne:',
      summaryTitle: (round) => `SÚHRN NOCI ${round} – BODY A POŠKODENIE`,
      colPlayer: 'Hráč',
      colPoints: 'Body',
      colDamage: 'Poškodenie',
      colSanity: 'Sanity',
      tagTie: 'REMÍZA',
      tagKicked: 'VYKOPNUTÝ',
      tagWindow: 'OKNO',
      tagBarricade: 'BARIKÁDA',
      tagFlashlight: 'BATERKA',
      eliminatedEarlier: 'Vyradený skôr',
      dmgValue: (dmg) => `−${dmg} Sanity`,
      dmgFlashlight: '0 (Baterka)',
      dmgBarricade: '0 (Barikáda)',
      dmgNone: 'Bez straty',
      elimOne: (names) => `☠ ${names} prišiel o rozum a definitívne vypadáva!`,
      elimMany: (names) => `☠ ${names} prišli o rozum a definitívne vypadávajú!`,
      resetNote: 'Vyložené karty a predmety zanikajú. Karty v ruke si prenášaš do ďalšej noci.',
      showWinner: 'Zobraziť víťaza',
      continueNight: (nextRound) => `Pokračovať na Noc ${nextRound}`,
      outcomeTieMonster: (score, victims, loss) =>
        `Remíza na najnižšom skóre (${score ?? 0} b.)! ${victims} uvideli PRÍŠERU — každý stratil plných −${loss} Sanity!`,
      outcomeTieMixed: (score, damaged, loss, saved) =>
        `Remíza (${score ?? 0} b.): ${damaged} stratili −${loss} Sanity; ${saved} zachránila Baterka (0).`,
      outcomeTieEmpty: (score, damaged, loss) =>
        `Remíza (${score ?? 0} b.): Tma a dážď nahlodali nervy. ${damaged} — každý stratil −${loss} Sanity.`,
      outcomeTieAllSaved: (score) =>
        `Remíza (${score ?? 0} b.): Všetkých zachránila Baterka – 0 straty Sanity!`,
      outcomeSingleMonster: (victim, loss) => `${victim} stratil −${loss} Sanity!`,
      outcomeSingleSaved: (victim) =>
        `${victim} zasvietil Baterkou do prázdnej tmy – 0 straty Sanity!`,
      outcomeSingleEmpty: (victim, loss) =>
        `Tma a dážď nahlodali nervy. ${victim} stratil −${loss} Sanity.`,
    },
    rules: {
      title: "PRAVIDLÁ – DON'T PEEK",
      goalTitle: 'Cieľ hry',
      goalText:
        'Každý začína so 7 Sanity a náhodnou tajnou postavou. Kto klesne na 0, definitívne vypadáva. Vyhráva posledný preživší.',
      turnTitle: 'Priebeh ťahu',
      turnItems: [
        {
          bold: 'Dobratie (1 karta):',
          text: 'vezmi 1 z 3 viditeľných kariet v otvorenej ponuke (Market) – hneď sa doplní – alebo potiahni 1 naslepo z ťahacieho balíčka.',
        },
        {
          bold: 'Kartové akcie (max 2):',
          text: 'pretiahni kartu na Stôl (alebo klikni na kartu → klikni na Stôl), kde jej body ostanú chránené pred Steal Blind, alebo zahraj efekt špeciálnej karty (odhodí sa).',
        },
        {
          bold: 'Sneak Peek (−1 Sanity, max 1×/ťah):',
          text: 'klikni priamo na roletu v strede stola (ikona sviečky −1) – tajne sa pozrieš von. Zakázané pri Sanity 1.',
        },
        {
          bold: 'Výroba predmetu (max 1×/ťah):',
          text: 'klikni na voľný predmet na ploche a odhoď 4 karty výhradne z tajnej ruky (čísla 1–4 a max 2 Universal; nie Rotation/Steal/Spy). Nepočíta sa do limitu 2 akcií.',
        },
        {
          bold: 'Limit ruky je 6 kariet:',
          text: 'počas ťahu môžeš držať aj viac. Prebytok vyberieš na odhodenie až pri ukončení ťahu.',
        },
      ],
      endTitle: 'Koniec noci a tresty',
      endItems: [
        {
          bold: 'Doťahaný balíček → Peek:',
          text: 'k oknu ide hráč s najnižším súčtom bodov vyložených na stole (ruka sa neráta). Pri remíze idú všetci remizujúci naraz a každý dostane plný trest. Prázdne okno = −1 Sanity (Baterka = 0), Príšera = −4 Sanity.',
        },
        {
          bold: 'Topánka (Kick Out):',
          text: 'dvere sú v 1. noci zamknuté a stav pretrváva medzi nocami – po úspešnom vykopnutí sa však automaticky znova zamknú. Topánka sa pri zamknutých dverách zničí. Pri odomknutých okamžite vyhodnotí okno na obeti (Prázdno = −2, Baterka = 0, Príšera = −4) a noc končí.',
        },
        {
          bold: 'Reset po noci:',
          text: 'vyložené karty a predmety zanikajú, všetkých 5 predmetov sa vráti na plochu. Karty v ruke zostávajú (max 6) + 2 nové na štarte ďalšej noci.',
        },
      ],
      monsterBoxTitle: 'Karta Príšery za oknom (2× v balíčku okna)',
      monsterBoxText:
        'Pri Peeku aj Kick Out uberá −4 Sanity. Baterka proti nej nechráni! Balíček okna štartuje 2 Príšery / 4 Prázdno (Noc 2: 2/3, Noc 3+: 2/2).',
      deckTitle: 'Zloženie balíčka (46 kariet)',
      deckText:
        '32 číselných kariet (4 farby × hodnoty 1–4 × 2 kópie) + 14 špeciálnych kariet: 4× Rotation (4 b.), 4× Steal Blind (4 b.), 2× Spy (2 b.), 4× Universal (5 b.).',
      itemsTitle: 'Predmety (spoločná ponuka – 1 ks na noc)',
      specialsTitle: 'Špeciálne karty (2–5 bodov – žiadna nula!)',
      specialsIntro:
        'Zahraj kartu pre jej efekt (odhodí sa), alebo ju vylož na stôl pre isté body. Rotation, Steal Blind a Spy sa nedajú použiť v receptoch; Universal je žolík len z tajnej ruky.',
    },
    settings: {
      title: 'NASTAVENIA',
      muteAll: 'Stíšiť všetok zvuk a hudbu (Mute)',
      musicToggle: 'Atmosférická hudba a dážď na pozadí',
      ambientVol: (pct) => `Hlasitosť hudby a dažďa (${pct} %)`,
      sfxVol: (pct) => `Hlasitosť efektov (${pct} %)`,
      disableJumpscare: 'Vypnúť jump-scare efekty pri Príšere (jemnejší zvuk a bez záblesku)',
      botSpeed: 'Rýchlosť botov',
      speedSlow: 'Pomaly',
      speedNormal: 'Normálne',
      speedFast: 'Rýchlo',
    },
    notebook: {
      title: (round) => `DETEKTÍVNY ZÁPISNÍK – NOC ${round}`,
      windowLabel: 'Okno (tvoj Sneak Peek):',
      windowNone: 'Zatiaľ si nenakukol.',
      staleBadge: ' ZASTARANÉ (Rotation)',
      doorLabel: 'Stav dverí:',
      peekersLabel: 'Kto túto noc nakukol:',
      keyUsersLabel: 'Kto použil Kľúč:',
      nobody: 'Nikto',
      spyTitle: 'Snímky rúk (Spy)',
      spyNone: 'Zatiaľ si nikoho nešpehoval.',
      spyMeta: (round, turn) => `(Noc ${round}, ťah ${turn}):`,
      emptyHand: 'prázdna ruka',
    },
    keyModal: {
      title: 'POUŽIŤ KĽÚČ',
      desc: 'Len ty budeš vedieť, ako si dvere nastavil. Ostatní uvidia iba to, že si použil Kľúč.',
      unlock: '🔓 Odomknúť dvere',
      lock: '🔒 Zamknúť dvere',
    },
    axeModal: {
      title: '🪓 POUŽIŤ SEKERU',
      desc: 'Vyber si presne jednu z týchto dvoch akcií. Sekera sa po použití spotrebuje.',
      equalizeTitle: '⚖ Zrovnať Sanity',
      equalizeSome: (count, level) =>
        `Dorovná Sanity ${TRANSLATIONS.sk.common.opponentsWord(count)} na tvoju úroveň (${level}).`,
      equalizeNone: (level) => `Nikto nemá vyššiu Sanity než ${level} (bez zmeny).`,
      breakTitle: '🪵 Rozbiť Barikádu',
      breakSome: (names) => `Vyber cieľového hráča (${names}) a znič mu Barikádu do konca noci.`,
      breakNone: 'Nikto na stole nemá Barikádu.',
      breakNoneTooltip: 'Nikto na stole nemá Barikádu',
      breakSomeTooltip: (names) => `Vyber súpera a znič mu Barikádu (${names})`,
    },
    discardModal: {
      aria: 'Odhodenie prebytočných kariet',
      title: '🃏 ODHOĎ PREBYTOK',
      peekTable: '👁 Pozrieť stôl',
      peekTableTitle: 'Dočasne skryť okno a pozrieť sa na stôl',
      lead: (handLen, limit, req) =>
        `V ruke máš ${handLen} kariet (limit na konci ťahu je ${limit}). Vyber presne ${req} ${TRANSLATIONS.sk.common.cardsWord(req)} na odhadzovací balíček.`,
      selected: (sel, req) => `Vybrané: ${sel} / ${req}`,
      kept: (kept, limit) => `Zostane v ruke: ${kept} / ${limit}`,
      handPoints: (pts) => `Body v ruke: ${pts} b.`,
      sending: 'Odosielam...',
      pickMore: (rem) => `Vyber ešte ${rem} ${TRANSLATIONS.sk.common.cardsWord(rem)}`,
      confirmBtn: (req) => `✓ Odhodiť (${req}) a ukončiť ťah`,
      backToActions: '← Späť na akcie',
      backToActionsTitle: 'Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu',
    },
    gameOver: {
      tag: (rounds) => `KONIEC HRY • ${rounds} NOCÍ`,
      wonTitle: 'PREŽIL SI NOC!',
      lostTitle: 'PRÍŠERA SI VYBRALA SVOJU DAŇ',
      winnerLabel: 'Víťaz partie',
      sanityLeft: (sanity, max) => `Zostávajúca Sanity: ${sanity} / ${max}`,
      noSurvivor: 'Nikto neprežil noc — všetci hráči prišli o rozum naraz.',
      aliveSanity: (sanity) => `Sanity ${sanity}`,
      dead: '☠ Vyradený',
      waitingHost: '⏳ Čaká sa, kým Hostiteľ spustí novú hru alebo sa vráti do lobby...',
      playAgain: 'Hrať znova',
      backToLobby: 'Späť do lobby',
      mainMenu: 'Hlavné menu',
    },
    itemDetail: {
      recipe: (r) => `Recept: ${r}`,
      craftBtn: '🛠 Vyrobiť (vyber 4 karty)',
    },
    logModal: {
      title: (round) => `📜 ZÁZNAM NOCI ${round}`,
      empty: 'Zatiaľ bez udalostí.',
    },
    tutorial: {
      aria: 'Tutoriál hry',
      closeAria: 'Zavrieť tutoriál',
      stepsAria: 'Kroky tutoriálu',
      prev: '← Predchádzajúci',
      next: 'Ďalej →',
      startGame: '▶ Spustiť hru',
      gotIt: '✓ Rozumiem, zavrieť',
      clickPeekTitle: 'Klikni pre ukážku Sneak Peeku',
      blindRevealed: 'PRÍŠERA (−4)',
      blindClosedTop: 'Klikni na okno',
      blindClosedBot: '🕯 −1 Sneak Peek',
      actionsPill: '⚡ Kartové akcie: 2 / ťah',
      handPill: '🃏 Ruka: 8 / 6 → Odhoď 2',
      discardBadge: 'ODHODIŤ',
      jokerBadge: 'ŽOLÍK',
      doorLocked: '🔒 ZAMKNUTÉ',
      doorUnlocked: '🔓 ODOMKNUTÉ',
      doorClickHint: 'Klikni pre otestovanie Kľúča',
      tieRowA: 'Hráč 1',
      tieRowB: 'Hráč 2',
      tieRowC: 'Hráč 3',
      tieTablePts: (pts) => `Stôl: ${pts} b.`,
      tieFullHit: '−4 Sanity (plný trest!)',
      tieSafe: '✓ Bezpečný',
      steps: [
        {
          id: 'night-peek',
          tag: '1 / 6 • ZÁKLAD',
          title: 'Balíček, Okno & Sneak Peek',
          summary:
            'Každý začína so 7 Sanity a náhodnou anonymnou rolou. Keď sa minie balíček noci, hráč s najnižšími bodmi na stole musí vykuknúť z okna.',
          bullets: [
            {
              bold: 'Dobratie na začiatku ťahu:',
              text: 'vezmi 1 kartu z otvorenej ponuky (3 karty) alebo potiahni naslepo z ťahacieho balíčka (46 kariet celkom).',
            },
            {
              bold: 'Priame vyloženie na stôl:',
              text: 'potiahni kartu priamo na zónu Stôl (drag-and-drop) alebo klikni na kartu → klikni na Stôl. Žiadne potvrdzovacie okno!',
            },
            {
              bold: 'Sneak Peek (−1 Sanity, 1×/ťah):',
              text: 'klikni priamo na roletu v strede stola (ikona sviečky −1) a tajne sa pozrieš von. Zakázané pri Sanity 1.',
            },
          ],
        },
        {
          id: 'hand-limit',
          tag: '2 / 6 • RUKA & ŤAH',
          title: 'Limit ruky (6) & Odhodenie',
          summary:
            'Počas ťahu môžeš držať aj viac ako 6 kariet. Pri ukončení ťahu však prebytočné karty odhodíš späť na 6.',
          bullets: [
            {
              bold: 'Voľnosť počas ťahu:',
              text: 'aj so 7–9 kartami v ruke môžeš najprv vyrobiť predmet alebo zahrať až 2 kartové akcie.',
            },
            {
              bold: 'Odhodenie pri ukončení ťahu:',
              text: 'ak máš po kliknutí na Ukončiť ťah stále viac ako 6 kariet, vyberieš prebytočné karty na odhodenie.',
            },
            {
              bold: 'Prechod do ďalšej noci:',
              text: 'vyložené karty na stole sa po noci zmažú, ale karty v ruke ti zostávajú (+2 nové na štarte ďalšej noci).',
            },
          ],
        },
        {
          id: 'key-lock',
          tag: '3 / 6 • DVERE',
          title: 'Kľúč, Topánka & Pretrvávanie zámku',
          summary:
            'Dvere začínajú v 1. noci zamknuté a ich stav pretrváva medzi nocami – po úspešnom vykopnutí Topánkou sa však pre ďalšiu noc automaticky znova zamknú!',
          bullets: [
            {
              bold: 'Začiatok hry:',
              text: 'v 1. noci sú dvere vždy zamknuté.',
            },
            {
              bold: 'Pretrvávanie zámku:',
              text: 'po bežnom konci noci (Peek) zostávajú dvere tak, ako ich nastavil Kľúč. Po úspešnom Kick Out (Topánka) sa však pre ďalšiu noc automaticky znova zamknú.',
            },
            {
              bold: 'Tajné ovládanie & Topánka:',
              text: 'Kľúčom tajne nastavíš stav (ostatní vidia len použitie Kľúča). Topánka vykopne súpera (−2 Prázdno / −4 Príšera) len pri odomknutých dverách — pri zamknutých sa zničí!',
            },
          ],
        },
        {
          id: 'crafting',
          tag: '4 / 6 • PREDMETY',
          title: 'Výroba kliknutím na predmet',
          summary:
            'Raz za ťah (mimo 2 kartových akcií) klikni priamo na dostupný predmet na ploche a odhoď 4 karty výhradne z tajnej ruky.',
          note: 'Pozor: vyrábať sa dá len zo 4 kariet v tajnej ruke (max 2 žolíky Universal). Karty na stole ani Spy/Steal/Rotation sa nedajú použiť.',
        },
        {
          id: 'spy-steal',
          tag: '5 / 6 • ŠPECIÁLY',
          title: 'Steal Blind, Spy (2×) & Rotation',
          summary:
            'Špeciálne karty nemajú nikdy 0 bodov! Zahraj ich efekt (odhodia sa), alebo ich potiahni na Stôl pre isté body.',
        },
        {
          id: 'tie-break',
          tag: '6 / 6 • REMÍZA',
          title: 'Remíza na stole = Plné poškodenie',
          summary:
            'Do vyhodnotenia noci sa rátajú len karty vyložené na stole. Ak viacerí remizujú na najnižšom skóre, trest dostane každý naplno!',
          bullets: [
            {
              bold: 'Počítajú sa len karty na stole:',
              text: 'body v tajnej ruke sa pri Peeku nepočítajú (prázdny stôl = 0 b.).',
            },
            {
              bold: 'Remíza na najnižšom skóre:',
              text: 'k oknu idú všetci remizujúci naraz (okrem hráčov s Barikádou).',
            },
            {
              bold: 'Žiadne delenie poškodenia:',
              text: 'každý remizujúci hráč utŕži plný trest (−1 pri prázdnej ulici, −4 pri Príšere), pokiaľ ho neochráni vlastná Baterka.',
            },
          ],
        },
      ],
    },
  },
  en: {
    lang: {
      label: 'Language',
      sk: 'SK',
      en: 'EN',
      switchTitle: 'Switch language (SK / EN)',
    },
    common: {
      close: 'Close',
      cancel: 'Cancel',
      back: '← Back',
      menu: '← Menu',
      pointsShort: 'pts',
      you: 'you',
      youCap: 'YOU',
      host: 'HOST',
      aiBot: 'AI BOT',
      online: 'online',
      offline: 'offline',
      playerNum: (n) => `Player ${n}`,
      aiBotNum: (n) => `AI Bot ${n}`,
      opponentFallback: 'Opponent',
      playerFallback: 'Player',
      cardsWord: (n) => (n === 1 ? 'card' : 'cards'),
      opponentsWord: (n) => (n === 1 ? '1 opponent' : `${n} opponents`),
      eliminated: 'OUT',
      rotateHint: 'Rotate your phone to landscape for the best experience',
      rotateClose: 'Dismiss notice',
      appVersionLabel: 'App version',
    },
    roles: {
      player: 'The Detective',
      detective: 'The Inspector',
      widow: 'The Widow',
      priest: 'The Priest',
      guard: 'The Guard',
    },
    colors: {
      blue: 'blue',
      red: 'red',
      green: 'green',
      yellow: 'yellow',
    },
    specials: {
      rotation: {
        name: 'Rotation',
        desc: '4 pts. Play effect (discarded): reshuffles the Window deck and invalidates all peeks — or place on your table for a safe 4 pts. Cannot be used in recipes.',
      },
      steal: {
        name: 'Steal Blind',
        desc: '4 pts. Play effect (discarded): pick an opponent and 1 other card from your hand to swap it for 1 random (blind) card from their hand (requires at least 1 other card in hand). Or place on your table for a safe 4 pts. Cannot be used in recipes.',
      },
      spy: {
        name: 'Spy',
        desc: '2 pts. Play effect (discarded): secretly view an opponent’s entire hand — or place on your table for a safe 2 pts. Cannot be used in recipes.',
      },
      universal: {
        name: 'Universal',
        desc: '5 pts (highest card in the game). Wildcard for crafting (max 2 per set of 4), only while in your secret hand — once on the table, it cannot be crafted with.',
      },
    },
    items: {
      flashlight: {
        name: 'Flashlight',
        recipe: '4 blue',
        desc: 'Passive. If the window is empty, Peek and Kick Out cost you 0 Sanity.',
      },
      key: {
        name: 'Key',
        recipe: '4 matching numbers',
        desc: 'On your turn, lock or unlock the door (state persists across nights, except after a successful Boot Kick Out which re-locks it for the next night). Only you see the new state.',
      },
      boot: {
        name: 'Boot',
        recipe: '4 red',
        desc: 'Kick an opponent out. Only works when the door is unlocked (breaks if locked and reveals the state). After a successful kick, the door automatically re-locks for the next night.',
      },
      axe: {
        name: 'Axe',
        recipe: '4 green',
        desc: 'Choose 1 of 2 actions: equalize all opponents’ higher Sanity down to your level, or smash and destroy one opponent’s Barricade.',
      },
      barricade: {
        name: 'Barricade',
        recipe: '4 yellow',
        desc: 'Passive. Full protection against end-of-night Peek (even the Monster) — the next lowest player goes instead. Does not block Boot and can be smashed by Axe.',
      },
    },
    window: {
      monster: 'MONSTER',
      empty: 'empty',
    },
    itemTags: {
      active: 'ACTIVE',
      passive: 'PASSIVE',
      use: 'USE',
      activeLong: 'ACTIVE ITEM',
      passiveLong: 'PASSIVE ITEM',
    },
    menu: {
      fullscreenExit: 'Exit fullscreen',
      fullscreenEnter: 'Fullscreen',
      fullscreenExitTitle: 'Exit fullscreen',
      fullscreenEnterTitle: 'Enter fullscreen',
      windowShort: 'Window',
      fullscreenShort: 'Full',
      musicOn: 'Music',
      musicOff: 'Music off',
      musicDisableTitle: 'Disable ambient music',
      musicEnableTitle: 'Enable ambient music',
      muted: 'Muted',
      sound: 'Sound',
      unmuteTitle: 'Unmute audio',
      muteTitle: 'Mute audio',
      newGame: 'New Game',
      vsAi: 'VS AI',
      createRoom: '🏠 Create Room',
      joinRoom: '🔑 Join with Code',
      tutorial: '🎓 Tutorial',
      settings: '⚙ Settings',
      rules: '? Rules',
    },
    setup: {
      title: 'NIGHT SETUP',
      playerCount: 'Players in the house',
      playersBtn: (n, rec) => `${n} players${rec ? ' (recommended)' : ''}`,
      participants: 'Participants',
      youSuffix: '(You)',
      anonNote: 'Roles are assigned randomly and secretly when the game begins.',
      enterHouse: 'Enter the House (Night 1)',
    },
    lobby: {
      roomTitle: (code) => `ROOM ${code}`,
      createTitle: 'CREATE ROOM',
      joinTitle: 'JOIN WITH CODE',
      leave: '✕ Leave',
      menu: '← Menu',
      supabaseTitle: '⚙ Supabase Connection',
      supabaseMissing: '⚠ Supabase config missing',
      hide: 'Hide',
      supabaseHelp:
        'Online multiplayer runs via Supabase Realtime (Broadcast + Presence). Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the environment, or paste them below (saved only in this browser):',
      supabaseUrlPlaceholder: 'https://your-project.supabase.co',
      supabaseKeyPlaceholder: 'Supabase Anon (public) Key',
      saveKeys: 'Save keys',
      clearKeys: 'Clear local keys',
      createTab: '🏠 Create Room',
      joinTab: '🔑 Join with Code',
      codeLabel: '4-character room code',
      anonNote: 'All players join anonymously — roles are assigned randomly at game start.',
      createBtn: 'Create online room',
      joinBtn: 'Join the house',
      editKeys: '⚙ Edit Supabase keys',
      creatingRoom: (code) => `Creating room ${code} via Supabase Realtime...`,
      joiningRoom: (code) => `Joining room ${code}...`,
      connectError: 'Failed to join the room.',
      tryAgain: 'Try again',
      mainMenu: 'Main Menu',
      hostLost: '⚠ Host disconnected or closed the room.',
      roomCodeCaption: 'ROOM CODE',
      copyCode: '📋 Copy code',
      codeCopied: 'Room code copied!',
      shareLink: '🔗 Share link',
      linkCopied: 'Invite link copied!',
      shareTitle: "Don't Peek – Game Invite",
      shareText: (code) => `Join my Don't Peek room! Code: ${code}`,
      promptCopy: 'Copy this text:',
      playersInRoom: (total) => `Players in room (${total}/5 • min 3)`,
      hostedByHost: 'controlled by Host',
      rolesAssignedNote: 'Roles and portraits are assigned randomly when the game starts.',
      fillWithBots: 'Fill empty seats with AI bots (optional)',
      noBots: 'No bots',
      addBots: (n) => `+${n} AI`,
      startError: 'Failed to start the game.',
      startGame: (total) => `Start Game (${total} players • Night 1)`,
      waitingPlayers: (total) => `Waiting for players (${total}/3 minimum)`,
      waitingHostStart: '⏳ Waiting for Host to start the game...',
    },
    game: {
      brand: "DON'T PEEK",
      night: (r) => `NIGHT ${r}`,
      doorLocked: 'Locked',
      doorUnlocked: 'Unlocked',
      doorUnknown: 'Unknown (?)',
      doorTooltip: (label) => `Street door: ${label}`,
      doorPrefix: (label) => `Door: ${label}`,
      doorShortLocked: 'Locked',
      doorShortUnlocked: 'Open',
      doorShortUnknown: 'Door ?',
      turnRoundEnd: 'Night resolution',
      turnGameOver: 'Game Over',
      turnYoursDiscard: 'YOUR TURN • DISCARD',
      turnYoursDraw: 'YOUR TURN • DRAW',
      turnYours: 'YOUR TURN',
      turnOtherDiscarding: (name) => `${name} discarding...`,
      turnOther: (name) => `Turn: ${name}`,
      onlineRoomTitle: (code, isHost) =>
        `Online room ${code} (${isHost ? 'Host' : 'Client'})`,
      roleHost: 'Host',
      roleClient: 'Client',
      quickAccessAria: 'Quick access',
      notebookTitle: 'Detective Notebook',
      newIntelAria: 'New intel',
      menuBtn: 'Menu',
      menuBtnTitle: 'Game menu, audio, tutorial, rules and settings',
      sanityTitle: (val, max) => `Sanity: ${val} / ${max}`,
      mySanityTitle: (val, max) => `Your Sanity: ${val} / ${max}`,
      oppHandTitle: 'Secret cards in hand',
      oppTableTitle: 'Total points on table',
      tableLabel: 'Table:',
      peekedTag: '👁 Peeked',
      keyTag: '🔑 Key',
      spiedTag: '🔍 Spied',
      spiedTitle: 'Hand snapshot saved in notebook',
      targetBoot: 'KICK OUT',
      targetSteal: 'SWAP CARD',
      targetAxeBarricade: '🪓 BREAK BARRICADE',
      targetSpy: 'VIEW HAND',
      deckTitle: 'Draw deck',
      deckDrawTitle: 'Draw 1 card from deck',
      deckLabel: 'Deck',
      deckDrawCta: 'Draw',
      deckLastTurn: 'Last turn!',
      discardTitle: 'Discard pile',
      marketTitle: (count) => `OPEN MARKET (${count})`,
      marketCta: 'Pick 1',
      marketEmpty: 'Market is empty',
      takeBadge: 'TAKE',
      windowAriaRotation: 'Play Rotation – reshuffle Window deck',
      windowAriaClose: 'Pull the blind back down',
      windowAriaSneak: 'Sneak Peek (−1 Sanity)',
      windowAriaIdle: 'Window with blind',
      windowBlindAlt: 'Window with blind',
      windowMonsterBanner: 'MONSTER!',
      windowEmptyBanner: 'EMPTY STREET',
      sillDeckHint: (monsters, empty) => `Window: ${monsters} Monsters / ${empty} Empty`,
      sillStale: (cardName) => `Stale: ${cardName}`,
      sillSeen: (cardName) => `👁 Seen: ${cardName}`,
      itemsShelfTitle: (count) => `AVAILABLE ITEMS (${count}/5)`,
      itemsShelfEmpty: 'No items available',
      itemCraftNow: 'CRAFT & TAKE',
      itemHasCards: 'Ready!',
      hostDisconnected: '⚠ Host disconnected or closed the room.',
      leaveRoom: 'Leave room',
      playerOffline: (name) => `⚠ Player ${name} is currently offline.`,
      aiTakeoverBtn: (name) => `🤖 Play step for ${name} (AI)`,
      drawBanner: 'pick 1 card from Market or draw blind from Deck',
      eliminatedBanner: '☠ You were eliminated. Watching until the last survivor remains...',
      limitBanner: (limit, handLen, excess, selected) =>
        `Hand limit (${limit}): You have ${handLen} cards – pick ${excess} ${TRANSLATIONS.en.common.cardsWord(excess)} to discard (selected: ${selected}/${excess}).`,
      openDiscardPicker: (selected, excess) => `🃏 Open picker (${selected}/${excess})`,
      confirmDiscard: '✓ Confirm discard',
      backToActions: '← Back to actions',
      backToActionsTitle: 'Cancel discard and return to your turn actions',
      rotationBanner: (pts) => `click the window (reshuffle) or your Table (+${pts} pts)`,
      playEffect: 'Play effect',
      bootLockedWarn:
        '⚠ Warning: Door is LOCKED – kicking will fail and destroy the Boot! (Someone must unlock it with a Key first.)',
      bootPickTarget: 'Pick an opponent above to kick out with the Boot!',
      axeBreakPickTarget: '🪓 Axe – Break Barricade: click an opponent with a Barricade to destroy it!',
      stealStep2: (targetName) => `Steal Blind (2/2): pick 1 card from your hand for ${targetName}`,
      stealNoOtherCard: (pts) => `Steal Blind: no other card to swap – place on Table (+${pts} pts)`,
      stealStep1: (pts) => `Steal Blind (1/2): pick an opponent to swap or Table (+${pts} pts)`,
      stealNoOppCards: (pts) => `Steal Blind: no opponent has cards – place on Table (+${pts} pts)`,
      spyBanner: (pts) => `Spy: pick an opponent or click your Table (+${pts} pts)`,
      backToChoice: '← Back to choice',
      craftTitle: (selected) => `Crafting (${selected}/4):`,
      craftBtn: (name, recipe) => `Craft: ${name} (${recipe})`,
      craftAlreadyTaken: (names) => `${names} was already taken tonight.`,
      craftInvalid: 'Invalid set of 4 cards.',
      hudScore: 'Points:',
      hudScoreTitle: 'Your points on the table (only these count at night end)',
      hudActions: 'Actions:',
      hudHand: 'Hand:',
      hudHandTitleOver: (excess) =>
        `You may hold over the limit during your turn – discard ${excess} when ending turn`,
      hudHandTitleOk: (limit) => `End-of-turn hand limit is ${limit} cards`,
      endTurnDiscardBtn: (excess) => `End (−${excess})`,
      endTurnBtn: 'End turn →',
      endTurnTitleOver: (excess, limit) =>
        `Ends turn and opens discard picker for ${excess} cards (limit ${limit})`,
      endTurnTitleOk: 'Ends your turn and passes play to the next player',
      discardBtnReady: (sel, req) => `✓ Discard (${sel}/${req})`,
      discardBtnOpen: (sel, req) => `Discard cards (${sel}/${req})`,
      discardBtnBackTitle: 'Cancel discard and return to your turn actions',
      discardBtnConfirmTitle: 'Confirm discarding selected cards',
      discardBtnOpenTitle: 'Open picker for excess cards',
      zoneTableLabel: (count) => `TABLE (${count})`,
      zoneHandLabel: (count) => `HAND (${count})`,
      zoneItemsLabel: (count) => `ITEMS (${count})`,
      dropHere: 'Drop here',
      emptyHand: 'Empty hand',
      discardBadge: 'DISCARD',
      stealBadge: 'STEAL',
      myRoleTitle: (name) => `Your role: ${name}`,
      myHandRatioTitle: 'Cards in hand / limit',
      myActionsTitle: 'Card actions',
      myTablePointsTitle: 'Table points',
      gameMenuTitle: 'GAME MENU',
      gameMenuCloseAria: 'Close menu',
      soundOn: '🔊 Sound: On',
      soundMuted: '🔇 Sound: Muted',
      musicEnabledLabel: '🎵 Music: On',
      musicDisabledLabel: '🎶 Music: Off',
      musicVolumeLabel: (pct) => `Music & rain: ${pct}%`,
      notebookBtn: '📓 Detective Notebook',
      logBtn: '📜 Night Log',
      tutorialBtn: '🎓 Tutorial',
      rulesBtn: '? Rules',
      settingsBtn: '⚙ Settings',
      fullscreenBtnOff: '⛶ Fullscreen',
      fullscreenBtnOn: '🗗 Windowed',
      leaveGameOnline: 'Leave room',
      leaveGameLocal: 'Back to Main Menu',
      spyModalTitle: (targetName) => `🔍 SECRET HAND: ${targetName}`,
      spyModalNote: 'Snapshot saved to your Detective Notebook.',
      spyModalEmpty: 'Opponent has an empty hand.',
      spyModalConfirm: 'Remember',
      mpWaiting: (ready, total) => `✓ Waiting for others (${ready}/${total})...`,
      mpReadyBtn: (nextRound, ready, total) =>
        `Ready for Night ${nextRound} (${ready}/${total})`,
      mpForceStart: (nextRound) => `Start Night ${nextRound} now`,
      toastDrawFirst: 'First draw 1 card from Market or blind from the Deck.',
      toastNoActions: 'You already used both card actions this turn.',
      toastSneakAtOne: 'Sneak Peek is forbidden at 1 Sanity.',
      toastAlreadyPeeked: 'You already peeked through the blind this turn.',
      toastSpecialInRecipe:
        'Special cards (Rotation, Steal Blind, Spy) cannot be used in recipes.',
      calloutSneak: 'RUSTLE... (Sneak Peek)',
      calloutRotation: 'ROTATION!',
      calloutSteal: 'BLIND SWAP!',
      calloutCrafted: (item) => `CRAFTED: ${item.toUpperCase()}!`,
      calloutKey: 'CLICK!',
      calloutLocked: 'LOCKED!',
      calloutAxe: (level) => `AXE! SANITY → ${level}`,
      calloutBarricadeBroken: (name) => `BARRICADE SMASHED! (${name})`,
      monsterAlt: 'Monster behind the window',
      monsterThumbAlt: 'Monster',
    },
    peek: {
      kickTag: (round) => `KICK OUT • NIGHT ${round}`,
      nightEndTag: (round) => `END OF NIGHT ${round}`,
      headlineKick: (kicker, victim) => `${kicker} kicked ${victim} out!`,
      headlineTie: (score, victims) =>
        `Tie (${score ?? 0} pts)! ${victims} go to the window...`,
      headlineSingle: (victim, score) =>
        `${victim} has the lowest score${score !== null ? ` (${score} pts)` : ''} and goes to the window...`,
      barricadeSaved: (names) => `Barricade protected: ${names}`,
      flashlightSaved: (names) => `Flashlight protected: ${names}`,
      monsterTitle: 'MONSTER!',
      emptyTitle: 'EMPTY STREET',
      penaltySanity: (loss) => `−${loss} Sanity`,
      clickForSummary: 'Click for summary',
      pullBlind: 'Raise the blind',
      ariaReveal: 'Click the blind to raise it',
      ariaSummary: 'Continue to night summary',
      blindAlt: 'Pulled-down window blind',
      windowCardTag: (round) => `WINDOW CARD • NIGHT ${round}`,
      kickedLabel: 'Kicked out:',
      tieAtWindowLabel: 'Tie at window:',
      atWindowLabel: 'At window:',
      summaryTitle: (round) => `NIGHT ${round} SUMMARY – POINTS & DAMAGE`,
      colPlayer: 'Player',
      colPoints: 'Pts',
      colDamage: 'Damage',
      colSanity: 'Sanity',
      tagTie: 'TIE',
      tagKicked: 'KICKED',
      tagWindow: 'WINDOW',
      tagBarricade: 'BARRICADE',
      tagFlashlight: 'FLASHLIGHT',
      eliminatedEarlier: 'Out earlier',
      dmgValue: (dmg) => `−${dmg} Sanity`,
      dmgFlashlight: '0 (Flashlight)',
      dmgBarricade: '0 (Barricade)',
      dmgNone: 'No loss',
      elimOne: (names) => `☠ ${names} lost their mind and is eliminated!`,
      elimMany: (names) => `☠ ${names} lost their minds and are eliminated!`,
      resetNote: 'Table cards and items are cleared. Cards in hand stay for the next night.',
      showWinner: 'Show winner',
      continueNight: (nextRound) => `Continue to Night ${nextRound}`,
      outcomeTieMonster: (score, victims, loss) =>
        `Tie at lowest score (${score ?? 0} pts)! ${victims} saw the MONSTER — each loses a full −${loss} Sanity!`,
      outcomeTieMixed: (score, damaged, loss, saved) =>
        `Tie (${score ?? 0} pts): ${damaged} lost −${loss} Sanity; ${saved} saved by Flashlight (0).`,
      outcomeTieEmpty: (score, damaged, loss) =>
        `Tie (${score ?? 0} pts): Dark rain wore down their nerves. ${damaged} — each lost −${loss} Sanity.`,
      outcomeTieAllSaved: (score) =>
        `Tie (${score ?? 0} pts): Everyone saved by Flashlight – 0 Sanity lost!`,
      outcomeSingleMonster: (victim, loss) => `${victim} lost −${loss} Sanity!`,
      outcomeSingleSaved: (victim) =>
        `${victim} shone the Flashlight into the dark – 0 Sanity lost!`,
      outcomeSingleEmpty: (victim, loss) =>
        `Dark rain wore down their nerves. ${victim} lost −${loss} Sanity.`,
    },
    rules: {
      title: "RULES – DON'T PEEK",
      goalTitle: 'Objective',
      goalText:
        'Everyone starts with 7 Sanity and a random secret role. Drop to 0 and you are eliminated. Last survivor wins.',
      turnTitle: 'Turn Flow',
      turnItems: [
        {
          bold: 'Draw (1 card):',
          text: 'take 1 of 3 visible cards from the Market (immediately refilled) or draw 1 blind from the deck.',
        },
        {
          bold: 'Card actions (max 2):',
          text: 'drag a card onto your Table (or click card → click Table) to protect its points from Steal Blind, or play a special card’s effect (discarded).',
        },
        {
          bold: 'Sneak Peek (−1 Sanity, max 1×/turn):',
          text: 'click the window blind directly (candle −1 icon) to secretly see outside. Forbidden at 1 Sanity.',
        },
        {
          bold: 'Craft item (max 1×/turn):',
          text: 'click an available item on the board and discard 4 cards from your secret hand only (numbers 1–4 and max 2 Universal; no Rotation/Steal/Spy). Free action.',
        },
        {
          bold: 'Hand limit is 6:',
          text: 'you may hold more during your turn; discard excess only when ending your turn.',
        },
      ],
      endTitle: 'Night End & Penalties',
      endItems: [
        {
          bold: 'Deck empty → Peek:',
          text: 'the player with the lowest points on the Table (hand doesn’t count) peeks. On a tie, all tied players face the window and each takes full damage. Empty = −1 (Flashlight = 0), Monster = −4.',
        },
        {
          bold: 'Boot (Kick Out):',
          text: 'door starts locked on Night 1 and persists across nights — except after a successful kick, which auto re-locks it for the next night. Boot breaks if locked. If unlocked, the victim immediately faces the window (Empty = −2, Flashlight = 0, Monster = −4) and the night ends.',
        },
        {
          bold: 'Night reset:',
          text: 'table cards and items clear and all 5 items return to the board. Hand cards remain (max 6) + 2 new cards at next night start.',
        },
      ],
      monsterBoxTitle: 'Monster Card Behind the Window (2× in Window deck)',
      monsterBoxText:
        'Deals −4 Sanity on both Peek and Kick Out. Flashlight does not block it! Window deck starts 2 Monsters / 4 Empty (Night 2: 2/3, Night 3+: 2/2).',
      deckTitle: 'Deck Composition (46 cards)',
      deckText:
        '32 number cards (4 colors × values 1–4 × 2 copies) + 14 specials: 4× Rotation (4 pts), 4× Steal Blind (4 pts), 2× Spy (2 pts), 4× Universal (5 pts).',
      itemsTitle: 'Items (shared board – 1 each per night)',
      specialsTitle: 'Special Cards (2–5 pts – never zero!)',
      specialsIntro:
        'Play for its effect (discarded), or place on your Table for safe points. Rotation, Steal Blind and Spy cannot be crafted with; Universal is wild only in your secret hand.',
    },
    settings: {
      title: 'SETTINGS',
      muteAll: 'Mute all sound and music',
      musicToggle: 'Ambient music and rain background',
      ambientVol: (pct) => `Music & rain volume (${pct}%)`,
      sfxVol: (pct) => `SFX volume (${pct}%)`,
      disableJumpscare: 'Disable Monster jump-scare effects (softer audio, no shake)',
      botSpeed: 'Bot speed',
      speedSlow: 'Slow',
      speedNormal: 'Normal',
      speedFast: 'Fast',
    },
    notebook: {
      title: (round) => `DETECTIVE NOTEBOOK – NIGHT ${round}`,
      windowLabel: 'Window (your Sneak Peek):',
      windowNone: 'You have not peeked yet.',
      staleBadge: ' STALE (Rotation)',
      doorLabel: 'Door state:',
      peekersLabel: 'Peeked tonight:',
      keyUsersLabel: 'Used the Key:',
      nobody: 'Nobody',
      spyTitle: 'Hand Snapshots (Spy)',
      spyNone: 'You have not spied on anyone yet.',
      spyMeta: (round, turn) => `(Night ${round}, turn ${turn}):`,
      emptyHand: 'empty hand',
    },
    keyModal: {
      title: 'USE KEY',
      desc: 'Only you will know how you set the door. Others only see that you used the Key.',
      unlock: '🔓 Unlock door',
      lock: '🔒 Lock door',
    },
    axeModal: {
      title: '🪓 USE AXE',
      desc: 'Pick exactly one of these two actions. The Axe is consumed after use.',
      equalizeTitle: '⚖ Equalize Sanity',
      equalizeSome: (count, level) =>
        `Lowers ${TRANSLATIONS.en.common.opponentsWord(count)} down to your Sanity (${level}).`,
      equalizeNone: (level) => `No one has higher Sanity than ${level} (no change).`,
      breakTitle: '🪵 Break Barricade',
      breakSome: (names) => `Pick a target (${names}) and destroy their Barricade for the night.`,
      breakNone: 'Nobody has a Barricade on the table.',
      breakNoneTooltip: 'Nobody has a Barricade on the table',
      breakSomeTooltip: (names) => `Pick an opponent and smash their Barricade (${names})`,
    },
    discardModal: {
      aria: 'Discard excess cards',
      title: '🃏 DISCARD EXCESS',
      peekTable: '👁 Peek table',
      peekTableTitle: 'Temporarily hide modal to view the table',
      lead: (handLen, limit, req) =>
        `You hold ${handLen} cards (end-of-turn limit is ${limit}). Pick exactly ${req} ${TRANSLATIONS.en.common.cardsWord(req)} to discard.`,
      selected: (sel, req) => `Selected: ${sel} / ${req}`,
      kept: (kept, limit) => `Keeping: ${kept} / ${limit}`,
      handPoints: (pts) => `Hand points: ${pts} pts`,
      sending: 'Sending...',
      pickMore: (rem) => `Pick ${rem} more ${TRANSLATIONS.en.common.cardsWord(rem)}`,
      confirmBtn: (req) => `✓ Discard (${req}) & end turn`,
      backToActions: '← Back to actions',
      backToActionsTitle: 'Cancel discard and return to your turn actions',
    },
    gameOver: {
      tag: (rounds) => `GAME OVER • ${rounds} NIGHTS`,
      wonTitle: 'YOU SURVIVED THE NIGHT!',
      lostTitle: 'THE MONSTER CLAIMED ITS TOLL',
      winnerLabel: 'Winner',
      sanityLeft: (sanity, max) => `Remaining Sanity: ${sanity} / ${max}`,
      noSurvivor: 'No one survived — everyone lost their mind at once.',
      aliveSanity: (sanity) => `Sanity ${sanity}`,
      dead: '☠ Eliminated',
      waitingHost: '⏳ Waiting for Host to start a new game or return to lobby...',
      playAgain: 'Play Again',
      backToLobby: 'Back to Lobby',
      mainMenu: 'Main Menu',
    },
    itemDetail: {
      recipe: (r) => `Recipe: ${r}`,
      craftBtn: '🛠 Craft (select 4 cards)',
    },
    logModal: {
      title: (round) => `📜 NIGHT ${round} LOG`,
      empty: 'No events yet.',
    },
    tutorial: {
      aria: 'Game tutorial',
      closeAria: 'Close tutorial',
      stepsAria: 'Tutorial steps',
      prev: '← Previous',
      next: 'Next →',
      startGame: '▶ Start Game',
      gotIt: '✓ Got it, close',
      clickPeekTitle: 'Click to preview Sneak Peek',
      blindRevealed: 'MONSTER (−4)',
      blindClosedTop: 'Click window',
      blindClosedBot: '🕯 −1 Sneak Peek',
      actionsPill: '⚡ Card actions: 2 / turn',
      handPill: '🃏 Hand: 8 / 6 → Discard 2',
      discardBadge: 'DISCARD',
      jokerBadge: 'WILD',
      doorLocked: '🔒 LOCKED',
      doorUnlocked: '🔓 UNLOCKED',
      doorClickHint: 'Click to test Key',
      tieRowA: 'Player 1',
      tieRowB: 'Player 2',
      tieRowC: 'Player 3',
      tieTablePts: (pts) => `Table: ${pts} pts`,
      tieFullHit: '−4 Sanity (full damage!)',
      tieSafe: '✓ Safe',
      steps: [
        {
          id: 'night-peek',
          tag: '1 / 6 • BASICS',
          title: 'Deck, Window & Sneak Peek',
          summary:
            'Everyone starts with 7 Sanity and a random anonymous role. When the night deck runs out, the player with the lowest points on the Table faces the window.',
          bullets: [
            {
              bold: 'Draw at start of turn:',
              text: 'take 1 card from the open Market (3 cards) or draw blind from the deck (46 cards total).',
            },
            {
              bold: 'Direct table placement:',
              text: 'drag a card straight onto your Table, or click card → click Table. No confirmation popup!',
            },
            {
              bold: 'Sneak Peek (−1 Sanity, 1×/turn):',
              text: 'click the window blind directly (candle −1 icon) to peek secretly. Forbidden at 1 Sanity.',
            },
          ],
        },
        {
          id: 'hand-limit',
          tag: '2 / 6 • HAND & TURN',
          title: 'Hand Limit (6) & Discard',
          summary:
            'During your turn you may hold more than 6 cards. When ending your turn, discard excess cards back down to 6.',
          bullets: [
            {
              bold: 'Freedom during your turn:',
              text: 'even with 7–9 cards in hand, you can craft an item or take up to 2 card actions first.',
            },
            {
              bold: 'Discard when ending turn:',
              text: 'clicking End Turn with more than 6 cards opens the discard picker for the excess.',
            },
            {
              bold: 'Next night carryover:',
              text: 'cards on the Table clear after each night, while cards in your hand stay (+2 new at next night start).',
            },
          ],
        },
        {
          id: 'key-lock',
          tag: '3 / 6 • DOORS',
          title: 'Key, Boot & Door Persistence',
          summary:
            'Doors start locked on Night 1 and persist across nights — except after a successful Boot Kick Out, which auto re-locks them for the next night!',
          bullets: [
            {
              bold: 'Start of game:',
              text: 'on Night 1 the door is always locked.',
            },
            {
              bold: 'Door persistence:',
              text: 'after a normal Peek end, the door keeps whatever state the Key set. After a successful Kick Out (Boot), it automatically re-locks for the next night.',
            },
            {
              bold: 'Secret control & Boot:',
              text: 'the Key secretly sets the state (others only see you used it). Boot kicks out an opponent (−2 Empty / −4 Monster) only when unlocked — it breaks if locked!',
            },
          ],
        },
        {
          id: 'crafting',
          tag: '4 / 6 • ITEMS',
          title: 'Click Available Items to Craft',
          summary:
            'Once per turn (free action, outside your 2 card actions), click an available item on the board and discard 4 cards from your secret hand only.',
          note: 'Note: crafting only uses 4 cards in your secret hand (max 2 Universal wildcards). Table cards and Spy/Steal/Rotation cannot be used.',
        },
        {
          id: 'spy-steal',
          tag: '5 / 6 • SPECIALS',
          title: 'Steal Blind, Spy (2×) & Rotation',
          summary:
            'Special cards are never worth 0! Play their effect (discarded), or drag them to your Table for safe points.',
        },
        {
          id: 'tie-break',
          tag: '6 / 6 • TIES',
          title: 'Tie on Table = Full Damage',
          summary:
            'Only cards on the Table count at night end. If players tie at the lowest score, everyone tied takes full damage!',
          bullets: [
            {
              bold: 'Table-only scoring:',
              text: 'cards kept in your secret hand do not count for Peek (empty Table = 0 pts).',
            },
            {
              bold: 'Lowest-score tie:',
              text: 'all tied players go to the window together (except those with a Barricade).',
            },
            {
              bold: 'No split damage:',
              text: 'each tied player suffers full damage (−1 Empty, −4 Monster) unless saved by their own Flashlight.',
            },
          ],
        },
      ],
    },
  },
};

const SK_TO_EN_ERRORS: Record<string, string> = {
  'Teraz sa nedá vyrobiť predmet.': 'You cannot craft an item right now.',
  'Neplatný aktívny hráč.': 'Invalid active player.',
  'V tomto ťahu si už vyrobil predmet.': 'You already crafted an item this turn.',
  'Na výrobu predmetu treba presne 4 rôzne karty z ruky.': 'Crafting requires exactly 4 distinct cards from your hand.',
  'Predmety sa dajú vyrábať výhradne z kariet v tajnej ruke – karty na stole sa nedajú použiť.':
    'Items can only be crafted from your secret hand — table cards cannot be used.',
  'Jedna z vybraných kariet nie je v tvojej tajnej ruke.': 'One of the selected cards is not in your hand.',
  'Špeciálne karty (Rotation, Steal Blind, Spy) sa nedajú použiť v žiadnom recepte.':
    'Special cards (Rotation, Steal Blind, Spy) cannot be used in any recipe.',
  'Tieto karty netvoria platný recept pre vybraný predmet.': 'These cards do not form a valid recipe for that item.',
  'Momentálne nie si na ťahu.': 'It is not your turn right now.',
  'Tento hráč nemôže vykonať akciu.': 'This player cannot act.',
  'Hra už skončila.': 'The game has already ended.',
  'Najprv si musíš dobrať 1 kartu z otvorenej ponuky alebo naslepo z balíčka.':
    'First draw 1 card from Market or blind from the Deck.',
  'Neplatný zoznam kariet na odhodenie.': 'Invalid discard list.',
  'Vybrané karty na odhodenie sa nesmú opakovať.': 'Selected discard cards must be unique.',
  'Jedna z vybraných kariet nie je v tvojej ruke.': 'One of the selected cards is not in your hand.',
  'Teraz sa táto akcia nedá vykonať.': 'This action cannot be performed right now.',
  'V tomto ťahu si už kartu dobral.': 'You already drew a card this turn.',
  'Vyčerpal si limit 2 kartových akcií v tomto ťahu.': 'You already used both card actions this turn.',
  'Nemáš túto kartu Rotation v ruke.': 'You do not have that Rotation card in hand.',
  'Nemáš túto kartu Steal Blind v ruke.': 'You do not have that Steal Blind card in hand.',
  'Na zahranie Steal Blind musíš mať v ruke aspoň 1 ďalšiu kartu na výmenu.':
    'Steal Blind requires at least 1 other card in your hand to swap.',
  'Musíš vybrať inú kartu z ruky na výmenu (nie samotný Steal Blind).':
    'Pick a different card from your hand to swap (not Steal Blind itself).',
  'Vybraná karta na výmenu nie je v tvojej ruke.': 'The chosen swap card is not in your hand.',
  'Neplatný cieľ.': 'Invalid target.',
  'Súper nemá žiadne karty v ruke.': 'Opponent has no cards in hand.',
  'Supabase nie je nakonfigurovaný. Doplň URL a Anon Key.':
    'Supabase is not configured. Add URL and Anon Key.',
  'Nepodarilo sa pripojiť do miestnosti.': 'Failed to join the room.',
  'Nepodarilo sa spustiť hru.': 'Failed to start the game.',
};

export function translateError(message: string, lang: Language): string {
  if (lang === 'sk') return message;
  return SK_TO_EN_ERRORS[message] ?? message;
}
