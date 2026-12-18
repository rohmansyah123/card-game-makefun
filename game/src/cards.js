// The card pool: four original suits told apart by colour AND shape, and
// twenty-eight named cards. Every card has an energy cost, a lane power,
// and one keyword effect that fires the moment it is played.

export const SUITS = {
  ember: { name: 'Ember', shape: 'flame', color: '#ff7a3c', deep: '#8a2f12', pale: '#ffd9c2' },
  tide:  { name: 'Tide',  shape: 'drop',  color: '#3fa9e0', deep: '#144a73', pale: '#cdeafb' },
  thorn: { name: 'Thorn', shape: 'leaf',  color: '#57c96b', deep: '#1d5c2e', pale: '#d3f4da' },
  star:  { name: 'Star',  shape: 'star',  color: '#f2c94c', deep: '#7a5510', pale: '#fdf0c4' },
};

export const EFFECT_TEXT = {
  shield: (n) => `Shield +${n}`,
  burn:   (n) => `Burn ${n} to rival`,
  draw:   (n) => `Draw ${n} card${n > 1 ? 's' : ''}`,
  steal:  (n) => `Steal ${n} energy`,
  heal:   (n) => `Heal ${n} life`,
  surge:  (n) => `Gain ${n} energy`,
  rally:  (n) => `Lane allies +${n}`,
};

// id, name, suit, cost, power, effect, amount
const ROWS = [
  ['cinder-imp',    'Cinder Imp',    'ember', 1, 2, 'burn', 1],
  ['ash-runner',    'Ash Runner',    'ember', 1, 3, 'surge', 1],
  ['coal-brute',    'Coal Brute',    'ember', 2, 4, 'burn', 1],
  ['flare-dancer',  'Flare Dancer',  'ember', 2, 3, 'draw', 1],
  ['magma-warden',  'Magma Warden',  'ember', 3, 5, 'shield', 3],
  ['pyre-leviathan','Pyre Leviathan','ember', 4, 7, 'burn', 2],
  ['ember-fox',     'Ember Fox',     'ember', 2, 3, 'steal', 1],

  ['foam-sprite',   'Foam Sprite',   'tide', 1, 2, 'draw', 1],
  ['reef-guard',    'Reef Guard',    'tide', 1, 3, 'shield', 2],
  ['mist-thief',    'Mist Thief',    'tide', 2, 3, 'steal', 1],
  ['tide-oracle',   'Tide Oracle',   'tide', 2, 2, 'draw', 2],
  ['wave-knight',   'Wave Knight',   'tide', 3, 5, 'heal', 2],
  ['abyss-herald',  'Abyss Herald',  'tide', 4, 6, 'steal', 2],
  ['pearl-mender',  'Pearl Mender',  'tide', 2, 3, 'heal', 3],

  ['briar-pup',     'Briar Pup',     'thorn', 1, 2, 'rally', 1],
  ['fern-scout',    'Fern Scout',    'thorn', 1, 3, 'draw', 1],
  ['oak-sentinel',  'Oak Sentinel',  'thorn', 2, 4, 'shield', 2],
  ['venom-bloom',   'Venom Bloom',   'thorn', 2, 3, 'burn', 2],
  ['grove-titan',   'Grove Titan',   'thorn', 4, 7, 'heal', 2],
  ['thorn-duelist', 'Thorn Duelist', 'thorn', 3, 5, 'rally', 1],
  ['moss-apothecary','Moss Apothecary','thorn', 2, 2, 'heal', 4],

  ['spark-page',    'Spark Page',    'star', 1, 2, 'surge', 1],
  ['comet-rider',   'Comet Rider',   'star', 2, 4, 'surge', 1],
  ['dawn-herald',   'Dawn Herald',   'star', 2, 3, 'shield', 3],
  ['nova-seer',     'Nova Seer',     'star', 3, 4, 'draw', 2],
  ['eclipse-lord',  'Eclipse Lord',  'star', 4, 7, 'steal', 1],
  ['gilded-warden', 'Gilded Warden', 'star', 3, 5, 'shield', 4],
  ['meteor-imp',    'Meteor Imp',    'star', 1, 3, 'burn', 1],
];

export const CARD_POOL = ROWS.map(([id, name, suit, cost, power, effect, amount]) =>
  ({ id, name, suit, cost, power, effect, amount }));

let uid = 0;
/** A fresh copy of a pool card, with its own identity and current power. */
export function mint(template) {
  return { ...template, uid: ++uid, powerNow: template.power, combo: 0 };
}
