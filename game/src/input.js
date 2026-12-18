// Mouse and keyboard input. Everything is expressed as small actions
// (pick card, play into lane, end turn, draft, mute…) that main.js
// applies to the state; this file only maps pixels and keys to actions.

import { W, H, handRect, laneRect, draftRect, END_TURN, MUTE_BTN, PLAY_BTN, AGAIN_BTN } from './render.js';

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function attachInput(canvas, getState, ui, act) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * W,
      y: (ev.clientY - rect.top) / rect.height * H,
    };
  }

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = toGame(ev);
    const state = getState();
    ui.hoverHand = null; ui.hoverLane = null; ui.hoverDraft = null;
    if (state.phase === 'play') {
      state.you.hand.forEach((_, i) => {
        if (inside(handRect(i, state.you.hand.length), x, y)) ui.hoverHand = i;
      });
      for (let i = 0; i < 3; i++) {
        if (inside(laneRect(i, 'you'), x, y)) ui.hoverLane = i;
      }
    } else if (state.phase === 'draft') {
      state.draftChoices.forEach((_, i) => {
        if (inside(draftRect(i), x, y)) ui.hoverDraft = i;
      });
    }
  });

  canvas.addEventListener('pointerdown', (ev) => {
    const { x, y } = toGame(ev);
    const state = getState();
    act('wake'); // first gesture unlocks audio
    if (inside(MUTE_BTN, x, y) && state.phase !== 'title') return act('mute');
    if (state.phase === 'title') {
      if (inside(PLAY_BTN, x, y)) act('start');
      return;
    }
    if (state.phase === 'over') {
      if (inside(AGAIN_BTN, x, y)) act('restart');
      return;
    }
    if (state.phase === 'draft') {
      for (let i = 0; i < state.draftChoices.length; i++) {
        if (inside(draftRect(i), x, y)) return act('draft', i);
      }
      return;
    }
    if (state.phase !== 'play') return;
    if (inside(END_TURN, x, y)) return act('endTurn');
    for (let i = 0; i < state.you.hand.length; i++) {
      if (inside(handRect(i, state.you.hand.length), x, y)) return act('pick', i);
    }
    for (let i = 0; i < 3; i++) {
      if (inside(laneRect(i, 'you'), x, y)) return act('lane', i);
    }
    act('pick', null);
  });

  window.addEventListener('keydown', (ev) => {
    const state = getState();
    const key = ev.key.toLowerCase();
    act('wake');
    if (key === 'm') return act('mute');
    if (state.phase === 'title') {
      if (key === 'enter' || key === ' ') { ev.preventDefault(); act('start'); }
      return;
    }
    if (state.phase === 'over') {
      if (key === 'enter' || key === 'r' || key === ' ') { ev.preventDefault(); act('restart'); }
      return;
    }
    if (state.phase === 'draft') {
      const n = Number(key);
      if (n >= 1 && n <= state.draftChoices.length) act('draft', n - 1);
      return;
    }
    if (state.phase !== 'play') return;
    if (key === ' ') { ev.preventDefault(); return act('endTurn'); }
    if (key === 'escape') return act('pick', null);
    const n = Number(key);
    if (n >= 1 && n <= 5) return act('pick', n - 1);
    const laneKeys = { q: 0, w: 1, e: 2 };
    if (key in laneKeys) return act('lane', laneKeys[key]);
    if (key === 'arrowleft' || key === 'arrowright') {
      ev.preventDefault();
      const cur = ui.focusLane ?? 1;
      ui.focusLane = Math.max(0, Math.min(2, cur + (key === 'arrowleft' ? -1 : 1)));
      ui.hoverLane = ui.focusLane;
      return;
    }
    if (key === 'enter') return act('lane', ui.focusLane ?? 1);
  });
}
