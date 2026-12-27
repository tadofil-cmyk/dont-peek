import { cardPoints, COLOR_ITEM, COLORS, isNumber, sumPoints, validRecipes } from '../engine/cards';
import type { Action, Card, ItemType, NumberCard } from '../engine/types';
import type { PlayerView, PublicPlayerView } from '../engine/view';

interface CraftOption {
  cardIds: string[];
  item: ItemType;
  pointCost: number;
}

/** Skóre hráča na konci kola tvoria výhradne vyložené karty na stole. */
function estimatePlayerScore(_view: PlayerView, p: PublicPlayerView): number {
  return sumPoints(p.table);
}

function findBestCraftOption(
  hand: Card[],
  maxUniversals: number,
  availableItems: ItemType[],
): CraftOption[] {
  const universals = hand.filter((c) => c.kind === 'universal');
  const numbers = hand.filter(isNumber);
  const options: CraftOption[] = [];

  const pickCheapest = (pool: NumberCard[], item: ItemType) => {
    if (!availableItems.includes(item)) return;
    const sorted = [...pool].sort((a, b) => a.value - b.value);
    let best: CraftOption | null = null;
    for (let u = 0; u <= Math.min(maxUniversals, universals.length); u++) {
      const need = 4 - u;
      if (need <= 0 || sorted.length < need) continue;
      const chosen: Card[] = [...sorted.slice(0, need), ...universals.slice(0, u)];
      if (validRecipes(chosen, maxUniversals).includes(item)) {
        const cost = sumPoints(chosen);
        if (!best || cost < best.pointCost) {
          best = {
            cardIds: chosen.map((c) => c.id),
            item,
            pointCost: cost,
          };
        }
      }
    }
    if (best) options.push(best);
  };

  for (const color of COLORS) {
    pickCheapest(
      numbers.filter((c) => c.color === color),
      COLOR_ITEM[color],
    );
  }
  for (let val = 1; val <= 4; val++) {
    pickCheapest(
      numbers.filter((c) => c.value === val),
      'key',
    );
  }
  return options;
}

function pickBestTargetForKick(view: PlayerView, opponents: PublicPlayerView[]): PublicPlayerView {
  return [...opponents].sort((a, b) => {
    // Preferuj súpera bez baterky (ak nevieme, že je príšera), s najvyššou Sanity
    const knowMonster = view.knowledge.window && !view.knowledge.window.stale && view.knowledge.window.card === 'monster';
    if (!knowMonster) {
      const aFlash = a.items.some((i) => i.type === 'flashlight') ? 1 : 0;
      const bFlash = b.items.some((i) => i.type === 'flashlight') ? 1 : 0;
      if (aFlash !== bFlash) return aFlash - bFlash;
    }
    if (b.sanity !== a.sanity) return b.sanity - a.sanity;
    return estimatePlayerScore(view, b) - estimatePlayerScore(view, a);
  })[0];
}

interface BotContext {
  me: PublicPlayerView;
  hand: Card[];
  opponents: PublicPlayerView[];
  myScore: number;
  minOppScore: number;
  likelyLowest: boolean;
  hasBarricade: boolean;
  hasFlashlight: boolean;
  hasBoot: boolean;
  hasKey: boolean;
  anyOppHasKey: boolean;
  keyAvailable: boolean;
  doorsPermanentlyLocked: boolean;
  myRedCount: number;
  freshWindow: 'monster' | 'empty' | null;
  maxOppSanity: number;
  anyOppHasBoot: boolean;
  oppBarricadeHolders: PublicPlayerView[];
  anyOppHasBarricade: boolean;
  anyOppRedThreat: boolean;
  oppKickThreat: boolean;
  bluff: boolean;
}

/**
 * Porovná obe možnosti použitia Sekery (zrovnať Sanity vs. rozbiť súperovi Barikádu).
 * Vráti najlepšiu akciu, ak sa ju teraz oplatí zahrať, alebo null ak je lepšie Sekeru ešte podržať.
 */
function chooseAxeAction(view: PlayerView, ctx: BotContext, axeItemId: string): Action | null {
  const targetLevel = Math.max(ctx.me.sanity, view.config.axeFloor);
  const drops = ctx.opponents.map((o) => Math.max(0, o.sanity - targetLevel));
  const maxDrop = drops.length > 0 ? Math.max(...drops) : 0;
  const totalDrop = drops.reduce((acc, d) => acc + d, 0);

  // 1. Ohodnotenie režimu „Zrovnať Sanity“
  let equalizeScore = 0;
  if (maxDrop > 0) {
    equalizeScore = maxDrop * 3.2 + (totalDrop - maxDrop) * 1.1;
    if (ctx.me.sanity <= 2 && maxDrop >= 2) equalizeScore += 3.5;
    else if (ctx.me.sanity <= 3 && maxDrop >= 3) equalizeScore += 2.5;
    if (view.deckCount <= 2) equalizeScore += 3.2;
  }

  // 2. Ohodnotenie režimu „Rozbiť Barikádu“ pre každého súpera s Barikádou
  let bestBreakTarget: PublicPlayerView | null = null;
  let bestBreakScore = 0;

  if (ctx.oppBarricadeHolders.length > 0) {
    const aliveAll = view.players.filter((p) => p.alive);

    for (const target of ctx.oppBarricadeHolders) {
      const targetEst = estimatePlayerScore(view, target);
      const otherNonBarricaded = aliveAll.filter(
        (p) => p.id !== target.id && !p.items.some((i) => i.type === 'barricade'),
      );
      const minOtherUnbarricaded =
        otherNonBarricaded.length > 0
          ? Math.min(...otherNonBarricaded.map((p) => estimatePlayerScore(view, p)))
          : Infinity;

      const isTargetLowest = targetEst <= minOtherUnbarricaded + 1.5;
      const wouldSaveMe =
        !ctx.hasBarricade &&
        ctx.myScore <= minOtherUnbarricaded + 1.5 &&
        targetEst <= ctx.myScore + 2.0;

      let score = 4.0;
      if (isTargetLowest) {
        score += 5.0;
      } else if (targetEst <= minOtherUnbarricaded + 4) {
        score += 2.0;
      }
      if (wouldSaveMe) {
        score += 4.5;
      }

      if (ctx.freshWindow === 'monster') {
        if (isTargetLowest || wouldSaveMe) {
          score += 6.0;
          if (target.sanity <= view.config.peekMonsterLoss) score += 3.0;
        } else {
          score += 2.0;
        }
      } else if (ctx.freshWindow === 'empty') {
        if (target.sanity <= view.config.peekEmptyLoss && (isTargetLowest || wouldSaveMe)) {
          score += 3.0;
        } else if (!wouldSaveMe) {
          score -= 1.0;
        }
      }

      if (target.sanity >= 5) score += 1.0;
      if (view.deckCount <= 4) score += 2.0;
      if (view.deckCount <= 2) score += 2.5;
      score += target.sanity * 0.15 - targetEst * 0.05;

      if (score > bestBreakScore) {
        bestBreakScore = score;
        bestBreakTarget = target;
      }
    }
  }

  const equalizeReady =
    maxDrop >= 3 ||
    (ctx.me.sanity <= 2 && maxDrop >= 2) ||
    (view.deckCount <= 2 && maxDrop >= 1) ||
    equalizeScore >= 8.5;

  const breakReady =
    bestBreakTarget !== null &&
    (bestBreakScore >= 8.5 || (view.deckCount <= 3 && bestBreakScore >= 5.5));

  if (!equalizeReady && !breakReady) return null;

  if (breakReady && bestBreakTarget && (!equalizeReady || bestBreakScore > equalizeScore)) {
    return {
      type: 'USE_AXE',
      itemId: axeItemId,
      mode: 'breakBarricade',
      target: bestBreakTarget.id,
    };
  }

  if (equalizeReady) {
    return { type: 'USE_AXE', itemId: axeItemId, mode: 'equalize' };
  }

  return null;
}

/** Ako veľmi bot aktuálne túži po danom predmete (0..14). */
function itemDesirability(view: PlayerView, ctx: BotContext, item: ItemType): number {
  if (!view.availableItems.includes(item)) return 0;
  switch (item) {
    case 'barricade':
      return ctx.hasBarricade ? 1 : ctx.likelyLowest || view.deckCount <= 10 ? 11 : 6;
    case 'boot':
      if (ctx.doorsPermanentlyLocked) return 0;
      if (view.knowledge.door === 'unlocked' || ctx.hasKey) {
        return ctx.freshWindow === 'monster' ? 14 : 10;
      }
      if (view.knowledge.door === 'unknown') {
        return ctx.freshWindow === 'monster' ? 12 : 8;
      }
      // Dvere sú zatiaľ známe ako zamknuté a bot nemá Kľúč
      if (view.deckCount <= 3) return 1;
      return ctx.freshWindow === 'monster' ? 9 : 6.5;
    case 'flashlight':
      return ctx.hasFlashlight ? 1 : ctx.likelyLowest ? 8 : 5;
    case 'axe': {
      const drop = ctx.maxOppSanity - Math.max(ctx.me.sanity, view.config.axeFloor);
      let score = drop >= 3 ? 13 : drop >= 2 ? 7 : 2;
      if (ctx.anyOppHasBarricade) {
        const barDesire =
          ctx.freshWindow === 'monster' ? 12 : ctx.likelyLowest || view.deckCount <= 10 ? 10 : 8;
        score = Math.max(score, barDesire);
      }
      return score;
    }
    case 'key':
      if (ctx.hasBoot && view.knowledge.door === 'locked') {
        return ctx.freshWindow === 'monster' ? 14 : 12;
      }
      if (ctx.hasBoot && view.knowledge.door === 'unknown') {
        return 8;
      }
      if (ctx.anyOppHasBoot) {
        return view.knowledge.door === 'locked' ? 8.5 : 10;
      }
      if (view.knowledge.door === 'locked' && view.availableItems.includes('boot') && view.deckCount >= 6) {
        return ctx.myRedCount >= 2 ? 9 : 7;
      }
      return 4;
  }
}

interface HandCraftPlan {
  protectedCardIds: Set<string>;
  cardKeepBonus: Map<string, number>;
  targetItem: ItemType | null;
}

/**
 * Určí, na aký predmet (z voľnej ponuky na ploche) bot aktuálne cieli výhradne z kariet v tajnej ruke,
 * a označí karty v ruke, ktoré si má nechať (nevykladať na stôl), aby si recept nerozbil.
 */
function evaluateHandCraftPlans(view: PlayerView, ctx: BotContext): HandCraftPlan {
  const protectedCardIds = new Set<string>();
  const cardKeepBonus = new Map<string, number>();

  if (view.availableItems.length === 0 || ctx.hand.length === 0) {
    return { protectedCardIds, cardKeepBonus, targetItem: null };
  }

  const handNums = ctx.hand.filter(isNumber);
  const handUnis = ctx.hand.filter((c) => c.kind === 'universal');
  const maxU = Math.min(handUnis.length, view.config.maxUniversalsPerCombo);

  interface CandidatePlan {
    item: ItemType;
    matching: NumberCard[];
    usedUnis: number;
    progress: number;
    desire: number;
    score: number;
  }

  const candidates: CandidatePlan[] = [];

  const consider = (item: ItemType, matching: NumberCard[]) => {
    if (matching.length === 0) return;
    const desire = itemDesirability(view, ctx, item);
    if (desire <= 2.5) return;
    const needUnis = Math.max(0, 4 - matching.length);
    const usedUnis = Math.min(maxU, needUnis);
    const progress = Math.min(4, matching.length + usedUnis);
    if (progress < 2) return;
    if (progress === 2 && (desire < 6.5 || view.deckCount < 3)) return;

    let score = 0;
    if (progress >= 4) score = desire * 2.0;
    else if (progress === 3) score = desire * 1.45;
    else score = desire * 0.72;

    score += Math.min(matching.length, 3) * 0.4;
    candidates.push({ item, matching, usedUnis, progress, desire, score });
  };

  for (const color of COLORS) {
    consider(
      COLOR_ITEM[color],
      handNums.filter((c) => c.color === color),
    );
  }
  for (let val = 1; val <= 4; val++) {
    consider(
      'key',
      handNums.filter((c) => c.value === val),
    );
  }

  candidates.sort((a, b) => b.score - a.score);

  const primary = candidates[0] ?? null;
  if (primary) {
    const keepNums = [...primary.matching].sort((a, b) => a.value - b.value).slice(0, 4);
    const baseBonus =
      primary.progress >= 3 ? 14 + primary.desire * 0.5 : 8 + primary.desire * 0.35;
    for (const c of keepNums) {
      protectedCardIds.add(c.id);
      cardKeepBonus.set(c.id, Math.max(cardKeepBonus.get(c.id) ?? 0, baseBonus));
    }
    for (const u of handUnis.slice(0, primary.usedUnis)) {
      protectedCardIds.add(u.id);
      cardKeepBonus.set(u.id, Math.max(cardKeepBonus.get(u.id) ?? 0, baseBonus + 1.5));
    }
  }

  // Ak má bot aj druhý recept len 1 kartu od dokončenia a žiadaný, tiež si jeho karty drží v ruke
  for (let i = 1; i < candidates.length; i++) {
    const sec = candidates[i];
    if (sec.progress >= 3 && sec.desire >= 5.5) {
      const keepNums = [...sec.matching].sort((a, b) => a.value - b.value).slice(0, 4);
      const secBonus = 7 + sec.desire * 0.3;
      for (const c of keepNums) {
        protectedCardIds.add(c.id);
        cardKeepBonus.set(c.id, Math.max(cardKeepBonus.get(c.id) ?? 0, secBonus));
      }
      for (const u of handUnis.slice(0, sec.usedUnis)) {
        protectedCardIds.add(u.id);
        cardKeepBonus.set(u.id, Math.max(cardKeepBonus.get(u.id) ?? 0, secBonus + 1));
      }
      break;
    }
  }

  // Žolíky Universal (max 2) si bot necháva v ruke, kým sú na ploche žiadané predmety
  const maxItemDesire = Math.max(
    0,
    ...view.availableItems.map((it) => itemDesirability(view, ctx, it)),
  );
  if (maxItemDesire >= 6 && view.deckCount >= 3) {
    for (const u of handUnis.slice(0, view.config.maxUniversalsPerCombo)) {
      protectedCardIds.add(u.id);
      cardKeepBonus.set(u.id, Math.max(cardKeepBonus.get(u.id) ?? 0, 9));
    }
  }

  return {
    protectedCardIds,
    cardKeepBonus,
    targetItem: primary ? primary.item : null,
  };
}

/** Priorita udržania karty v tajnej ruke (nižšie číslo = lepšie vyložiť pri prebytku / uvoľnení miesta). */
function cardKeepPriority(card: Card, plan: HandCraftPlan, deckCount: number): number {
  let priority = (plan.cardKeepBonus.get(card.id) ?? 0) + cardPoints(card);
  if (card.kind === 'universal') {
    priority += deckCount >= 3 ? 3 : 1;
  } else if (card.kind === 'rotation' || card.kind === 'steal' || card.kind === 'spy') {
    priority += deckCount >= 4 ? 2.2 : 0.5;
  }
  return priority;
}

function pickCardToGiveForSteal(otherCards: Card[], plan: HandCraftPlan, deckCount: number): Card {
  const kindRank = (kind: Card['kind']): number => {
    if (kind === 'number') return 0;
    if (kind === 'universal') return 2;
    return 1;
  };
  return [...otherCards].sort((a, b) => {
    const prioDiff =
      cardKeepPriority(a, plan, deckCount) - cardKeepPriority(b, plan, deckCount);
    if (prioDiff !== 0) return prioDiff;
    const ptsDiff = cardPoints(a) - cardPoints(b);
    if (ptsDiff !== 0) return ptsDiff;
    return kindRank(a.kind) - kindRank(b.kind);
  })[0];
}

/** Vyhodnotí, či sa botovi oplatí vziať konkrétnu kartu z otvorenej ponuky (Market). */
function chooseMarketOrDeck(view: PlayerView, ctx: BotContext, rand: () => number): Action {
  if (view.market.length === 0) {
    return { type: 'DRAW_DECK' };
  }

  // Do receptov sa počítajú výhradne karty v tajnej ruke (karty na stole sa nesmú použiť)
  const handNums = ctx.hand.filter(isNumber);
  const handUnis = Math.min(
    ctx.hand.filter((c) => c.kind === 'universal').length,
    view.config.maxUniversalsPerCombo,
  );
  const oppPeeked = view.activity.sneakPeekers.some((id) => id !== ctx.me.id);

  let bestCard: Card | null = null;
  let bestScore = -Infinity;

  for (const card of view.market) {
    let score = cardPoints(card);

    if (card.kind === 'universal') {
      // Universal má 5 bodov + žolík v ruke na ľubovoľný dostupný predmet (max 2 v štvorici)
      score += 4.2;
      if (view.availableItems.length > 0 && handUnis < view.config.maxUniversalsPerCombo) {
        score += 1.4;
        // Extra bonus, ak tento Universal v ruke priamo dokončí žiadaný dostupný predmet
        let bestUniSynergy = 0;
        for (const color of COLORS) {
          const item = COLOR_ITEM[color];
          const desire = itemDesirability(view, ctx, item);
          if (desire <= 0) continue;
          const cnt = handNums.filter((c) => c.color === color).length;
          if (cnt > 0 && cnt + handUnis < 4 && cnt + handUnis + 1 >= 4) {
            bestUniSynergy = Math.max(bestUniSynergy, desire * 0.55);
          }
        }
        const keyDesire = itemDesirability(view, ctx, 'key');
        if (keyDesire > 0) {
          for (let v = 1; v <= 4; v++) {
            const cnt = handNums.filter((c) => c.value === v).length;
            if (cnt > 0 && cnt + handUnis < 4 && cnt + handUnis + 1 >= 4) {
              bestUniSynergy = Math.max(bestUniSynergy, keyDesire * 0.5);
            }
          }
        }
        score += bestUniSynergy;
      }
    } else if (isNumber(card)) {
      // Synergia s farebným receptom v ruke (ak je predmet ešte na ploche)
      const colorItem = COLOR_ITEM[card.color];
      const colorDesire = itemDesirability(view, ctx, colorItem);
      if (colorDesire > 0) {
        const sameColor = handNums.filter((c) => c.color === card.color).length;
        const afterCount = sameColor + 1 + handUnis;
        if (sameColor + handUnis < 4 && afterCount >= 4) {
          score += colorDesire * 0.65; // Okamžite skompletizuje predmet z ruky!
        } else if (afterCount === 3) {
          score += colorDesire * 0.3;
        } else if (afterCount === 2) {
          score += colorDesire * 0.12;
        }
      }

      // Synergia s Kľúčom v ruke (4 rovnaké čísla 1–4)
      const keyDesire = itemDesirability(view, ctx, 'key');
      if (keyDesire > 0) {
        const sameVal = handNums.filter((c) => c.value === card.value).length;
        const afterVal = sameVal + 1 + handUnis;
        if (sameVal + handUnis < 4 && afterVal >= 4) {
          score += keyDesire * 0.6;
        } else if (afterVal === 3) {
          score += keyDesire * 0.25;
        } else if (afterVal === 2 && keyDesire >= 9) {
          score += keyDesire * 0.12;
        }
      }

      // Blokovanie súpera (hate-draft červenej karty, ak súper zbiera v ruke na Topánku a dvere sa ešte dajú odomknúť)
      if (
        card.color === 'red' &&
        ctx.anyOppRedThreat &&
        view.availableItems.includes('boot') &&
        !ctx.doorsPermanentlyLocked
      ) {
        score += view.knowledge.door !== 'locked' || ctx.anyOppHasKey ? 1.1 : 0.6;
      }
    } else if (card.kind === 'rotation') {
      const wantRot =
        (ctx.freshWindow === 'monster' && (ctx.likelyLowest || ctx.oppKickThreat)) ||
        (oppPeeked && ctx.oppKickThreat);
      score += wantRot ? 3.2 : 0.7;
    } else if (card.kind === 'steal') {
      const oppHasHand = ctx.opponents.some((o) => o.handCount >= 2);
      const hasTradeFodder = ctx.hand.some((c) => cardPoints(c) <= 2);
      score += oppHasHand ? (hasTradeFodder ? 1.6 : 1.0) : 0.4;
    } else if (card.kind === 'spy') {
      score += view.deckCount >= 5 ? 1.3 : 0.4;
    }

    // Ku koncu kola pri nízkom skóre výrazne preferuj vysoké body
    if (view.deckCount <= 6 && ctx.likelyLowest && !ctx.hasBarricade) {
      score += cardPoints(card) * 0.45;
    }

    // Mierna penalizácia za odhalenie výberu ostatným hráčom + malá náhoda
    score -= 0.45;
    score += (rand() - 0.5) * 0.85;

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  // Ak už je ťahací balíček prázdny, musí vziať z ponuky
  if (view.deckCount === 0 && bestCard) {
    return { type: 'DRAW_MARKET', cardId: bestCard.id };
  }

  // Prah pre preferenciu otvorenej ponuky nad potiahnutím naslepo (~2.92 b. + utajenie)
  const blindThreshold = ctx.bluff ? 5.1 : 4.15;
  if (bestCard && bestScore >= blindThreshold) {
    return { type: 'DRAW_MARKET', cardId: bestCard.id };
  }
  return { type: 'DRAW_DECK' };
}

export function chooseBotAction(view: PlayerView, rand: () => number): Action {
  const me = view.me;
  const hand = me.hand ?? [];
  const opponents = view.players.filter((p) => p.alive && p.id !== me.id);

  if (opponents.length === 0) {
    if (view.phase === 'discard') {
      const excess = Math.max(0, hand.length - view.config.handLimit);
      const sorted = [...hand].sort((a, b) => cardPoints(a) - cardPoints(b));
      return { type: 'DISCARD_EXCESS', cardIds: sorted.slice(0, excess).map((c) => c.id) };
    }
    return view.phase === 'draw' ? { type: 'DRAW_DECK' } : { type: 'END_TURN' };
  }

  const myScore = estimatePlayerScore(view, me);
  const oppScores = opponents.map((o) => estimatePlayerScore(view, o));
  const minOppScore = Math.min(...oppScores);
  const likelyLowest = myScore <= minOppScore + 1.5;
  const hasBarricade = me.items.some((i) => i.type === 'barricade');
  const hasFlashlight = me.items.some((i) => i.type === 'flashlight');
  const hasBoot = me.items.some((i) => i.type === 'boot');
  const hasKey = me.items.some((i) => i.type === 'key');
  const anyOppHasKey = opponents.some((o) => o.items.some((i) => i.type === 'key'));
  const keyAvailable = view.availableItems.includes('key');
  const doorsPermanentlyLocked =
    view.knowledge.door === 'locked' && !hasKey && !anyOppHasKey && !keyAvailable;
  // Počítame výhradne červené karty v tajnej ruke (karty na stole sa na Topánku nedajú použiť)
  const myRedCount = hand.filter((c) => isNumber(c) && c.color === 'red').length;
  const freshWindow = view.knowledge.window && !view.knowledge.window.stale ? view.knowledge.window.card : null;
  const maxOppSanity = Math.max(...opponents.map((o) => o.sanity));
  const anyOppHasBoot = opponents.some((o) => o.items.some((i) => i.type === 'boot'));
  const oppBarricadeHolders = opponents.filter((o) => o.items.some((i) => i.type === 'barricade'));
  const anyOppHasBarricade = oppBarricadeHolders.length > 0;
  // Karty súperov na stole už nemôžu zložiť Topánku – hrozbu červených vyhodnocujeme len zo Spy snímky ruky
  const anyOppRedThreat = opponents.some((o) => {
    const snap = view.knowledge.spied[o.id];
    if (!snap || snap.round !== view.round || view.turn - snap.turn > 5) return false;
    const reds = snap.cards.filter((c) => isNumber(c) && c.color === 'red').length;
    const unis = Math.min(
      snap.cards.filter((c) => c.kind === 'universal').length,
      view.config.maxUniversalsPerCombo,
    );
    return reds >= 2 || (reds >= 1 && reds + unis >= 3);
  });
  const oppKickThreat = anyOppHasBoot && (view.knowledge.door !== 'locked' || anyOppHasKey);
  const bluff = rand() < view.config.botBluffChance;

  const ctx: BotContext = {
    me,
    hand,
    opponents,
    myScore,
    minOppScore,
    likelyLowest,
    hasBarricade,
    hasFlashlight,
    hasBoot,
    hasKey,
    anyOppHasKey,
    keyAvailable,
    doorsPermanentlyLocked,
    myRedCount,
    freshWindow,
    maxOppSanity,
    anyOppHasBoot,
    oppBarricadeHolders,
    anyOppHasBarricade,
    anyOppRedThreat,
    oppKickThreat,
    bluff,
  };

  const craftPlan = evaluateHandCraftPlans(view, ctx);

  // 1. Pretečenie limitu ruky na konci ťahu – odhodí najmenej cenné karty, prioritne si necháva cieľový recept a vysoké body
  if (view.phase === 'discard') {
    const excess = Math.max(0, hand.length - view.config.handLimit);
    const sorted = [...hand].sort(
      (a, b) =>
        cardKeepPriority(a, craftPlan, view.deckCount) -
        cardKeepPriority(b, craftPlan, view.deckCount),
    );
    return {
      type: 'DISCARD_EXCESS',
      cardIds: sorted.slice(0, excess).map((c) => c.id),
    };
  }

  // 1b. Fáza dobratia: výber z otvorenej ponuky (Market) alebo ťah naslepo z balíčka
  if (view.phase === 'draw') {
    return chooseMarketOrDeck(view, ctx, rand);
  }

  // 2. Aktívne predmety (bez limitu kartových akcií)
  const axeItem = me.items.find((i) => i.type === 'axe');
  if (axeItem) {
    const axeAction = chooseAxeAction(view, ctx, axeItem.id);
    if (axeAction) return axeAction;
  }

  const wantKickNow =
    freshWindow === 'monster' ||
    (view.deckCount <= 2 && likelyLowest && !hasBarricade) ||
    (view.deckCount === 0 && !hasBarricade) ||
    (bluff && (view.knowledge.door === 'unlocked' || hasKey) && view.deckCount <= 8 && freshWindow !== 'empty');

  const keyItem = me.items.find((i) => i.type === 'key');
  if (keyItem) {
    // Ak máme Topánku a chceme teraz kopať, dvere najprv odomkneme (ak ešte nie sú odomknuté)
    if (hasBoot && wantKickNow) {
      if (view.knowledge.door !== 'unlocked') {
        return { type: 'USE_KEY', itemId: keyItem.id, lock: false };
      }
    } else if (!hasBoot) {
      if ((anyOppHasBoot || anyOppRedThreat || view.deckCount <= 5) && view.knowledge.door !== 'locked') {
        return { type: 'USE_KEY', itemId: keyItem.id, lock: true };
      }
      // Blaf na už zamknuté dvere: ak má súper Topánku (a Topánka už nie je na ploche), prepne jeho vedomosť na „?“
      if (anyOppHasBoot && !view.availableItems.includes('boot') && view.knowledge.door === 'locked' && bluff) {
        return { type: 'USE_KEY', itemId: keyItem.id, lock: true };
      }
    }
  }

  // Bot nikdy neplytvá Topánkou, keď vie, že dvere sú zamknuté
  const bootItem = me.items.find((i) => i.type === 'boot');
  if (bootItem && view.knowledge.door !== 'locked') {
    const target = pickBestTargetForKick(view, opponents);
    if (freshWindow === 'monster') {
      return { type: 'USE_BOOT', itemId: bootItem.id, target: target.id };
    }
    if (view.deckCount <= 2 && likelyLowest && !hasBarricade) {
      return { type: 'USE_BOOT', itemId: bootItem.id, target: target.id };
    }
    if (view.deckCount === 0 && !hasBarricade) {
      return { type: 'USE_BOOT', itemId: bootItem.id, target: target.id };
    }
    // Blaf alebo tlak ku koncu kola (iba ak bot isto vie, že sú dvere odomknuté)
    if (bluff && view.knowledge.door === 'unlocked' && view.deckCount <= 8 && freshWindow !== 'empty') {
      return { type: 'USE_BOOT', itemId: bootItem.id, target: target.id };
    }
  }

  // 3. Výroba predmetu (max 1 za ťah, mimo limitu 2 kariet, výhradne z tajnej ruky a z dostupnej ponuky na ploche)
  if (!view.turnState.crafted && view.availableItems.length > 0) {
    const craftOpts = findBestCraftOption(
      hand,
      view.config.maxUniversalsPerCombo,
      view.availableItems,
    );
    let bestCraft: { opt: CraftOption; score: number } | null = null;

    for (const opt of craftOpts) {
      let val = itemDesirability(view, ctx, opt.item);
      // Výroba spotrebuje iba karty v ruke, takže priamo neznižuje skóre na stole;
      // kontrolujeme len, či si ponecháme dosť vyložiteľných bodov v ruke na dobehnutie stola.
      const remainingPts = sumPoints(hand.filter((c) => !opt.cardIds.includes(c.id)));
      const maxLayable = Math.min(remainingPts, view.config.cardActionsPerTurn * 4);
      const riskyDrop =
        view.deckCount <= 6 &&
        myScore <= minOppScore &&
        myScore + maxLayable < minOppScore + 1;

      const usableBoot = opt.item === 'boot' && (view.knowledge.door !== 'locked' || hasKey);
      if (riskyDrop && opt.item !== 'barricade' && !usableBoot) {
        val -= 6;
      }
      val -= opt.pointCost * 0.35;
      if (val > 2.5 && (!bestCraft || val > bestCraft.score)) {
        bestCraft = { opt, score: val };
      }
    }

    if (bestCraft) {
      return {
        type: 'CRAFT',
        cardIds: bestCraft.opt.cardIds,
        item: bestCraft.opt.item,
      };
    }
  }

  // 4. Sneak Peek (−1 Sanity, zakázané pri Sanity 1)
  if (!view.turnState.sneakPeeked && me.sanity >= view.config.sneakPeekMinSanity && !freshWindow) {
    const wantPeek =
      (me.sanity >= 3 && hasBoot && (view.knowledge.door !== 'locked' || hasKey)) ||
      (me.sanity >= 3 && view.deckCount <= 7 && likelyLowest && !hasBarricade) ||
      (me.sanity >= 4 && bluff && view.deckCount <= 14);
    if (wantPeek) {
      return { type: 'SNEAK_PEEK' };
    }
  }

  // 5. Kartové akcie (max 2 za ťah)
  if (view.turnState.cardActions < view.config.cardActionsPerTurn) {
    // Rotation (zahranie z ruky neznižuje skóre na stole, ale minie jednu kartovú akciu)
    const rot = hand.find((c) => c.kind === 'rotation');
    if (rot) {
      const oppPeeked = view.activity.sneakPeekers.some((id) => id !== me.id);
      const safeToSpend = hasBarricade || myScore > minOppScore || view.deckCount >= 6;
      if (
        (freshWindow === 'monster' && (likelyLowest || oppKickThreat)) ||
        (oppPeeked && oppKickThreat) ||
        (oppPeeked && view.deckCount <= 6 && !freshWindow && safeToSpend)
      ) {
        return { type: 'PLAY_ROTATION', cardId: rot.id };
      }
    }

    // Steal Blind (slepá výmena 1 vlastnej karty za náhodnú kartu súpera; akcia neznižuje skóre na stole)
    const steal = hand.find((c) => c.kind === 'steal');
    if (steal) {
      const otherCards = hand.filter((c) => c.id !== steal.id);
      const stealable = opponents.filter((o) => o.handCount > 0);
      if (otherCards.length > 0 && stealable.length > 0) {
        const giveCard = pickCardToGiveForSteal(otherCards, craftPlan, view.deckCount);
        const isProtected = craftPlan.protectedCardIds.has(giveCard.id);
        const givePts = cardPoints(giveCard);
        const worthwhile =
          !isProtected &&
          ((givePts <= 2 && (view.deckCount > 2 || hasBarricade || myScore > minOppScore)) ||
            (givePts === 3 &&
              stealable.some((o) => o.handCount >= 2) &&
              (view.deckCount > 4 || hasBarricade || myScore > minOppScore)));
        if (worthwhile) {
          const target = [...stealable].sort((a, b) => b.handCount - a.handCount)[0];
          return {
            type: 'PLAY_STEAL',
            cardId: steal.id,
            target: target.id,
            giveCardId: giveCard.id,
          };
        }
      }
    }

    // Spy (zahranie neznižuje skóre na stole, ale minie akciu a možnosť vyložiť 2 b.)
    const spy = hand.find((c) => c.kind === 'spy');
    if (
      spy &&
      (view.deckCount >= 5 || hasBarricade) &&
      (hasBarricade || myScore >= minOppScore - 1 || view.deckCount >= 8)
    ) {
      const unspied = opponents
        .filter((o) => o.handCount > 0)
        .sort((a, b) => {
          const aFresh = view.knowledge.spied[a.id]?.round === view.round ? 1 : 0;
          const bFresh = view.knowledge.spied[b.id]?.round === view.round ? 1 : 0;
          if (aFresh !== bFresh) return aFresh - bFresh;
          return b.handCount - a.handCount;
        });
      if (unspied.length > 0 && view.knowledge.spied[unspied[0].id]?.round !== view.round) {
        return { type: 'PLAY_SPY', cardId: spy.id, target: unspied[0].id };
      }
    }

    // Vyloženie karty na stôl (ochrana vysokých bodov pred Steal Blind bez rozbitia cieľového receptu v ruke)
    if (hand.length > 0) {
      const mustTrim = hand.length > view.config.handLimit;
      if (mustTrim) {
        const sorted = [...hand].sort(
          (a, b) =>
            cardKeepPriority(a, craftPlan, view.deckCount) -
            cardKeepPriority(b, craftPlan, view.deckCount),
        );
        return { type: 'LAY_DOWN', cardId: sorted[0].id };
      }

      // Vyloženie karty na stôl (jediný spôsob, ako získať body do vyhodnotenia noci)
      const lateProtect = view.deckCount <= 6;
      const unprotected = hand.filter((c) => !craftPlan.protectedCardIds.has(c.id));
      const layPool = lateProtect
        ? unprotected
        : unprotected.filter((c) => c.kind === 'number' || c.kind === 'universal');
      const highPointPool = layPool.filter((c) => cardPoints(c) >= 3);
      const makeRoom = hand.length >= view.config.handLimit && layPool.length > 0;
      const mustScore =
        !hasBarricade &&
        layPool.length > 0 &&
        (likelyLowest || view.deckCount <= 2);
      const wantProtect =
        highPointPool.length > 0 && (hand.length >= 4 || lateProtect) && (rand() < 0.65 || lateProtect);

      if (makeRoom) {
        const sorted = [...layPool].sort(
          (a, b) =>
            cardKeepPriority(a, craftPlan, view.deckCount) -
            cardKeepPriority(b, craftPlan, view.deckCount),
        );
        return { type: 'LAY_DOWN', cardId: sorted[0].id };
      }

      if (mustScore) {
        const sorted = [...layPool].sort((a, b) => cardPoints(b) - cardPoints(a));
        return { type: 'LAY_DOWN', cardId: sorted[0].id };
      }

      if (wantProtect) {
        const sorted = [...highPointPool].sort((a, b) => cardPoints(b) - cardPoints(a));
        return { type: 'LAY_DOWN', cardId: sorted[0].id };
      }

      if (bluff && view.turnState.cardActions === 0 && layPool.length > 0) {
        const sorted = [...layPool].sort((a, b) => cardPoints(a) - cardPoints(b));
        return { type: 'LAY_DOWN', cardId: sorted[0].id };
      }
    }
  }

  return { type: 'END_TURN' };
}
