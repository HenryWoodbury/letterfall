import { COLS, ROWS } from '../core/config';
import { faceOf, isUsable, turnsIntoLetter } from '../core/faces';
import { landingY, type BoardTurn, type Game } from '../core/game';
import type { Board, Cell } from '../core/types';
import { drawSmileys, drawStars, drawSweep, type Effects } from './effects';

export const FONT = 'Jost';
export const FONT_WEIGHT = 500;
const FONT_SCALE = 0.68;

const COLOR = {
  board: '#00573f',
  grid: '#0d654d',
  tile: '#ffffff',
  falling: '#ffc80a',
  invalid: '#7db7ff',
  ink: '#000000',
  ghost: 'rgba(255, 255, 255, 0.55)',
};

// Matches the backing store to the CSS size and returns a context in CSS pixels.
function prepare(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

// Centres the glyph on its ink, so a turned letter stays in the middle of its tile.
function drawLetter(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  cx: number,
  cy: number,
  size: number,
  lean: number,
) {
  const { letter, turn } = faceOf(cell);
  const fontSize = size * FONT_SCALE;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((turn * Math.PI) / 2 + lean);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `${FONT_WEIGHT} ${fontSize}px ${FONT}`;
  const m = ctx.measureText(letter);
  ctx.fillText(
    letter,
    -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  );
  ctx.restore();
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  x: number,
  y: number,
  size: number,
  color: string,
  lean = 0,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, size - 2, size - 2, size * 0.12);
  ctx.fill();
  drawLetter(ctx, cell, x + size / 2, y + size / 2, size, lean);
}

const ROTATE_MS = 400;
const SLIDE_MS = 250;

// The row each square of a turned board falls to, by board index.
function landingRows(board: Board): number[] {
  const rows: number[] = [];
  for (let x = 0; x < COLS; x++) {
    let free = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y * COLS + x]) rows[y * COLS + x] = free--;
    }
  }
  return rows;
}

// How long a turn takes to show; the slide is skipped when nothing has room to fall.
export function turnDuration({ turned }: BoardTurn): number {
  const falls = landingRows(turned).some((row, i) => row !== Math.floor(i / COLS));
  return ROTATE_MS + (falls ? SLIDE_MS : 0);
}

const landedColor = (cell: Cell) => (isUsable(cell) ? COLOR.tile : COLOR.invalid);

// Squares travel round with the board; only those that can change letter lean with it.
function drawRotation(ctx: CanvasRenderingContext2D, turn: BoardTurn, size: number, t: number) {
  const angle = turn.spin * ((1 - Math.cos(t * Math.PI)) / 2) * (Math.PI / 2);
  // Shrinks mid-turn so that the corners stay on the canvas.
  const scale = 1 / (Math.cos(angle) + Math.abs(Math.sin(angle)));
  const middle = (size * COLS) / 2;
  ctx.save();
  ctx.translate(middle, middle);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.translate(-middle, -middle);
  turn.before.forEach((cell, i) => {
    if (!cell) return;
    const x = (i % COLS) * size;
    const y = Math.floor(i / COLS) * size;
    const lean = turnsIntoLetter(cell.letter) ? 0 : -angle;
    drawTile(ctx, cell, x, y, size, landedColor(cell), lean);
  });
  ctx.restore();
}

function drawSlide(ctx: CanvasRenderingContext2D, board: Board, size: number, t: number) {
  const landing = landingRows(board);
  board.forEach((cell, i) => {
    if (!cell) return;
    const from = Math.floor(i / COLS);
    const row = from + (landing[i]! - from) * t * t;
    drawTile(ctx, cell, (i % COLS) * size, row * size, size, landedColor(cell));
  });
}

export interface TurnFrame {
  turn: BoardTurn;
  elapsed: number;
}

export function drawBoard(
  canvas: HTMLCanvasElement,
  game: Game,
  size: number,
  effects: Effects | null = null,
  turning: TurnFrame | null = null,
) {
  const ctx = prepare(canvas, size * COLS, size * ROWS);
  ctx.fillStyle = COLOR.board;
  ctx.fillRect(0, 0, size * COLS, size * ROWS);
  ctx.fillStyle = COLOR.grid;
  for (let x = 1; x < COLS; x++) ctx.fillRect(x * size, 0, 1, size * ROWS);
  for (let y = 1; y < ROWS; y++) ctx.fillRect(0, y * size, size * COLS, 1);
  if (effects) {
    drawSweep(ctx, size, effects.elapsed);
    drawSmileys(ctx, size, effects);
    drawStars(ctx, size, effects);
  }

  if (turning) {
    const { turn, elapsed } = turning;
    if (elapsed < ROTATE_MS) drawRotation(ctx, turn, size, elapsed / ROTATE_MS);
    else drawSlide(ctx, turn.turned, size, (elapsed - ROTATE_MS) / SLIDE_MS);
  } else {
    game.board.forEach((cell, i) => {
      if (!cell) return;
      const x = (i % COLS) * size;
      drawTile(ctx, cell, x, Math.floor(i / COLS) * size, size, landedColor(cell));
    });
  }
  if (game.over) return;

  const { piece } = game;
  // The landing outline waits until the board has settled.
  if (!turning) {
    ctx.strokeStyle = COLOR.ghost;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(piece.x * size + 3, landingY(game) * size + 3, size - 6, size - 6, size * 0.1);
    ctx.stroke();
  }
  const color = isUsable(piece.cell) ? COLOR.falling : COLOR.invalid;
  drawTile(ctx, piece.cell, piece.x * size, piece.y * size, size, color);
}

export function drawPreview(canvas: HTMLCanvasElement, cell: Cell, size: number) {
  const ctx = prepare(canvas, size, size);
  drawTile(ctx, cell, 0, 0, size, COLOR.tile);
}
