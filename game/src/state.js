// Duel rules, no drawing: two duelists at 20 life, three lanes, a hand of
// at most five cards, and energy that grows each round. Playing a card
// fires its effect at once; ending the turn lets the rival answer, then
// every lane clashes — the stronger side deals the difference as damage
// (shield absorbs first) and every card on the table tires by 1 power.

import { CARD_POOL, mint } from './cards.js';
import { shuffle } from './random.js';

export const LANES = 3;
export const HAND_MAX = 5;
export const START_LIFE = 20;

function duelist(rng) {
  return {
    life: START_LIFE, shield: 0, energy: 0, maxEnergy: 3,
    hand: [], deck: shuffle(rng, CARD_POOL.map(mint)),
    lastSuit: null, combo: 0,
  };
}

export function newGame(rng) {
  const state = {
    rng, round: 1, phase: 'title', // title | play | rival | clash | draft | over
    you: duelist(rng), rival: duelist(rng),
    lanes: Array.from({ length: LANES }, () => ({ you: [], rival: [] })),
    draftChoices: [], winner: null, log: [], events: [],
  };
  draw(state, state.you, HAND_MAX);
  draw(state, state.rival, HAND_MAX);
  return state;
}

export function draw(state, who, count) {
  let drawn = 0;
  while (drawn < count && who.hand.length < HAND_MAX) {
    if (who.deck.length === 0) who.deck = shuffle(state.rng, CARD_POOL.map(mint));
    who.hand.push(who.deck.pop());
    drawn++;
  }
  return drawn;
}

export const lanePower = (cards) => cards.reduce((sum, c) => sum + c.powerNow, 0);

export function canPlay(state, who, card) {
  return card.cost <= who.energy;
}

/** Play `card` from `side`'s hand into a lane. Returns true if it happened. */
export function playCard(state, side, card, laneIndex) {
  const who = state[side];
  const foe = side === 'you' ? state.rival : state.you;
  const at = who.hand.indexOf(card);
  if (at < 0 || !canPlay(state, who, card)) return false;
  who.hand.splice(at, 1);
  who.energy -= card.cost;

  // Combo: chaining the same suit in one turn sharpens each next card.
  who.combo = who.lastSuit === card.suit ? who.combo + 1 : 0;
  who.lastSuit = card.suit;
  card.combo = who.combo;
  card.powerNow = card.power + who.combo;
  state.lanes[laneIndex][side].push(card);
  state.events.push({ type: 'play', side, card, lane: laneIndex, combo: who.combo });
  applyEffect(state, side, who, foe, card, laneIndex);
  return true;
}

function applyEffect(state, side, who, foe, card, laneIndex) {
  const n = card.amount;
  switch (card.effect) {
    case 'shield': who.shield += n; break;
    case 'heal': who.life = Math.min(START_LIFE, who.life + n); break;
    case 'surge': who.energy += n; break;
    case 'draw': draw(state, who, n); break;
    case 'steal': {
      const taken = Math.min(n, foe.energy);
      foe.energy -= taken; who.energy += taken;
      break;
    }
    case 'burn': damage(state, side === 'you' ? 'rival' : 'you', n, 'burn'); break;
    case 'rally':
      for (const ally of state.lanes[laneIndex][side]) {
        if (ally !== card) ally.powerNow += n;
      }
      break;
  }
  state.events.push({ type: 'effect', side, card, lane: laneIndex });
}

/** Damage through shield first; records an event and checks for a finish. */
export function damage(state, side, amount, source) {
  const who = state[side];
  const absorbed = Math.min(who.shield, amount);
  who.shield -= absorbed;
  who.life -= amount - absorbed;
  state.events.push({ type: 'damage', side, amount, absorbed, source });
  if (who.life <= 0 && !state.winner) {
    who.life = Math.max(0, who.life);
    state.winner = side === 'you' ? 'rival' : 'you';
  }
}

/**
 * Resolve all three lanes. Returns the per-lane results so the renderer
 * can animate them one at a time; the state is already final.
 */
export function clash(state) {
  const results = [];
  for (let i = 0; i < LANES; i++) {
    const yours = lanePower(state.lanes[i].you);
    const theirs = lanePower(state.lanes[i].rival);
    const diff = yours - theirs;
    // A lane can deal at most 5: one stacked lane wins ground, not the duel.
    if (diff > 0) damage(state, 'rival', Math.min(diff, 5), 'lane');
    else if (diff < 0) damage(state, 'you', Math.min(-diff, 5), 'lane');
    results.push({ lane: i, yours, theirs, diff });
  }
  // Fatigue: every card that fought tires; spent cards crumble away.
  for (const lane of state.lanes) {
    for (const side of ['you', 'rival']) {
      lane[side] = lane[side].filter((c) => (c.powerNow -= 1) > 0);
    }
  }
  return results;
}

/** Three bonus cards to choose from between rounds. */
export function rollDraft(state) {
  const pool = shuffle(state.rng, CARD_POOL);
  state.draftChoices = pool.slice(0, 3).map(mint);
  return state.draftChoices;
}

export function takeDraft(state, card) {
  if (state.you.hand.length < HAND_MAX) state.you.hand.push(card);
  state.draftChoices = [];
}

/** Start the next round: energy grows, hands refill, combos reset. */
export function nextRound(state) {
  state.round++;
  for (const who of [state.you, state.rival]) {
    who.maxEnergy = Math.min(8, 2 + state.round);
    who.energy = who.maxEnergy;
    who.lastSuit = null;
    who.combo = 0;
    draw(state, who, 2);
  }
}

export function beginFirstRound(state) {
  state.you.maxEnergy = 3;
  state.you.energy = 3;
  // Vess moves second, so she opens with one extra energy.
  state.rival.maxEnergy = 4;
  state.rival.energy = 4;
  state.phase = 'play';
}
