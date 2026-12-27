import { COLS, ROWS } from '../core/config';
import { faceOf, isUsable } from '../core/faces';
import { landingY, type Game } from '../core/game';
import type { Cell } from '../core/types';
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
function drawLetter(ctx: CanvasRenderingContext2D, cell: Cell, cx: number, cy: number, size: number) {
  const { letter, turn } = faceOf(cell);
  const fontSize = size * FONT_SCALE;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((turn * Math.PI) / 2);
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
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, size - 2, size - 2, size * 0.12);
  ctx.fill();
  drawLetter(ctx, cell, x + size / 2, y + size / 2, size);
}

export function drawBoard(
  canvas: HTMLCanvasElement,
  game: Game,
  size: number,
  effects: Effects | null = null,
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

  game.board.forEach((cell, i) => {
    if (cell) {
      const color = isUsable(cell) ? COLOR.tile : COLOR.invalid;
      drawTile(ctx, cell, (i % COLS) * size, Math.floor(i / COLS) * size, size, color);
    }
  });
  if (game.over) return;

  const { piece } = game;
  ctx.strokeStyle = COLOR.ghost;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(piece.x * size + 3, landingY(game) * size + 3, size - 6, size - 6, size * 0.1);
  ctx.stroke();
  const color = isUsable(piece.cell) ? COLOR.falling : COLOR.invalid;
  drawTile(ctx, piece.cell, piece.x * size, piece.y * size, size, color);
}

export function drawPreview(canvas: HTMLCanvasElement, cell: Cell, size: number) {
  const ctx = prepare(canvas, size, size);
  drawTile(ctx, cell, 0, 0, size, COLOR.tile);
}
