import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, setValue, nextScene, poke, stop, SCENES, WALL_X } from '../public/satisfylogic.js';
import { STRINGS } from '../public/i18n.js';

const rng = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (s, sec, each = () => {}) => { for (let t = 0; t < sec; t += 1 / 60) { step(s, 1 / 60); each(s); } };
const scene = (name, value) => { const s = createState({}, rng()); while (s.scene !== name) nextScene(s); setValue(s, value); poke(s); return s; };
const balls = (s) => s.parts.filter((p) => p.ball);

test('wall: glass stops the ball, a curtain lets it through', () => {
  let far = 0;
  run(scene('wall', 1), 6, (s) => { far = Math.max(far, ...balls(s).map((b) => b.x)); });
  assert.ok(far > WALL_X - 30 && far < WALL_X, `glass: the ball reached x=${far}`);
  far = 0;
  run(scene('wall', 0), 3, (s) => { far = Math.max(far, ...balls(s).map((b) => b.x)); });
  assert.ok(far > WALL_X + 60, `curtain: the ball reached x=${far}`);
});

test('cradle: steel passes the hit to the last ball, clay keeps the balls together', () => {
  const gap = (value) => { // widest gap between the last two balls
    let g = 0;
    run(scene('cradle', value), 3, (s) => { const b = balls(s); g = Math.max(g, b[4].x - b[3].x); });
    return g;
  };
  assert.ok(gap(1) > 60, `steel: ${gap(1)}`);
  assert.ok(gap(0) < 34, `clay: ${gap(0)}`);
});

test('magnet: pulling gathers the beads, pushing sends them away', () => {
  const spread = (value) => { // mean distance from the magnet after 4 s
    const s = scene('magnet', value), m = s.parts.find((p) => p.magnet);
    run(s, 4);
    return balls(s).reduce((sum, b) => sum + Math.hypot(b.x - m.x, b.y - m.y), 0) / balls(s).length;
  };
  assert.ok(spread(1) < 80 && spread(0) > 150, `pull ${spread(1)}, push ${spread(0)}`);
});

test('every scene stays on its feet at any slider value, and replays on its own', () => {
  for (const name of SCENES) for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    const s = scene(name, v);
    run(s, 20, () => { for (const p of s.parts) assert.ok(Number.isFinite(p.x + p.y) && Math.abs(p.x) < 2000 && Math.abs(p.y) < 2000, `${name} ${v}`); });
    for (const l of s.links) assert.ok(Math.abs(Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) - l.len) < 1, `${name} ${v}: a link stretched`);
  }
});

test('the slider is clamped, Next goes round the scenes, Back ends it', () => {
  const s = createState({}, rng());
  setValue(s, 7); assert.equal(s.value, 1);
  setValue(s, 'x'); assert.equal(s.value, 0);
  const seen = SCENES.map(() => { const name = s.scene; nextScene(s); return name; });
  assert.deepEqual(seen, SCENES);
  assert.equal(s.scene, SCENES[0]);
  stop(s); assert.equal(s.status, 'won');
});

test('every scene has its slider texts in both languages', () => {
  for (const lang of ['en', 'it']) for (const name of SCENES) for (const k of ['', '.lo', '.hi']) assert.ok(STRINGS[lang][`satisfy.${name}${k}`], `${lang} satisfy.${name}${k}`);
});
