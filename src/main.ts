import '@fontsource/jost/500.css';
import '@fontsource/jost/600.css';
import './style.css';
import { COLS, ROWS } from './core/config';
import { apply, createGame, tick, type Action } from './core/game';
import { dealLetter } from './core/letters';
import { english, englishKeywords } from './dictionaries/english';
import { KEY_ACTIONS, REPEATABLE } from './input/keys';
import { createRepeater } from './input/repeater';
import { drawBoard, drawPreview, FONT, FONT_WEIGHT, turnDuration, type TurnFrame } from './render/canvas';
import { EFFECT_MS, scatter, sprinkle, type Effects, type Star } from './render/effects';

const MAX_FRAME_MS = 100;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const board = $<HTMLCanvasElement>('board');
const next = $<HTMLCanvasElement>('next');
const stage = $('stage');
const overlay = $('overlay');
const help = $<HTMLDialogElement>('help');

// ?seed=123 replays the same letters in the same order.
const fixedSeed = new URLSearchParams(location.search).get('seed');
const rules = { letters: dealLetter, words: english, keywords: englishKeywords };
const newGame = () => createGame(fixedSeed === null ? Date.now() : Number(fixedSeed), rules);

let game = newGame();
let paused = false;
let shownTurns = 0;
let turnStart = -Infinity;
let turnPieceId = 0;
let shownFound: unknown = null;
let flashStart = -Infinity;
let smileys: number[] = [];
let stars: Star[] = [];
let resumeAfterHelp = false;
let cellSize = 20;

const act = (action: Action) => {
  if (!paused) apply(game, action);
};
const repeater = createRepeater(act);

function setPaused(value: boolean) {
  paused = value && !game.over;
  repeater.clear();
}

function restart() {
  game = newGame();
  shownTurns = 0;
  turnStart = -Infinity;
  setPaused(false);
}

function openHelp() {
  if (help.open) return;
  resumeAfterHelp = !paused;
  setPaused(true);
  help.showModal();
}
help.addEventListener('close', () => {
  if (resumeAfterHelp) setPaused(false);
});

// Leaving the page keeps the game paused, whether or not help is open.
function interrupt() {
  resumeAfterHelp = false;
  setPaused(true);
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyH') {
    if (!e.repeat) help.open ? help.close() : openHelp();
    return;
  }
  // The open dialog keeps its own keys, including Esc to close and arrows to scroll.
  if (help.open) return;
  const onButton = e.target instanceof HTMLButtonElement;
  if (onButton && (e.code === 'Space' || e.code === 'Enter')) return;

  if (e.code === 'KeyN') {
    if (!e.repeat) restart();
    return;
  }
  if (game.over) {
    if (e.code === 'Enter') restart();
    if (e.code in KEY_ACTIONS) e.preventDefault();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) setPaused(!paused);
    return;
  }
  const action = KEY_ACTIONS[e.code];
  if (!action) return;
  e.preventDefault();
  if (e.repeat || paused) return;
  if (REPEATABLE.has(action)) repeater.press(e.code, action);
  else act(action);
});
window.addEventListener('keyup', (e) => repeater.release(e.code));
window.addEventListener('blur', interrupt);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interrupt();
});

function onButton(id: string, run: () => void) {
  const button = $<HTMLButtonElement>(id);
  button.addEventListener('click', (e) => {
    run();
    // A pointer click gives focus back, so Space keeps meaning hard drop.
    if (e.detail > 0) button.blur();
  });
}
onButton('pause', () => setPaused(!paused));
onButton('restart', restart);
onButton('open-help', openHelp);
onButton('resume', () => (game.over ? restart() : setPaused(false)));

function resize() {
  const fit = Math.floor(Math.min(stage.clientWidth / COLS, stage.clientHeight / ROWS));
  cellSize = Math.max(8, fit);
  board.style.width = `${cellSize * COLS}px`;
  board.style.height = `${cellSize * ROWS}px`;
}
new ResizeObserver(resize).observe(stage);

const setText = (el: HTMLElement, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};

// The board turn being shown, if any. Landing another square ends it at once.
function currentTurn(now: number): TurnFrame | null {
  if (game.boardTurns !== shownTurns) {
    shownTurns = game.boardTurns;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    turnStart = still ? -Infinity : now;
    turnPieceId = game.pieceId;
  }
  const turn = game.lastTurn;
  const elapsed = now - turnStart;
  if (!turn || game.pieceId !== turnPieceId || elapsed >= turnDuration(turn)) return null;
  return { turn, elapsed };
}

// The celebration for the latest scoring move; a newer word restarts it.
function currentEffects(now: number): Effects | null {
  if (game.found !== shownFound) {
    shownFound = game.found;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    flashStart = game.found.length > 0 && !still ? now : -Infinity;
    const empty = game.board.flatMap((cell, i) => (cell ? [] : [i]));
    const party = game.found.some((f) => f.word.length === 4);
    smileys = party ? scatter(empty) : [];
    stars = party ? sprinkle(empty) : [];
  }
  const elapsed = now - flashStart;
  return elapsed < EFFECT_MS ? { elapsed, smileys, stars } : null;
}

function render() {
  const now = performance.now();
  drawBoard(board, game, cellSize, currentEffects(now), currentTurn(now));
  drawPreview(next, game.next, next.clientWidth);
  setText($('keyword'), game.keyword.toUpperCase());
  setText($('score'), String(game.score));
  setText($('found'), game.found.map((f) => `${f.word} +${f.points}`).join('\n'));
  setText($('pause'), paused ? 'Resume' : 'Pause');
  overlay.hidden = !paused && !game.over;
  setText($('message'), game.over ? `Game over. You scored ${game.score}.` : 'Paused');
  setText($('resume'), game.over ? 'Play again' : 'Resume');
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
  last = now;
  if (!paused) {
    repeater.tick(dt);
    // Falling waits while the board turns; the keys still work.
    if (!currentTurn(performance.now())) tick(game, dt);
  }
  render();
  requestAnimationFrame(frame);
}

resize();
// Canvas text uses a web font only after it has loaded; the game starts either way.
document.fonts
  .load(`${FONT_WEIGHT} 20px ${FONT}`)
  .finally(() => requestAnimationFrame(frame));
