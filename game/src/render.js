// Canvas rendering for Emberhand Duel: a felt table, three lanes, big
// readable cards (cost gem, suit shape, power), life/energy HUD, and the
// title, draft, victory and defeat screens. Also owns the layout rects
// that input.js hit-tests against, plus particles and floating numbers.

import { SUITS, EFFECT_TEXT } from './cards.js';
import { lanePower, START_LIFE } from './state.js';

export const W = 1280;
export const H = 800;

const LANE_CX = [392, 650, 908];
export const laneRect = (i, side) => ({
  x: LANE_CX[i] - 118, y: side === 'rival' ? 122 : 342, w: 236, h: 150,
});
export const handRect = (i, count) => {
  const w = 140, gap = 14, total = count * w + (count - 1) * gap;
  return { x: 650 - total / 2 + i * (w + gap), y: 556, w, h: 200 };
};
export const rivalHandRect = (i, count) => {
  const w = 66, step = 46, total = w + (count - 1) * step;
  return { x: 650 - total / 2 + i * step, y: 8, w, h: 90 };
};
export const END_TURN = { x: 1068, y: 556, w: 188, h: 88 };
export const MUTE_BTN = { x: 1068, y: 660, w: 188, h: 44 };
export const PLAY_BTN = { x: 490, y: 640, w: 300, h: 72 };
export const AGAIN_BTN = { x: 490, y: 560, w: 300, h: 68 };
export const draftRect = (i) => ({ x: 650 - 250 + i * 178 - 79, y: 250, w: 158, h: 226 });

// ---------- small helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, { align = 'center', weight = '700', font = 'system-ui, sans-serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function suitShape(ctx, shape, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 'flame') {
    // A leaning outer tongue with a notch, so it reads as fire, not a leaf.
    ctx.moveTo(cx + s * 0.28, cy - s);
    ctx.bezierCurveTo(cx + s * 0.3, cy - s * 0.45, cx + s * 0.85, cy - s * 0.2, cx + s * 0.72, cy + s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.6, cy + s * 0.8, cx + s * 0.3, cy + s, cx, cy + s);
    ctx.bezierCurveTo(cx - s * 0.55, cy + s, cx - s * 0.85, cy + s * 0.55, cx - s * 0.7, cy + s * 0.05);
    ctx.bezierCurveTo(cx - s * 0.6, cy - s * 0.3, cx - s * 0.25, cy - s * 0.42, cx - s * 0.18, cy - s * 0.72);
    ctx.bezierCurveTo(cx - s * 0.02, cy - s * 0.5, cx + s * 0.1, cy - s * 0.62, cx + s * 0.28, cy - s);
  } else if (shape === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.bezierCurveTo(cx + s * 0.75, cy + s * 0.1, cx + s * 0.62, cy + s, cx, cy + s);
    ctx.bezierCurveTo(cx - s * 0.62, cy + s, cx - s * 0.75, cy + s * 0.1, cx, cy - s);
  } else if (shape === 'leaf') {
    ctx.moveTo(cx - s * 0.7, cy + s * 0.8);
    ctx.bezierCurveTo(cx - s * 0.7, cy - s * 0.5, cx + s * 0.2, cy - s, cx + s * 0.8, cy - s * 0.9);
    ctx.bezierCurveTo(cx + s * 0.8, cy + s * 0.4, cx + s * 0.1, cy + s * 0.85, cx - s * 0.7, cy + s * 0.8);
  } else { // star
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
}

// ---------- cards ----------

export function drawCard(ctx, x, y, w, h, card, opts = {}) {
  const suit = SUITS[card.suit];
  const r = Math.min(14, w * 0.1);
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // shadow + body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 3, y + 6, w, h, r); ctx.fill();
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#fdf6e9'); body.addColorStop(1, suit.pale);
  ctx.fillStyle = body;
  rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : suit.deep;
  rr(ctx, x, y, w, h, r); ctx.stroke();
  if (opts.selected) {
    ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 22;
    rr(ctx, x, y, w, h, r); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // name band
  ctx.fillStyle = suit.deep;
  rr(ctx, x + 4, y + 4, w - 8, h * 0.16, r * 0.7); ctx.fill();
  // Name sits right of the cost gem and shrinks to fit, never under it.
  const gemR = Math.max(13, w * 0.14);
  const nameX = x + gemR * 2.05;
  const nameAvail = w - gemR * 2.05 - (w >= 130 ? 26 : 8);
  let nameSize = Math.max(9, Math.min(16, w * 0.115));
  ctx.font = `800 ${nameSize}px system-ui, sans-serif`;
  while (ctx.measureText(card.name).width > nameAvail && nameSize > 8) {
    nameSize -= 0.5;
    ctx.font = `800 ${nameSize}px system-ui, sans-serif`;
  }
  let name = card.name;
  while (ctx.measureText(name).width > nameAvail && name.length > 4) name = name.slice(0, -2);
  if (name !== card.name) name = name.trim() + '…';
  text(ctx, name, nameX, y + 4 + h * 0.08, nameSize, '#fff7e8', { align: 'left', weight: '800' });
  // art window: suit gradient, big shape, sparkle dots
  const ay = y + h * 0.2, ah = h * 0.4;
  const art = ctx.createLinearGradient(x, ay, x + w, ay + ah);
  art.addColorStop(0, suit.color); art.addColorStop(1, suit.deep);
  ctx.fillStyle = art;
  rr(ctx, x + 7, ay, w - 14, ah, 8); ctx.fill();
  suitShape(ctx, suit.shape, x + w / 2, ay + ah / 2, ah * 0.36, 'rgba(255,255,255,0.92)');
  if (suit.shape === 'flame') {
    suitShape(ctx, 'flame', x + w / 2, ay + ah * 0.62, ah * 0.17, 'rgba(255,150,60,0.85)');
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 7; i++) {
    const dx = x + 14 + ((i * 37 + card.uid * 13) % Math.max(20, w - 28));
    const dy = ay + 8 + ((i * 23 + card.uid * 7) % Math.max(12, ah - 16));
    ctx.beginPath(); ctx.arc(dx, dy, 2, 0, Math.PI * 2); ctx.fill();
  }
  // effect line
  text(ctx, EFFECT_TEXT[card.effect](card.amount), x + w / 2, y + h * 0.685,
    Math.max(10, w * 0.1), '#3a2a1a', { weight: '700' });
  text(ctx, suit.name.toUpperCase(), x + w / 2, y + h * 0.76,
    Math.max(8, w * 0.068), suit.deep, { weight: '800' });
  // power, bottom-left, huge
  const power = card.powerNow ?? card.power;
  text(ctx, String(power), x + w * 0.24, y + h * 0.885, Math.max(20, w * 0.3),
    power > card.power ? '#1d7a34' : power < card.power ? '#b03a2e' : '#241a10',
    { weight: '900' });
  text(ctx, 'POWER', x + w * 0.24, y + h * 0.952, Math.max(7, w * 0.06), '#6b5a44', { weight: '800' });
  if (card.combo > 0) {
    text(ctx, `COMBO +${card.combo}`, x + w * 0.68, y + h * 0.9,
      Math.max(9, w * 0.085), '#b8860b', { weight: '900' });
  }
  // cost gem, top-left overlapping the band
  const gr = Math.max(13, w * 0.14);
  ctx.beginPath(); ctx.arc(x + gr * 0.9, y + gr * 0.9, gr, 0, Math.PI * 2);
  ctx.fillStyle = '#2b6cb0'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#cfe8ff'; ctx.stroke();
  text(ctx, String(card.cost), x + gr * 0.9, y + gr * 0.92, gr * 1.15, '#ffffff', { weight: '900' });
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h) {
  const r = Math.min(10, w * 0.12);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x + 2, y + 4, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#4a2358'); g.addColorStop(1, '#24102e');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a24d';
  rr(ctx, x, y, w, h, r); ctx.stroke();
  rr(ctx, x + 6, y + 6, w - 12, h - 12, r * 0.7);
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(201,162,77,0.6)'; ctx.stroke();
  suitShape(ctx, 'flame', x + w / 2, y + h / 2, Math.min(w, h) * 0.26, '#e8b34b');
}

// ---------- table ----------

function drawBackground(ctx, t) {
  const g = ctx.createRadialGradient(650, 400, 120, 650, 400, 900);
  g.addColorStop(0, '#2e4a3f'); g.addColorStop(0.55, '#1e332b'); g.addColorStop(1, '#101c17');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // felt vignette + drifting embers
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, H - 10, W, 10);
  for (let i = 0; i < 42; i++) {
    const ex = (i * 173) % W;
    const ey = H - ((i * 97 + t * 0.014 * (1 + (i % 3))) % H);
    ctx.fillStyle = `rgba(255,${150 + (i % 60)},70,${0.1 + 0.12 * Math.sin(t * 0.002 + i)})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,22,20,0.82)';
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,0.55)';
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function lifeBar(ctx, x, y, w, life, shield) {
  ctx.fillStyle = '#3a1512'; rr(ctx, x, y, w, 22, 8); ctx.fill();
  const frac = Math.max(0, life / START_LIFE);
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#c0392b'); g.addColorStop(1, '#e74c3c');
  ctx.fillStyle = g;
  if (frac > 0) { rr(ctx, x, y, Math.max(18, w * frac), 22, 8); ctx.fill(); }
  text(ctx, `LIFE ${life} / ${START_LIFE}`, x + w / 2, y + 11, 15, '#ffffff', { weight: '900' });
  if (shield > 0) {
    ctx.fillStyle = '#2b6cb0';
    rr(ctx, x + w - 74, y - 26, 74, 22, 8); ctx.fill();
    text(ctx, `SHIELD ${shield}`, x + w - 37, y - 15, 13, '#eaf6ff', { weight: '900' });
  }
}

function energyPips(ctx, x, y, energy, maxEnergy) {
  text(ctx, 'ENERGY', x, y, 12, '#bcd6c9', { align: 'left', weight: '800' });
  for (let i = 0; i < Math.max(maxEnergy, energy); i++) {
    ctx.beginPath();
    ctx.arc(x + 66 + i * 21, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < energy ? '#57b6e8' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(180,225,255,0.8)'; ctx.stroke();
  }
  text(ctx, `${energy}/${maxEnergy}`, x + 66 + Math.max(maxEnergy, energy) * 21 + 6, y, 14,
    '#dff2ff', { align: 'left', weight: '900' });
}

function duelistPanel(ctx, x, y, title, who, accent) {
  panel(ctx, x, y, 218, 148);
  suitShape(ctx, 'flame', x + 26, y + 30, 15, accent);
  text(ctx, title, x + 48, y + 30, 17, '#fdf3da', { align: 'left', weight: '900' });
  lifeBar(ctx, x + 16, y + 62, 186, who.life, who.shield);
  energyPips(ctx, x + 16, y + 108, who.energy, who.maxEnergy);
  text(ctx, `Hand ${who.hand.length} · Deck ${who.deck.length}`, x + 16, y + 132, 12,
    '#9fb8ab', { align: 'left', weight: '600' });
}

function drawLanes(ctx, state, ui, t) {
  const names = ['LEFT LANE', 'CENTRE LANE', 'RIGHT LANE'];
  for (let i = 0; i < 3; i++) {
    for (const side of ['rival', 'you']) {
      const r = laneRect(i, side);
      const highlight = ui.selected !== null && side === 'you' && state.phase === 'play';
      const hovered = highlight && ui.hoverLane === i;
      ctx.fillStyle = hovered ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.045)';
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = hovered ? 4 : 2;
      ctx.strokeStyle = highlight ? 'rgba(255,217,77,0.85)' : 'rgba(255,255,255,0.16)';
      ctx.setLineDash(highlight ? [] : [7, 7]);
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
      ctx.setLineDash([]);
      const cards = state.lanes[i][side].filter((c) => !ui.hidden.has(c.uid));
      if (cards.length === 0) {
        text(ctx, side === 'you' ? 'play a card here' : 'empty', r.x + r.w / 2, r.y + r.h / 2,
          14, 'rgba(255,255,255,0.35)', { weight: '600' });
      }
      const cw = 94, ch = 134, step = cards.length > 1 ? Math.min(56, (r.w - cw - 16) / (cards.length - 1)) : 0;
      const totalW = cw + step * (cards.length - 1);
      cards.forEach((card, k) => {
        drawCard(ctx, r.x + (r.w - totalW) / 2 + k * step, r.y + 8, cw, ch, card);
      });
    }
    // clash totals band between the two rows
    const yours = lanePower(state.lanes[i].you);
    const theirs = lanePower(state.lanes[i].rival);
    const cx = LANE_CX[i];
    const flash = ui.clashFlash && ui.clashFlash.lane === i && t < ui.clashFlash.until;
    ctx.fillStyle = flash ? 'rgba(255,140,60,0.9)' : 'rgba(10,16,14,0.85)';
    rr(ctx, cx - 86, 280, 172, 52, 14); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,0.6)';
    rr(ctx, cx - 86, 280, 172, 52, 14); ctx.stroke();
    text(ctx, String(theirs), cx - 44, 300, 30, theirs > yours ? '#ff9d7a' : '#e8e2d4', { weight: '900' });
    text(ctx, 'VS', cx, 300, 15, '#c9a24d', { weight: '900' });
    text(ctx, String(yours), cx + 44, 300, yours > theirs ? '#8be89b' : '#e8e2d4', { weight: '900' });
    text(ctx, names[i], cx, 322, 10, '#9fb8ab', { weight: '800' });
  }
}

function drawTable(ctx, state, ui, t) {
  drawBackground(ctx, t);
  duelistPanel(ctx, 18, 18, 'VESS THE ASHEN', state.rival, '#c9a24d');
  duelistPanel(ctx, 18, 556, 'YOU · EMBERHAND', state.you, '#ff7a3c');
  // round + phase panel, left middle
  panel(ctx, 18, 182, 218, 150);
  text(ctx, `ROUND ${state.round}`, 127, 214, 26, '#fdf3da', { weight: '900' });
  const phaseText = {
    play: 'Your move', rival: 'Vess is playing…', clash: 'Lanes clash!',
    draft: 'Draft a bonus', over: 'Duel over', title: '',
  }[state.phase];
  text(ctx, phaseText, 127, 246, 16, '#ffd94d', { weight: '800' });
  text(ctx, 'Win a lane to deal', 127, 278, 13, '#bcd6c9', { weight: '600' });
  text(ctx, 'the difference as damage.', 127, 297, 13, '#bcd6c9', { weight: '600' });
  if (state.you.combo > 0 && state.phase === 'play') {
    text(ctx, `COMBO CHAIN +${state.you.combo}`, 127, 318, 14, '#ffb84d', { weight: '900' });
  }
  // rival hand backs
  state.rival.hand.forEach((_, i) => {
    const r = rivalHandRect(i, state.rival.hand.length);
    drawCardBack(ctx, r.x, r.y, r.w, r.h);
  });
  if (state.rival.hand.length) {
    text(ctx, "RIVAL'S HAND", 650, 110, 10, 'rgba(255,255,255,0.6)', { weight: '800' });
  }
  drawLanes(ctx, state, ui, t);
  // message line
  if (ui.message) text(ctx, ui.message, 650, 524, 19, '#fdf3da', { weight: '800' });
  // player hand
  state.you.hand.forEach((card, i) => {
    const r = handRect(i, state.you.hand.length);
    const lift = ui.selected === i ? -26 : ui.hoverHand === i ? -12 : 0;
    drawCard(ctx, r.x, r.y + lift, r.w, r.h, card, {
      selected: ui.selected === i,
      dim: state.phase === 'play' && card.cost > state.you.energy,
    });
    // key hint chip
    ctx.fillStyle = 'rgba(10,16,14,0.85)';
    ctx.beginPath(); ctx.arc(r.x + r.w - 14, r.y + lift + 14, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), r.x + r.w - 14, r.y + lift + 14, 13, '#ffd94d', { weight: '900' });
  });
  // right rail: log + end turn + mute
  panel(ctx, 1052, 18, 210, 300);
  text(ctx, 'DUEL LOG', 1157, 42, 14, '#c9a24d', { weight: '900' });
  state.log.slice(-11).forEach((line, i) => {
    let shown = line;
    ctx.font = '600 12.5px system-ui, sans-serif';
    while (ctx.measureText(shown).width > 182 && shown.length > 6) shown = shown.slice(0, -2);
    if (shown !== line) shown = shown.trim() + '…';
    text(ctx, shown, 1066, 70 + i * 22, 12.5, '#d8e6dc', { align: 'left', weight: '600' });
  });
  panel(ctx, 1052, 332, 210, 160);
  text(ctx, 'KEYS', 1157, 354, 14, '#c9a24d', { weight: '900' });
  ['1–5  pick a card', 'Q W E  choose lane', '← → + Enter  lane', 'Space  end turn', 'M  mute'].forEach((line, i) => {
    text(ctx, line, 1066, 382 + i * 22, 13, '#d8e6dc', { align: 'left', weight: '600' });
  });
  const canEnd = state.phase === 'play';
  ctx.fillStyle = canEnd ? '#b8541e' : 'rgba(90,90,90,0.5)';
  rr(ctx, END_TURN.x, END_TURN.y, END_TURN.w, END_TURN.h, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = canEnd ? '#ffd94d' : 'rgba(255,255,255,0.25)';
  rr(ctx, END_TURN.x, END_TURN.y, END_TURN.w, END_TURN.h, 16); ctx.stroke();
  text(ctx, 'END TURN', END_TURN.x + END_TURN.w / 2, END_TURN.y + 34, 24, '#fff7e8', { weight: '900' });
  text(ctx, 'Space', END_TURN.x + END_TURN.w / 2, END_TURN.y + 62, 13, 'rgba(255,247,232,0.8)', { weight: '700' });
  ctx.fillStyle = 'rgba(16,22,20,0.82)';
  rr(ctx, MUTE_BTN.x, MUTE_BTN.y, MUTE_BTN.w, MUTE_BTN.h, 12); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,0.55)';
  rr(ctx, MUTE_BTN.x, MUTE_BTN.y, MUTE_BTN.w, MUTE_BTN.h, 12); ctx.stroke();
  text(ctx, ui.muted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', MUTE_BTN.x + MUTE_BTN.w / 2,
    MUTE_BTN.y + MUTE_BTN.h / 2, 15, '#fdf3da', { weight: '800' });
}

// ---------- overlays ----------

function drawTitle(ctx, state, ui, t, sampleCards) {
  drawBackground(ctx, t);
  text(ctx, 'EMBERHAND DUEL', 640, 104, 74, '#fdf3da',
    { weight: '900', font: 'Georgia, "Times New Roman", serif' });
  text(ctx, 'A tactical card duel against Vess the Ashen — three lanes, one flame.', 640, 152, 20, '#ffd9a8', { weight: '600' });
  // fanned sample cards, one per suit
  sampleCards.forEach((card, i) => {
    ctx.save();
    ctx.translate(640 + (i - 1.5) * 168, 330);
    ctx.rotate((i - 1.5) * 0.07);
    drawCard(ctx, -74, -106, 148, 212, card);
    ctx.restore();
  });
  panel(ctx, 300, 462, 680, 150);
  const lines = [
    'Play cards into 3 lanes. When you end your turn, each lane clashes:',
    'the stronger side deals the difference as damage (max 5, shield first).',
    'Chain the same suit in one turn for combo power. Cards tire each round.',
    'Between rounds, draft 1 bonus card. Bring Vess from 20 life to 0!',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 492 + i * 27, 17, '#e6f0e8', { weight: '600' }));
  ctx.fillStyle = '#b8541e';
  rr(ctx, PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd94d';
  rr(ctx, PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h, 16); ctx.stroke();
  text(ctx, '▶  START DUEL', 640, PLAY_BTN.y + 36, 28, '#fff7e8', { weight: '900' });
  text(ctx, 'Mouse or keys 1–5 + Q/W/E · Space ends turn · M mutes', 640, 748, 15, '#9fb8ab', { weight: '600' });
}

function drawDraft(ctx, state, ui) {
  ctx.fillStyle = 'rgba(8,10,14,0.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'CHOOSE A BONUS CARD', 640, 150, 44, '#fdf3da',
    { weight: '900', font: 'Georgia, "Times New Roman", serif' });
  text(ctx, `Round ${state.round} survived — pick 1 of 3 to add to your hand (keys 1–3)`, 640, 196, 18, '#ffd9a8', { weight: '600' });
  state.draftChoices.forEach((card, i) => {
    const r = draftRect(i);
    const lift = ui.hoverDraft === i ? -14 : 0;
    drawCard(ctx, r.x, r.y + lift, r.w, r.h, card, { selected: ui.hoverDraft === i });
    ctx.fillStyle = 'rgba(10,16,14,0.85)';
    ctx.beginPath(); ctx.arc(r.x + r.w - 16, r.y + lift + 16, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), r.x + r.w - 16, r.y + lift + 16, 14, '#ffd94d', { weight: '900' });
  });
  text(ctx, `Your life ${state.you.life} · Vess ${state.rival.life} · next round energy ${Math.min(8, 3 + state.round)}`,
    640, 540, 17, '#d8e6dc', { weight: '700' });
}

function drawEnd(ctx, state, ui, t) {
  drawTable(ctx, state, ui, t);
  ctx.fillStyle = 'rgba(8,10,14,0.66)'; ctx.fillRect(0, 0, W, H);
  const won = state.winner === 'you';
  panel(ctx, 330, 190, 620, 300);
  suitShape(ctx, 'flame', 640, 262, 34, won ? '#ffb84d' : '#7a7f8a');
  text(ctx, won ? 'VICTORY!' : 'DEFEAT', 640, 336, 64, won ? '#ffd94d' : '#c8ccd4',
    { weight: '900', font: 'Georgia, "Times New Roman", serif' });
  text(ctx, won
    ? `Vess the Ashen is scattered to the wind in ${state.round} rounds.`
    : `Vess keeps the flame this time — the duel lasted ${state.round} rounds.`,
    640, 392, 18, '#e6f0e8', { weight: '600' });
  text(ctx, `Final life — You ${state.you.life} · Vess ${state.rival.life}`, 640, 428, 18, '#ffd9a8', { weight: '800' });
  ctx.fillStyle = '#b8541e';
  rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd94d';
  rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 16); ctx.stroke();
  text(ctx, '↻  DUEL AGAIN', 640, AGAIN_BTN.y + 34, 25, '#fff7e8', { weight: '900' });
}

// ---------- effects & main draw ----------

export function spawnParticles(ui, x, y, color, count = 18, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    ui.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.7 + Math.random() * 0.5, age: 0, color, r: 2 + Math.random() * 3.5,
    });
  }
}

export function spawnFloater(ui, x, y, str, color) {
  ui.floaters.push({ x, y, str, color, age: 0, life: 1.25 });
}

export function updateFx(ui, dt) {
  for (const p of ui.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 340 * dt;
  }
  ui.particles = ui.particles.filter((p) => p.age < p.life);
  for (const f of ui.floaters) { f.age += dt; f.y -= 46 * dt; }
  ui.floaters = ui.floaters.filter((f) => f.age < f.life);
  ui.anims = ui.anims.filter((a) => performance.now() - a.start < a.dur);
}

function drawFx(ctx, ui, t) {
  // flying cards (play animations), easing out, optional flip squash
  for (const a of ui.anims) {
    const k = Math.min(1, (t - a.start) / a.dur);
    const e = 1 - Math.pow(1 - k, 3);
    const x = a.from.x + (a.to.x - a.from.x) * e;
    const y = a.from.y + (a.to.y - a.from.y) * e - Math.sin(k * Math.PI) * 46;
    const w = a.from.w + (a.to.w - a.from.w) * e;
    const h = a.from.h + (a.to.h - a.from.h) * e;
    if (a.flip && k < 0.5) {
      const squash = Math.abs(1 - k * 2);
      ctx.save();
      ctx.translate(x + w / 2, 0); ctx.scale(Math.max(0.06, squash), 1); ctx.translate(-(x + w / 2), 0);
      drawCardBack(ctx, x, y, w, h);
      ctx.restore();
    } else if (a.flip) {
      const squash = Math.abs(k * 2 - 1);
      ctx.save();
      ctx.translate(x + w / 2, 0); ctx.scale(Math.max(0.06, squash), 1); ctx.translate(-(x + w / 2), 0);
      drawCard(ctx, x, y, w, h, a.card);
      ctx.restore();
    } else {
      drawCard(ctx, x, y, w, h, a.card);
    }
  }
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    text(ctx, f.str, f.x, f.y, 30, f.color, { weight: '900' });
  }
  ctx.globalAlpha = 1;
}

export function draw(ctx, state, ui, t, sampleCards) {
  ctx.save();
  if (ui.shakeUntil && t < ui.shakeUntil) {
    const m = 7 * (ui.shakeUntil - t) / 320;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  if (state.phase === 'title') drawTitle(ctx, state, ui, t, sampleCards);
  else if (state.phase === 'over') drawEnd(ctx, state, ui, t);
  else {
    drawTable(ctx, state, ui, t);
    if (state.phase === 'draft') drawDraft(ctx, state, ui);
  }
  drawFx(ctx, ui, t);
  ctx.restore();
}
