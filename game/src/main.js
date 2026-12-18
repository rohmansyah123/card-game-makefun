// Emberhand Duel — entry point. Wires state, rival AI, rendering, input
// and sound into the turn flow: you play, Vess answers card by card, the
// lanes clash one at a time, then a draft pick opens the next round.

import { CARD_POOL, mint } from './cards.js';
import { makeRng, seedFromUrl } from './random.js';
import {
  newGame, beginFirstRound, playCard, clash, rollDraft, takeDraft,
  nextRound, lanePower, LANES,
} from './state.js';
import { rivalNextPlay, rivalDraft } from './ai.js';
import {
  W, H, draw, handRect, laneRect, rivalHandRect,
  spawnParticles, spawnFloater, updateFx,
} from './render.js';
import { attachInput } from './input.js';
import { sfx, setMuted, startPad } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let seed = seedFromUrl();
let state = newGame(makeRng(seed));
const ui = {
  selected: null, hoverHand: null, hoverLane: null, hoverDraft: null,
  focusLane: 1, message: '', particles: [], floaters: [], anims: [],
  hidden: new Set(), clashFlash: null, shakeUntil: 0, muted: false,
};
const sampleCards = ['magma-warden', 'abyss-herald', 'grove-titan', 'eclipse-lord']
  .map((id) => mint(CARD_POOL.find((c) => c.id === id)));

if (shot) applyShot(state, shot, ui);
else state.phase = 'title';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.splice(0, state.log.length - 30);
  status.textContent = line;
}

function laneSlotRect(lane, side, card) {
  const r = laneRect(lane, side);
  const cards = state.lanes[lane][side];
  const idx = Math.max(0, cards.indexOf(card));
  const step = cards.length > 1 ? Math.min(56, (r.w - 94 - 16) / (cards.length - 1)) : 0;
  const totalW = 94 + step * (cards.length - 1);
  return { x: r.x + (r.w - totalW) / 2 + idx * step, y: r.y + 8, w: 94, h: 134 };
}

function fly(card, from, lane, side, flip = false) {
  ui.hidden.add(card.uid);
  ui.anims.push({
    card, from, to: laneSlotRect(lane, side, card),
    start: performance.now(), dur: flip ? 560 : 420, flip,
  });
  setTimeout(() => ui.hidden.delete(card.uid), flip ? 560 : 420);
}

function effectFeedback(side, card) {
  const foe = side === 'you' ? 'rival' : 'you';
  const foeName = foe === 'you' ? 'You' : 'Vess';
  switch (card.effect) {
    case 'shield': sfx.shield(); log(`${card.name}: shield +${card.amount}.`); break;
    case 'burn': sfx.burn(); log(`${card.name} burns ${foeName} for ${card.amount}.`); break;
    case 'draw': sfx.draw(); log(`${card.name}: draw ${card.amount}.`); break;
    case 'steal': sfx.steal(); log(`${card.name} steals ${card.amount} energy.`); break;
    case 'heal': sfx.heal(); log(`${card.name}: heal ${card.amount}.`); break;
    case 'surge': sfx.select(); log(`${card.name}: +${card.amount} energy.`); break;
    case 'rally': sfx.shield(); log(`${card.name} rallies its lane +${card.amount}.`); break;
  }
}

function checkOver() {
  if (!state.winner || state.phase === 'over') return false;
  state.phase = 'over';
  ui.selected = null;
  if (state.winner === 'you') {
    sfx.win();
    log('Vess falls — victory!');
    for (let i = 0; i < 5; i++) {
      setTimeout(() => spawnParticles(ui, 340 + i * 150, 300, ['#ffd94d', '#ff7a3c', '#57c96b', '#3fa9e0'][i % 4], 34, 320), i * 160);
    }
  } else {
    sfx.lose();
    log('Your flame gutters out…');
    ui.shakeUntil = performance.now() + 320;
  }
  return true;
}

function doPlay(side, card, lane, fromRect) {
  const comboBefore = state[side].combo;
  if (!playCard(state, side, card, lane)) return false;
  fly(card, fromRect, lane, side, side === 'rival');
  if (side === 'rival') sfx.flip(); else sfx.place();
  if (card.combo > 0) {
    setTimeout(() => sfx.combo(card.combo), 180);
    spawnFloater(ui, laneRect(lane, side).x + 118, laneRect(lane, side).y - 6,
      `COMBO +${card.combo}`, '#ffb84d');
    log(`${side === 'you' ? 'You' : 'Vess'} chain ${card.suit} — combo +${card.combo}!`);
  }
  void comboBefore;
  effectFeedback(side, card);
  return true;
}

async function endTurn() {
  if (state.phase !== 'play') return;
  ui.selected = null;
  state.phase = 'rival';
  ui.message = 'Vess the Ashen answers…';
  log('You end your turn.');
  await sleep(520);

  // Vess plays one card at a time so each choice can be read.
  for (;;) {
    const next = rivalNextPlay(state);
    if (!next) break;
    const from = rivalHandRect(
      Math.max(0, state.rival.hand.indexOf(next.card)), state.rival.hand.length);
    doPlay('rival', next.card, next.lane, from);
    log(`Vess plays ${next.card.name} → lane ${next.lane + 1}.`);
    await sleep(720);
    if (checkOver()) return;
  }
  if (checkOver()) return;

  // Lanes clash left to right; preview the diffs, then apply for real.
  state.phase = 'clash';
  ui.message = 'The lanes clash!';
  const preview = [];
  for (let i = 0; i < LANES; i++) {
    preview.push(lanePower(state.lanes[i].you) - lanePower(state.lanes[i].rival));
  }
  for (let i = 0; i < LANES; i++) {
    const diff = preview[i];
    ui.clashFlash = { lane: i, until: performance.now() + 620 };
    if (diff !== 0) {
      sfx.clash();
      const hurtSide = diff > 0 ? 'rival' : 'you';
      const r = laneRect(i, hurtSide);
      spawnParticles(ui, r.x + r.w / 2, r.y + r.h / 2, diff > 0 ? '#8be89b' : '#ff9d7a', 24, 260);
      spawnFloater(ui, r.x + r.w / 2, r.y + (hurtSide === 'you' ? -14 : r.h + 24),
        `-${Math.min(Math.abs(diff), 5)} LIFE`, diff > 0 ? '#8be89b' : '#ff9d7a');
      if (hurtSide === 'you') ui.shakeUntil = performance.now() + 300;
      log(`Lane ${i + 1}: ${diff > 0 ? 'you win' : 'Vess wins'} by ${Math.abs(diff)}.`);
    } else {
      log(`Lane ${i + 1}: dead even.`);
    }
    await sleep(640);
  }
  clash(state);
  state.events.length = 0;
  if (checkOver()) return;

  // Draft a bonus card, then the next round begins.
  rollDraft(state);
  state.phase = 'draft';
  ui.message = '';
  sfx.draft();
  log('Draft a bonus card.');
}

async function doDraft(index) {
  if (state.phase !== 'draft') return;
  const card = state.draftChoices[index];
  if (!card) return;
  takeDraft(state, card);
  sfx.draft();
  log(`You draft ${card.name}.`);
  state.phase = 'clash'; // brief beat while Vess drafts too
  ui.message = 'Vess drafts in secret…';
  await sleep(560);
  rivalDraft(state, rollDraft(state));
  state.draftChoices = [];
  nextRound(state);
  state.phase = 'play';
  ui.message = `Round ${state.round} — energy ${state.you.energy}. Your move.`;
  log(`Round ${state.round} begins.`);
  sfx.draw();
}

function startDuel() {
  beginFirstRound(state);
  ui.message = 'Round 1 — play cards, then End Turn.';
  log('The duel begins. Good luck!');
  sfx.draft();
  startPad();
}

function act(action, arg) {
  if (action === 'wake') { if (state.phase !== 'title') startPad(); return; }
  if (action === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    return;
  }
  if (action === 'start') return startDuel();
  if (action === 'restart') {
    seed = (Date.now() % 2147483647);
    state = newGame(makeRng(seed));
    ui.selected = null; ui.hidden.clear(); ui.anims = [];
    return startDuel();
  }
  if (action === 'draft') return void doDraft(arg);
  if (action === 'endTurn') return void endTurn();
  if (action === 'pick') {
    if (arg === null || arg >= state.you.hand.length) { ui.selected = null; return; }
    const card = state.you.hand[arg];
    if (card.cost > state.you.energy) {
      sfx.denied();
      ui.message = `${card.name} costs ${card.cost} energy — you have ${state.you.energy}.`;
      return;
    }
    ui.selected = ui.selected === arg ? null : arg;
    if (ui.selected !== null) {
      sfx.select();
      ui.message = `${card.name} selected — pick a lane (Q / W / E)`;
    } else ui.message = '';
    return;
  }
  if (action === 'lane') {
    if (ui.selected === null) {
      ui.message = 'Pick a card from your hand first (1–5).';
      return;
    }
    const card = state.you.hand[ui.selected];
    const from = handRect(ui.selected, state.you.hand.length);
    ui.selected = null;
    if (doPlay('you', card, arg, from)) {
      log(`You play ${card.name} → lane ${arg + 1}.`);
      ui.message = state.you.energy > 0
        ? 'Play more, or End Turn (Space).' : 'Out of energy — End Turn (Space).';
      checkOver();
    }
  }
}

attachInput(canvas, () => state, ui, act);

// Letterbox the 1280×800 stage into any window, crisp on retina.
function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
  canvas.dataset.dpr = String(dpr);
}
window.addEventListener('resize', fit);
fit();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateFx(ui, dt);
  const dpr = Number(canvas.dataset.dpr || 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0d1411';
  ctx.fillRect(0, 0, W, H);
  draw(ctx, state, ui, now, sampleCards);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for automated play-tests (read-only state snapshot).
window.__emberhand = {
  snapshot: () => ({
    phase: state.phase, round: state.round, winner: state.winner,
    you: { life: state.you.life, energy: state.you.energy, hand: state.you.hand.length },
    rival: { life: state.rival.life, energy: state.rival.energy, hand: state.rival.hand.length },
    lanes: state.lanes.map((l) => [lanePower(l.you), lanePower(l.rival)]),
  }),
  act,
};
