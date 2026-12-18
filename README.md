# Emberhand Duel — a tactical card duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/rohmansyah123/card-game-makefun/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/rohmansyah123/card-game-makefun/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete, original card game for the browser: duel **Vess the Ashen**
across three lanes with a hand of five cards. Twenty-eight named cards in
four suits — Ember (flame), Tide (drop), Thorn (leaf) and Star — each with
an energy cost, a lane power and an effect that fires when played (shield,
burn, draw, steal energy, heal, surge, rally). Every picture and sound is
generated in code; there are no image, font or audio assets and the game
makes no network requests.

## How to play

- You and Vess start at **20 life**. Each round your energy grows
  (3 → up to 8) and you draw back up. Play any cards you can afford into
  the three lanes, then **End Turn**.
- Vess answers card by card — her AI scores lane swings, lethal blocks,
  combo chains and effect value, so her intentions can be read and
  countered. Then every lane **clashes**: the stronger side deals the
  power difference as damage (max 5 per lane, shield absorbs first), and
  every card on the table tires by 1 power until it crumbles.
- **Combo:** chaining cards of the same suit in one turn adds +1 power
  per link. Sequencing a hand is a decision, not just spending energy.
- Between rounds you **draft 1 of 3 bonus cards**; Vess drafts too.
  Bring her life to 0 before she brings yours.
- Mouse: click a card, click a lane. Keyboard: **1–5** pick a card,
  **Q/W/E** (or ←/→ + Enter) choose the lane, **Space** ends the turn,
  **M** mutes. Cards fly, flip and burst into particles; sound is a small
  WebAudio synth (flips, clash thuds, shield chimes, win/lose jingles and
  a quiet pad under the duel).

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

The game is the static `game/` folder (plain HTML/CSS/JS modules, no build
step, works offline). `?seed=N` replays a duel deterministically;
`?shot=start|play|draft|win|loss&seed=1` shows the screenshot states.
`node main.ts` with `MAKEFUN_OUTPUT_DIR` set copies `game/` and
`screenshots/` out and writes the make.fun `dossier.json`.

## Structure

- `game/src/cards.js` — the four suits and the 28-card pool
- `game/src/state.js` — duel rules: lanes, clash, fatigue, draft, rounds
- `game/src/ai.js` — Vess's heuristic (lane swing, lethal, combo, value)
- `game/src/render.js` — canvas table, cards, HUD and all screens
- `game/src/input.js` — mouse and keyboard mapped to actions
- `game/src/audio.js` — synthesized WebAudio sound, no audio files
- `game/src/shots.js` — the representative screenshot states
- `game/src/main.js` — turn flow and animation wiring

---

<sub>Entered on [make.fun](https://make.fun/?ref=s5gdk4g7&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
