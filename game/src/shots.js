// Screenshot states (?shot=start|play|draft|win|loss&seed=1): each one
// deals a rich, representative moment of a real duel — full hands, cards
// already fighting in the lanes, shields and combo marks up — so the
// cover and the contact sheet show the game at its most complete.

import { CARD_POOL, mint } from './cards.js';

const byId = (id) => CARD_POOL.find((c) => c.id === id);
const put = (state, side, lane, id, powerNow, combo = 0) => {
  const card = mint(byId(id));
  card.powerNow = powerNow;
  card.combo = combo;
  state.lanes[lane][side].push(card);
  return card;
};
const hand = (state, side, ids) => {
  state[side].hand = ids.map((id) => mint(byId(id)));
};

function midDuel(state) {
  state.round = 3;
  state.you.life = 14; state.you.shield = 3;
  state.you.energy = 4; state.you.maxEnergy = 5;
  state.rival.life = 11; state.rival.shield = 2;
  state.rival.energy = 2; state.rival.maxEnergy = 5;
  state.lanes = [{ you: [], rival: [] }, { you: [], rival: [] }, { you: [], rival: [] }];
  put(state, 'rival', 0, 'magma-warden', 5);
  put(state, 'rival', 1, 'wave-knight', 5);
  put(state, 'rival', 1, 'foam-sprite', 2);
  put(state, 'rival', 2, 'venom-bloom', 3);
  put(state, 'you', 0, 'oak-sentinel', 4);
  put(state, 'you', 0, 'briar-pup', 3, 1);
  put(state, 'you', 1, 'comet-rider', 4);
  put(state, 'you', 2, 'flare-dancer', 3);
  put(state, 'you', 2, 'cinder-imp', 3, 1);
  hand(state, 'you', ['pyre-leviathan', 'tide-oracle', 'gilded-warden', 'ember-fox', 'fern-scout']);
  hand(state, 'rival', ['abyss-herald', 'mist-thief', 'dawn-herald', 'spark-page']);
  state.log = [
    'Round 3 — your move.',
    'Briar Pup chains Thorn +1.',
    'Vess played Wave Knight.',
    'Centre lane 4 vs 7: danger!',
    'Chain Ember for combo.',
  ];
  return state;
}

export function applyShot(state, shot, ui) {
  if (shot === 'start') {
    state.phase = 'title';
  } else if (shot === 'play') {
    midDuel(state);
    state.phase = 'play';
    state.you.combo = 1;
    ui.selected = 3; // Ember Fox lifted, lanes glowing
    ui.message = 'Ember Fox selected — pick a lane (Q / W / E)';
  } else if (shot === 'draft') {
    midDuel(state);
    state.phase = 'draft';
    state.draftChoices = ['grove-titan', 'nova-seer', 'eclipse-lord'].map((id) => mint(byId(id)));
    ui.hoverDraft = 1;
  } else if (shot === 'win' || shot === 'end') {
    midDuel(state);
    state.phase = 'over';
    state.winner = 'you';
    state.round = 6;
    state.you.life = 9; state.rival.life = 0; state.rival.shield = 0;
    state.log.push('Pyre Leviathan burns for 2!', 'Vess falls — victory!');
  } else if (shot === 'loss') {
    midDuel(state);
    state.phase = 'over';
    state.winner = 'rival';
    state.round = 7;
    state.you.life = 0; state.you.shield = 0; state.rival.life = 7;
    state.log.push('Eclipse Lord steals your energy.', 'Your flame gutters out…');
  }
  return state;
}
