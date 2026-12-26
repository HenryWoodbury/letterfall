import '@fontsource/jost/500.css';
import '@fontsource/jost/600.css';
import './style.css';
import { COLS, ROWS } from './core/config';
import { apply, createGame, tick, type Action } from './core/game';
import { createGesture } from './input/gesture';
import { KEY_ACTIONS, REPEATABLE } from './input/keys';
import { createRepeater } from './input/repeater';
import { drawBoard, drawPreview, FONT, FONT_WEIGHT } from './render/canvas';

const MAX_FRAME_MS = 100;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const board = $<HTMLCanvasElement>('board');
const next = $<HTMLCanvasElement>('next');
const stage = $('stage');
const overlay = $('overlay');

// ?seed=123 replays the same letters in the same order.
const fixedSeed = new URLSearchParams(location.search).get('seed');
const newGame = () => createGame(fixedSeed === null ? Date.now() : Number(fixedSeed));

let game = newGame();
let paused = false;
let cellSize = 20;
let gesture: { id: number; pieceId: number; run: ReturnType<typeof createGesture> } | null = null;

const act = (action: Action) => {
  if (!paused) apply(game, action);
};
const repeater = createRepeater(act);

function setPaused(value: boolean) {
  paused = value && !game.over;
  repeater.clear();
  gesture = null;
}

function restart() {
  game = newGame();
  setPaused(false);
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const onButton = e.target instanceof HTMLButtonElement;
  if (onButton && (e.code === 'Space' || e.code === 'Enter')) return;

  if (game.over) {
    if (e.code === 'Enter' || e.code === 'KeyR') restart();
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
window.addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});

const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });

board.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || paused || game.over) return;
  const rect = board.getBoundingClientRect();
  const side = e.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
  gesture = {
    id: e.pointerId,
    pieceId: game.pieceId,
    run: createGesture(point(e), cellSize, side),
  };
  board.setPointerCapture(e.pointerId);
});

// The gesture, while it still steers the square it started on.
function live(e: PointerEvent) {
  return gesture?.id === e.pointerId && gesture.pieceId === game.pieceId ? gesture : null;
}

board.addEventListener('pointermove', (e) => {
  const g = live(e);
  if (g) for (const action of g.run.move(point(e))) act(action);
});
board.addEventListener('pointerup', (e) => {
  const action = live(e)?.run.end(point(e));
  if (action) act(action);
  gesture = null;
});
board.addEventListener('pointercancel', () => {
  gesture = null;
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

function render() {
  drawBoard(board, game, cellSize);
  drawPreview(next, game.next, next.clientWidth);
  setText($('score'), String(game.score));
  setText($('lines'), String(game.lines));
  setText($('level'), String(game.level));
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
    tick(game, dt);
  }
  render();
  requestAnimationFrame(frame);
}

resize();
// Canvas text uses a web font only after it has loaded; the game starts either way.
document.fonts
  .load(`${FONT_WEIGHT} 20px ${FONT}`)
  .finally(() => requestAnimationFrame(frame));
