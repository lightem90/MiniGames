// "Satisfying" scenes, opened from the end screen: things bump into each other, one slider changes one physical property.
// No HUD, no score, no sound. The slider and the buttons under the canvas are wired in app.js.
import { createState, step, poke, setValue, nextScene, stop, FLOOR } from './satisfylogic.js';
import { run, W, H } from './engine.js';

const THINGS = ['🏀', '🍊', '🎾', '🍉', '⚽', '🧶']; // what runs into the wall, a new one every time
const line = (ctx, pts) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke(); };

export function init(canvas, params) {
  const state = createState(params.spec);
  const game = run(canvas, params, {
    state,
    step,
    calm: true,
    score: () => 0,
    hud: () => '',
    down: poke, // a tap plays the scene again
    draw(ctx, s, { pal, sprite }) {
      ctx.lineCap = ctx.lineJoin = 'round';
      if (s.scene === 'wall') {
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; // ramp and floor
        ctx.beginPath(); ctx.moveTo(0, 140); ctx.lineTo(150, FLOOR); ctx.lineTo(W, FLOOR); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
        const wall = s.parts.filter((p) => p.soft);
        ctx.lineWidth = 9; // cloth under, glass over: the slider fades one into the other
        ctx.strokeStyle = pal.accent; ctx.globalAlpha = 1 - s.value; line(ctx, wall);
        ctx.strokeStyle = '#e4f8ff'; ctx.globalAlpha = s.value * 0.8; line(ctx, wall);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; line(ctx, wall.map((p) => ({ x: p.x - 2.5, y: p.y })));
        ctx.globalAlpha = 1;
      }
      if (s.scene === 'cradle') {
        ctx.strokeStyle = pal.ink; ctx.lineWidth = 6; line(ctx, [s.links[0].a, s.links.at(-1).a]);
        ctx.lineWidth = 1.5; for (const l of s.links) line(ctx, [l.a, l.b]);
      }
      for (const p of s.parts) {
        if (p.magnet) sprite('emoji:🧲', '', p.x, p.y, p.r, pal.ink);
        if (p.ball) sprite(s.scene === 'wall' ? `emoji:${THINGS[p.k % THINGS.length]}` : '', '', p.x, p.y, p.r, pal.colors[p.k % pal.colors.length]);
      }
    },
  });
  // what the controls need: the scene on show, its slider (0..1), next scene, back to the end screen
  return Object.assign(game, { state, set: (v) => setValue(state, v), next: () => nextScene(state), stop: () => stop(state) });
}
