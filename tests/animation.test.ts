import { describe, expect, it } from 'vitest';
import { createAnimation, ROTATE_MS, SLIDE_MS } from '../src/render/animation';
import { EFFECT_MS } from '../src/render/effects';
import { bottom, drop, newGame, put, spell } from './helpers';

// Spells the keyword beside one other square, which a clockwise turn leaves at `x`.
const turned = (x: number) => {
  const game = newGame({ keywords: ['cat'] });
  put(game, x, bottom, 'T');
  spell(game, 'cat');
  return game;
};
const moving = () => createAnimation(() => false);

describe('board turn timing', () => {
  it('moves only when the clock is advanced', () => {
    const game = turned(5);
    const animation = moving();
    expect(animation.turn(game)?.elapsed).toBe(0);
    expect(animation.turn(game)?.elapsed).toBe(0);
    animation.advance(100);
    expect(animation.turn(game)?.elapsed).toBe(100);
  });

  it.each([
    ['rotation and slide when a square has room to fall', 5, ROTATE_MS + SLIDE_MS],
    ['rotation alone when nothing can fall', 9, ROTATE_MS],
  ])('lasts for the %s', (_, x, duration) => {
    const game = turned(x);
    const animation = moving();
    animation.turn(game);
    animation.advance(duration - 1);
    expect(animation.turn(game)).not.toBeNull();
    animation.advance(1);
    expect(animation.turn(game)).toBeNull();
  });

  it('ends as soon as another square lands', () => {
    const game = turned(5);
    const animation = moving();
    animation.turn(game);
    drop(game, 8, 0, 'B');
    expect(animation.turn(game)).toBeNull();
  });
});

describe('celebration timing', () => {
  it('runs on the clock, restarts for a newer word, then ends', () => {
    const game = newGame({ words: ['dog'] });
    const animation = moving();
    spell(game, 'dog');
    expect(animation.effects(game)?.elapsed).toBe(0);
    animation.advance(500);
    expect(animation.effects(game)?.elapsed).toBe(500);
    spell(game, 'dog');
    expect(animation.effects(game)?.elapsed).toBe(0);
    animation.advance(EFFECT_MS);
    expect(animation.effects(game)).toBeNull();
  });

  it.each([
    ['dog', false],
    ['frog', true],
  ])('brings faces and stars for %s: %s', (word, party) => {
    const game = newGame({ words: [word] });
    spell(game, word);
    const effects = moving().effects(game)!;
    expect(effects.smileys.length > 0).toBe(party);
    expect(effects.stars.length > 0).toBe(party);
  });

  it('shows nothing with reduced motion', () => {
    const game = turned(5);
    const animation = createAnimation(() => true);
    expect(animation.turn(game)).toBeNull();
    expect(animation.effects(game)).toBeNull();
  });

  it('forgets the last game when a new one starts', () => {
    const animation = moving();
    const old = turned(5);
    animation.turn(old);
    animation.effects(old);
    const fresh = newGame();
    expect(animation.turn(fresh)).toBeNull();
    expect(animation.effects(fresh)).toBeNull();
  });
});
