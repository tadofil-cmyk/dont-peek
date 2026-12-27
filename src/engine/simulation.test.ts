import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../ai/bot';
import { applyAction, createGame } from './engine';
import { makeRng } from './rng';
import { getPlayerView } from './view';

describe('Bot simulations (sanity check & pacing)', () => {
  it('completes 30 full 4-player bot games and 3P/5P games without errors or deadlocks', () => {
    const rounds: number[] = [];
    let kicks = 0;
    let peeks = 0;
    let crafts = 0;
    let steals = 0;

    for (const playerCount of [3, 4, 5]) {
      const countRuns = playerCount === 4 ? 30 : 5;
      for (let seed = 1; seed <= countRuns; seed++) {
        let state = createGame({ playerCount, seed: seed + playerCount * 100, allBots: true });
        const aiRand = makeRng(seed * 9973 + playerCount);
        let safety = 0;

        while (state.phase !== 'gameOver' && safety < 4000) {
          safety++;
          if (state.phase === 'roundEnd') {
            if (playerCount === 4) {
              if (state.roundResult?.kind === 'kick') kicks++;
              if (state.roundResult?.kind === 'peek') peeks++;
            }
            state = applyAction(state, { type: 'NEXT_ROUND' });
            continue;
          }
          const view = getPlayerView(state, state.current);
          const action = chooseBotAction(view, aiRand);
          if (action.type === 'USE_BOOT') {
            // Bot nesmie plytvať Topánkou, keď vie, že sú dvere zamknuté
            expect(view.knowledge.door).not.toBe('locked');
          }
          if (action.type === 'PLAY_STEAL') {
            const myHand = view.me.hand ?? [];
            expect(myHand.length).toBeGreaterThanOrEqual(2);
            expect(action.giveCardId).not.toBe(action.cardId);
            expect(myHand.some((c) => c.id === action.cardId)).toBe(true);
            expect(myHand.some((c) => c.id === action.giveCardId)).toBe(true);
            expect(view.players[action.target].handCount).toBeGreaterThan(0);
            if (playerCount === 4) steals++;
          }
          if (action.type === 'CRAFT') {
            // Výroba predmetov prebieha výhradne z kariet v ruke (len bežné 1–4 a max 2 Universal)
            const myHand = view.me.hand ?? [];
            for (const cid of action.cardIds) {
              const card = myHand.find((c) => c.id === cid);
              expect(card).toBeDefined();
              expect(card!.kind === 'number' || card!.kind === 'universal').toBe(true);
            }
            if (playerCount === 4) crafts++;
          }
          state = applyAction(state, action);
        }

        expect(state.phase).toBe('gameOver');
        const aliveSurvivors = state.players.filter((p) => p.alive);
        expect(aliveSurvivors.length).toBeLessThanOrEqual(1);
        if (aliveSurvivors.length === 1) {
          expect(state.winner).toBe(aliveSurvivors[0].id);
        } else {
          expect(state.winner).toBeNull();
        }
        expect(safety).toBeLessThan(4000);
        if (playerCount === 4) rounds.push(state.round);
      }
    }

    const avgRounds = rounds.reduce((a, b) => a + b, 0) / rounds.length;
    console.log(
      `[Sim 30x 4P] avgRounds=${avgRounds.toFixed(1)}, min=${Math.min(...rounds)}, max=${Math.max(...rounds)}, peeks=${peeks}, kicks=${kicks}, crafts=${crafts}, steals=${steals}`,
    );
    expect(avgRounds).toBeGreaterThan(2);
    expect(avgRounds).toBeLessThan(30);
    expect(crafts).toBeGreaterThan(20);
  }, 15000);
});
