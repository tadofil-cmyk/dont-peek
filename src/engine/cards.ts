import type { Card, Color, ItemType, NumberCard, SpecialKind, WindowCard } from './types';

export const COLORS: Color[] = ['blue', 'red', 'green', 'yellow'];

export const COLOR_NAME: Record<Color, string> = {
  blue: 'modrá',
  red: 'červená',
  green: 'zelená',
  yellow: 'žltá',
};

export const SPECIAL_NAME: Record<SpecialKind, string> = {
  rotation: 'Rotation',
  steal: 'Steal Blind',
  spy: 'Spy',
  universal: 'Universal',
};

export const SPECIAL_COUNTS: Record<SpecialKind, number> = {
  rotation: 4,
  steal: 4,
  spy: 2,
  universal: 4,
};

export const SPECIAL_POINTS: Record<SpecialKind, number> = {
  rotation: 4,
  steal: 4,
  spy: 2,
  universal: 5,
};

export const SPECIAL_DESC: Record<SpecialKind, string> = {
  rotation:
    '4 body. Zahraj efekt (odhodí sa): zamieša balíček Okna a zneplatní všetky nakuknutia – alebo vylož na stôl pre isté 4 body. Nedá sa použiť v žiadnom recepte.',
  steal:
    '4 body. Zahraj efekt (odhodí sa): vyber súpera a 1 inú kartu zo svojej ruky – vymeníš ju za 1 náhodnú (slepú) kartu z jeho ruky (vyžaduje aspoň 1 ďalšiu kartu v ruke). Alebo vylož na stôl pre isté 4 body. Nedá sa použiť v žiadnom recepte.',
  spy:
    '2 body. Zahraj efekt (odhodí sa): tajne si pozri celú ruku súpera – alebo vylož na stôl pre isté 2 body. Nedá sa použiť v žiadnom recepte.',
  universal:
    '5 bodov (najvyššia karta v hre). Žolík pri výrobe predmetu (max 2 v štvorici), len kým je v tajnej ruke – po vyložení na stôl sa už na výrobu nedá použiť.',
};

export const ALL_ITEMS: ItemType[] = ['flashlight', 'key', 'boot', 'axe', 'barricade'];

export const ITEM_NAME: Record<ItemType, string> = {
  flashlight: 'Baterka',
  key: 'Kľúč',
  boot: 'Topánka',
  axe: 'Sekera',
  barricade: 'Barikáda',
};

export const ITEM_RECIPE: Record<ItemType, string> = {
  flashlight: '4 modré',
  key: '4 rovnaké čísla',
  boot: '4 červené',
  axe: '4 zelené',
  barricade: '4 žlté',
};

export const ITEM_DESC: Record<ItemType, string> = {
  flashlight: 'Pasívna. Ak je za oknom prázdno, Peek ani Kick Out ťa nestojí žiadnu Sanity.',
  key: 'Na svojom ťahu odomkni alebo zamkni dvere (stav pretrváva medzi nocami, okrem úspešného vykopnutia Topánkou, po ktorom sa dvere pre ďalšiu noc znova zamknú). Nový stav vidíš len ty.',
  boot: 'Vykopni súpera von. Funguje len pri odomknutých dverách (pri zamknutých sa zničí a stav dverí sa odhalí). Po úspešnom vykopnutí sa dvere pre ďalšiu noc automaticky znova zamknú.',
  axe: 'Vyber si 1 z 2 akcií: zrovnať Sanity všetkých ostatných na tvoju úroveň, alebo rozbiť a zničiť Barikádu vybranému súperovi.',
  barricade:
    'Pasívna. Plná ochrana pred Peekom na konci noci (aj pred Príšerou) – k oknu ide ďalší najnižší. Nechráni pred Topánkou a dá sa rozbiť Sekerou.',
};

export const ITEM_ACTIVE: Record<ItemType, boolean> = {
  flashlight: false,
  key: true,
  boot: true,
  axe: true,
  barricade: false,
};

export const COLOR_ITEM: Record<Color, ItemType> = {
  blue: 'flashlight',
  red: 'boot',
  green: 'axe',
  yellow: 'barricade',
};

export const WINDOW_NAME: Record<WindowCard, string> = {
  monster: 'PRÍŠERA',
  empty: 'prázdno',
};

export function createDeck(): Card[] {
  const cards: Card[] = [];
  let n = 0;
  for (const color of COLORS) {
    for (let value = 1; value <= 4; value++) {
      for (let copy = 0; copy < 2; copy++) {
        cards.push({ id: `c${n++}`, kind: 'number', color, value });
      }
    }
  }
  const specials: SpecialKind[] = ['rotation', 'steal', 'spy', 'universal'];
  for (const kind of specials) {
    const count = SPECIAL_COUNTS[kind];
    for (let copy = 0; copy < count; copy++) {
      cards.push({ id: `c${n++}`, kind });
    }
  }
  return cards;
}

export function isNumber(card: Card): card is NumberCard {
  return card.kind === 'number';
}

/** Do receptov patria výhradne bežné farebné karty (1–4) a žolíky Universal. */
export function isCraftableCard(card: Card): boolean {
  return isNumber(card) || card.kind === 'universal';
}

export function cardPoints(card: Card): number {
  return isNumber(card) ? card.value : SPECIAL_POINTS[card.kind];
}

export function sumPoints(cards: Card[]): number {
  return cards.reduce((acc, c) => acc + cardPoints(c), 0);
}

export function cardLabel(card: Card): string {
  return isNumber(card) ? `${COLOR_NAME[card.color]} ${card.value}` : SPECIAL_NAME[card.kind];
}

/**
 * Ktoré predmety sa dajú vyrobiť z presne týchto 4 kariet.
 * Špeciálne karty (Rotation, Steal Blind, Spy) sa do žiadneho receptu nepočítajú (ani ako čísla pre Kľúč).
 */
export function validRecipes(cards: Card[], maxUniversals: number): ItemType[] {
  if (cards.length !== 4) return [];
  if (!cards.every(isCraftableCard)) return [];
  const universals = cards.filter((c) => c.kind === 'universal').length;
  if (universals > maxUniversals) return [];
  const nums = cards.filter(isNumber);
  if (nums.length === 0) return [];
  const result: ItemType[] = [];
  const color = nums[0].color;
  if (nums.every((c) => c.color === color)) result.push(COLOR_ITEM[color]);
  const value = nums[0].value;
  if (nums.every((c) => c.value === value)) result.push('key');
  return result;
}

/** Ktoré dostupné predmety sa dajú vyrobiť výhradne z daných kariet v tajnej ruke. */
export function getCraftableItems(
  hand: Card[],
  maxUniversals: number,
  availableItems: ItemType[],
): Set<ItemType> {
  const ready = new Set<ItemType>();
  const unis = hand.filter((c) => c.kind === 'universal').length;
  const nums = hand.filter(isNumber);
  const maxU = Math.min(unis, maxUniversals);

  for (const color of COLORS) {
    const item = COLOR_ITEM[color];
    if (!availableItems.includes(item)) continue;
    const count = nums.filter((n) => n.color === color).length;
    if (count > 0 && count + maxU >= 4) {
      ready.add(item);
    }
  }
  if (availableItems.includes('key')) {
    for (let value = 1; value <= 4; value++) {
      const count = nums.filter((n) => n.value === value).length;
      if (count > 0 && count + maxU >= 4) {
        ready.add('key');
        break;
      }
    }
  }
  return ready;
}

/**
 * Predvyberie predvolenú štvoricu kariet z ruky pre výrobu daného predmetu.
 * Uprednostňuje najnižšie číselné karty a chýbajúce dopĺňa žolíkmi Universal (max `maxUniversals`).
 */
export function findDefaultCraftIds(
  hand: Card[],
  item: ItemType,
  maxUniversals: number,
): string[] {
  const universals = hand.filter((c) => c.kind === 'universal');
  const maxU = Math.min(universals.length, maxUniversals);
  const nums = hand.filter(isNumber);

  if (item === 'key') {
    let bestValue: number | null = null;
    let bestMatches: NumberCard[] = [];
    for (let value = 1; value <= 4; value++) {
      const matches = nums.filter((n) => n.value === value);
      if (matches.length > 0 && matches.length + maxU >= 4) {
        if (matches.length > bestMatches.length) {
          bestValue = value;
          bestMatches = matches;
        }
      }
    }
    if (bestValue === null) return [];
    const chosenNums = bestMatches.slice(0, 4);
    const neededU = Math.max(0, 4 - chosenNums.length);
    return [...chosenNums.map((c) => c.id), ...universals.slice(0, neededU).map((c) => c.id)];
  }

  const color = COLORS.find((c) => COLOR_ITEM[c] === item);
  if (!color) return [];
  const matches = nums.filter((n) => n.color === color).sort((a, b) => a.value - b.value);
  if (matches.length === 0 || matches.length + maxU < 4) return [];
  const chosenNums = matches.slice(0, 4);
  const neededU = Math.max(0, 4 - chosenNums.length);
  return [...chosenNums.map((c) => c.id), ...universals.slice(0, neededU).map((c) => c.id)];
}
