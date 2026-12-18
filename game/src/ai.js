// The rival duelist, "Vess the Ashen": a readable heuristic, not dice.
// Each candidate play is scored on lane swing (flipping a lane, blocking
// lethal, pushing damage), effect value, combo chains and cost, and the
// best play is taken until energy runs out — so its intentions can be
// read from the board and countered next round.

import { LANES, lanePower, playCard } from './state.js';

const EFFECT_VALUE = {
  shield: 0.8, burn: 1.3, draw: 1.1, steal: 1.2,
  heal: 0.7, surge: 0.9, rally: 1.0,
};

function scorePlay(state, card, laneIndex) {
  const me = state.rival, foe = state.you;
  const comboBonus = me.lastSuit === card.suit ? me.combo + 1 : 0;
  const power = card.power + comboBonus;
  const mine = lanePower(state.lanes[laneIndex].rival);
  const theirs = lanePower(state.lanes[laneIndex].you);
  const before = mine - theirs;
  const after = before + power;

  let score = power * 1.15 + comboBonus * 1.6 - card.cost * 0.35;
  score += (EFFECT_VALUE[card.effect] ?? 0.5) * card.amount;
  if (card.effect === 'rally') {
    score += state.lanes[laneIndex].rival.length * card.amount * 0.9;
  }
  if (card.effect === 'heal' && me.life > 16) score -= 1.5;
  if (card.effect === 'shield' && me.shield > 5) score -= 1.2;

  // Lane swing: turning a loss into damage is the whole game.
  if (before <= 0 && after > 0) score += 2.2 + after * 0.5;
  else if (before > 0) score += after * 0.35;          // press an advantage
  else score += power * 0.3;                            // soften a lost lane
  if (before < 0 && after >= 0) score += -before * 0.8; // block incoming damage

  // Lethal awareness, both ways.
  const incoming = state.lanes.reduce(
    (sum, l) => sum + Math.max(0, lanePower(l.you) - lanePower(l.rival)), 0);
  if (incoming >= me.life + me.shield && before < 0) score += 6;
  const outgoing = state.lanes.reduce(
    (sum, l) => sum + Math.max(0, lanePower(l.rival) - lanePower(l.you)), 0);
  if (outgoing + Math.max(0, after) >= foe.life + foe.shield && after > 0) score += 6;

  return score + state.rng() * 0.4; // a little personality, never chaos
}

/**
 * The rival's single best next play, or null when it is done. The caller
 * applies it (so life totals move as each card lands) and asks again.
 */
export function rivalNextPlay(state) {
  let best = null;
  for (const card of state.rival.hand) {
    if (card.cost > state.rival.energy) continue;
    for (let lane = 0; lane < LANES; lane++) {
      const score = scorePlay(state, card, lane);
      if (!best || score > best.score) best = { card, lane, score };
    }
  }
  return best && best.score >= 0.6 ? { card: best.card, lane: best.lane } : null;
}

/** Play the rival's whole turn at once (headless balance checks). */
export function rivalTurn(state) {
  const plays = [];
  for (;;) {
    const next = rivalNextPlay(state);
    if (!next) break;
    playCard(state, 'rival', next.card, next.lane);
    plays.push(next);
  }
  return plays;
}

/** The rival drafts too: highest power per cost, preferring its suits. */
export function rivalDraft(state, choices) {
  let best = choices[0];
  for (const card of choices) {
    const value = card.power - card.cost * 0.6 + card.amount * 0.4;
    if (value > best.power - best.cost * 0.6 + best.amount * 0.4) best = card;
  }
  if (state.rival.hand.length < 5) state.rival.hand.push(best);
  return best;
}
