// Pure logic for the "satisfying" scenes: things bump into each other and ONE slider per scene changes ONE physical
// property of one of them (s.value, 0..1). The world is tiny: discs { x, y, vx, vy, r, w } (w = 1 / mass, 0 = fixed),
// links that keep two discs at a fixed distance, a "home" that pulls a disc back where it started, fixed wall segments.
import { W, H } from './engine.js';

export const FLOOR = 262, WALL_X = 285;
const TICK = 1 / 120; // fixed physics step, whatever the frame rate
const G = 900; // gravity, px/s²
const SLOW = 60; // hits slower than this (px/s) do not bounce, so things come to rest
const REST = 2; // seconds of stillness before the scene replays on its own

const disc = (x, y, r, w, more) => ({ x, y, vx: 0, vy: 0, r, w, ...more });
const link = (a, b) => ({ a, b, len: Math.hypot(b.x - a.x, b.y - a.y) });
const balls = (s) => s.parts.filter((p) => p.ball);

// build: the fixed part of the scene and the slider's first value. apply: what the slider changes. launch: set it in motion.
const SCENE = {
  // A ball runs down a ramp into a wall. Slider: how hard the wall is, from glass (1) down to a curtain (0).
  wall: {
    build(s) {
      s.value = 1;
      s.bounce = 0.6;
      s.drag = 0.998; // the ball loses a little speed as it rolls, so it stops in the end
      s.segs = [[0, -H, 0, 140], [0, 140, 150, FLOOR], [0, FLOOR, 2 * W, FLOOR]]; // left edge, ramp, floor (runs off to the right)
      for (let y = 62; y < FLOOR; y += 8) s.parts.push(disc(WALL_X, y, 4, y === 62 ? 0 : 25, { soft: true, hx: WALL_X, hy: y })); // hangs from its top
      for (let i = 1; i < s.parts.length; i++) s.links.push(link(s.parts[i - 1], s.parts[i]));
    },
    apply(s) { s.hard = s.value ** 3; }, // share of the way home a wall piece goes back at every tick: 1 = it never moves
    launch(s, rng) {
      s.parts = s.parts.filter((p) => !p.ball);
      s.parts.push(disc(22, 70 + rng() * 30, 14, 1, { ball: true, k: Math.floor(rng() * 1000), vx: 30 }));
    },
  },
  // Newton's cradle. Slider: how bouncy the balls are, from steel (1) down to clay (0).
  cradle: {
    build(s) {
      s.value = 1;
      s.drag = 0.9997;
      for (let i = 0; i < 5; i++) {
        const pin = disc(W / 2 + (i - 2) * 32, 50, 0, 0, { soft: true });
        const ball = disc(pin.x, 190, 16, 1, { ball: true, k: i });
        s.parts.push(pin, ball);
        s.links.push(link(pin, ball));
      }
    },
    apply(s) { s.bounce = s.value; },
    launch(s, rng) { // everything back at rest, then one or two balls lifted on the left
      const lifted = 1 + Math.floor(rng() * 2);
      s.links.forEach(({ a, b, len }, i) => {
        const angle = i < lifted ? 0.95 : 0;
        Object.assign(b, { x: a.x - len * Math.sin(angle), y: a.y + len * Math.cos(angle), vx: 0, vy: 0 });
      });
    },
  },
  // Beads on a table around a magnet, seen from above. Slider: the magnet, from pushing away (0) to pulling in (1).
  magnet: {
    build(s, rng) {
      s.value = 0.9;
      s.gravity = 0;
      s.drag = 0.975; // the table slows the beads down
      s.bounce = 0.3;
      s.segs = [[0, 0, W, 0], [W, 0, W, H], [W, H, 0, H], [0, H, 0, 0]];
      s.parts.push(disc(W / 2, H / 2, 22, 0, { magnet: true }));
      for (let i = 0; i < 36; i++) s.parts.push(disc(20 + rng() * (W - 40), 20 + rng() * (H - 40), 7, 1, { ball: true, k: i }));
    },
    apply(s) { s.pull = s.value * 2 - 1; },
    launch(s, rng) { // a flick in a random direction for every bead
      for (const p of balls(s)) { const a = rng() * 6.283, v = 250 + rng() * 250; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; }
    },
  },
};
export const SCENES = Object.keys(SCENE);

function setScene(s, scene) {
  Object.assign(s, { scene, parts: [], links: [], segs: [], hard: 0, pull: 0, bounce: 0.5, gravity: 1, drag: 0.9995 });
  SCENE[scene].build(s, s.rng);
  setValue(s, s.value);
  poke(s);
  return s;
}

// status makes it a normal engine game; it "wins" when the player goes back, which returns to the end screen.
export const createState = (spec, rng = Math.random) => setScene({ status: 'playing', rng, acc: 0 }, SCENES[0]);
export const nextScene = (s) => setScene(s, SCENES[(SCENES.indexOf(s.scene) + 1) % SCENES.length]);
export function setValue(s, v) { s.value = Math.min(1, Math.max(0, +v || 0)); SCENE[s.scene].apply(s); }
export function poke(s) { SCENE[s.scene].launch(s, s.rng); s.quiet = 0; } // a tap on the canvas: play it again now
export const stop = (s) => { s.status = 'won'; };

export function step(s, dt) {
  if (s.status !== 'playing') return;
  for (s.acc += dt; s.acc >= TICK; s.acc -= TICK) tick(s);
  const busy = balls(s).some((p) => p.x < W + 40 && Math.hypot(p.vx, p.vy) > 15);
  s.quiet = busy ? 0 : s.quiet + dt;
  if (s.quiet > REST) poke(s);
}

// Moving a disc also changes its speed, so a pulled or linked disc keeps swinging instead of teleporting.
function nudge(p, dx, dy) { p.x += dx; p.y += dy; p.vx += dx / TICK; p.vy += dy / TICK; }

function tick(s) {
  const { parts } = s;
  for (const p of parts) {
    if (!p.w) continue;
    if (s.pull && p.ball) {
      const dx = W / 2 - p.x, dy = H / 2 - p.y, d = Math.max(30, Math.hypot(dx, dy)), a = (s.pull * 40000 * TICK) / d / d;
      p.vx += dx * a; p.vy += dy * a;
    }
    p.vy += G * s.gravity * TICK;
    const drag = p.soft ? 0.985 : s.drag; // cloth settles fast
    p.vx *= drag; p.vy *= drag;
    p.x += p.vx * TICK; p.y += p.vy * TICK;
    if (p.hx !== undefined) nudge(p, (p.hx - p.x) * s.hard, (p.hy - p.y) * s.hard);
  }
  for (let pass = 0; pass < 6; pass++) { // a few passes so a hit travels along a row of touching balls
    for (const { a, b, len } of s.links) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - len) / d / (a.w + b.w);
      nudge(a, dx * f * a.w, dy * f * a.w);
      nudge(b, -dx * f * b.w, -dy * f * b.w);
    }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (!(parts[i].soft && parts[j].soft)) hit(s, parts[i], parts[j]);
    for (const p of parts) if (p.w && !p.soft) for (const seg of s.segs) hitWall(s, p, seg);
  }
}

function hit(s, a, b) {
  const wa = a.w * (a.soft ? 1 - s.hard : 1), wb = b.w * (b.soft ? 1 - s.hard : 1); // a hard wall piece does not give way
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d;
  if (over < -0.5 || wa + wb === 0) return; // -0.5: balls at rest that just touch still pass the hit on
  const nx = dx / d, ny = dy / d;
  if (over > 0) { a.x -= (nx * over * wa) / (wa + wb); a.y -= (ny * over * wa) / (wa + wb); b.x += (nx * over * wb) / (wa + wb); b.y += (ny * over * wb) / (wa + wb); }
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vn >= 0) return;
  const j = ((1 + (vn < -SLOW ? s.bounce : 0)) * vn) / (wa + wb);
  a.vx += j * wa * nx; a.vy += j * wa * ny;
  b.vx -= j * wb * nx; b.vy -= j * wb * ny;
}

function hitWall(s, p, [x1, y1, x2, y2]) {
  const ex = x2 - x1, ey = y2 - y1, t = Math.min(1, Math.max(0, ((p.x - x1) * ex + (p.y - y1) * ey) / (ex * ex + ey * ey)));
  const dx = p.x - x1 - ex * t, dy = p.y - y1 - ey * t, d = Math.hypot(dx, dy) || 1;
  if (d >= p.r) return;
  const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
  p.x += nx * (p.r - d); p.y += ny * (p.r - d);
  if (vn < 0) { const k = (1 + (vn < -SLOW ? s.bounce : 0)) * vn; p.vx -= k * nx; p.vy -= k * ny; }
}
