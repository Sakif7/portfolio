// Every move and pose of his, as numbers over time. Change a number, run `node scripts/moves/bake.mjs <name>`, look at him.
//
// Metres, degrees, seconds. x: to his left. y: up. z: the way he faces. A track is a list of [time, what is so at that time];
// each value runs smoothly through the times that name it.
//
//   body     x y z   where his hips are        lean yaw roll   hips: forward, turned left, tipped to his right
//            bend chest tip   the same for the chest           nod face   the head: down, turned left
//   feet     frx frz fry   ball of the right foot and its turn-out   frp   heel up (+) or toes up (-)   frl   height off the ground
//            flx flz fly flp fll   the same for the left
//   blade    q: blade(A, E), where the tip points and where the sharp side looks, or cutAt(plane, degrees), a cut on its way: 0 points straight ahead
//            p: where the end of the handle is
//   hands    r, l: { a: hold, b: next hold, k: 0 to 1 on the way from a to b, arc: a detour on the way }
//            holds: grip (the handle), case (the scabbard), hang (loose at his side), or one of the move's own under `anchors`
//   sheath   the scabbard: tilt down, out from the body, back along itself. inCase: how far the blade is drawn out of it
//   step     how far the whole man moves on, for the cuts
//
// Wrists are not set here: the workshop tries every way of holding on through the whole move and takes the one a person could do.
import { track, turns, swing, line, blade, cutAt, v3, D2R, mix, cl, st, GAITS } from './workshop.mjs';

// the ready stance, sword out: everything starts and ends here
const G = { x: 0, y: .885, z: 0, lean: 3, yaw: 6, roll: 0, bend: 2, chest: -2, tip: 0, nod: -1, face: 0, frx: -.12, frz: .39, fry: -3, frp: 0, frl: 0, flx: .125, flz: -.055, fly: 6, flp: 16, fll: 0 };
const el = (d) => blade([0, Math.sin(d * D2R), Math.cos(d * D2R)], [0, -Math.cos(d * D2R), Math.sin(d * D2R)]), GQ = el(40), GP = [0, .945, .285];
// body from a track of numbers; r: how far the whole man has moved on
const put = (S, b, r = 0) => S.M.body({ ...b, fr: [b.frx, b.frz - r, b.fry, b.frp, b.frl], fl: [b.flx, b.flz - r, b.fly, b.flp, b.fll] });
const step = (keys) => line(keys);
export const MOVES = {};
const add = (name, o) => { MOVES[name] = { name, ...o }; };
const both = { r: { a: 'grip' }, l: { a: 'grip' } };

// ---- sword out, waiting
add('sword_idle', { sec: 4, loop: true, at(t, S) { const w = t / 4 * 2 * Math.PI, b = Math.sin(w), c = Math.sin(w + 1.1), d = Math.sin(2 * w + .5); put(S, { ...G, y: G.y + .004 * b, x: .006 * c, z: .004 * d, bend: 2 - 1.2 * b, chest: -2 + .8 * c, nod: -1 + .6 * b, roll: .5 * c, flp: 16 + 1.5 * d }); return { q: blade([.012 * c, Math.sin((40 + 1.1 * c) * D2R), Math.cos((40 + 1.1 * c) * D2R)], [.02, -Math.cos(40 * D2R), Math.sin(40 * D2R)]), p: v3([.002 * c, GP[1] + .005 * b + .003 * c, GP[2] + .003 * d]), out: 1, sheath: {}, ...both }; } });

// ---- the three cuts: right shoulder to left hip, left shoulder to right hip, then a long step and a level sweep
const L1 = [.46, -.89, 0], L2 = [-.48, -.877, 0], L3 = [.97, -.22, 0];
const END1 = { q: cutAt(L1, 29), p: [.045, .895, .315] }, END2 = { q: cutAt(L2, 25), p: [-.12, .905, .27] };
const B1 = { x: .03, y: .845, z: .045, lean: 9, yaw: 22, roll: 1, bend: 18, chest: 38, tip: -3, nod: 9, face: 6 }, B2 = { x: -.02, y: .85, z: .035, lean: 8, yaw: -8, roll: -1, bend: 14, chest: -20, tip: 3, nod: 8, face: -4 };
const feet0 = (o = {}) => ({ frx: G.frx, frz: G.frz, fry: G.fry, frp: 0, frl: 0, flx: G.flx, flz: G.flz, fly: G.fly, flp: 18, fll: 0, ...o });
{
  const S1 = .28, b = track([
    [0, G],
    [.13, { y: .872, z: -.035, yaw: -4, chest: -20, lean: 1, bend: 0, tip: 3, flp: 6 }],
    [.24, { x: -.01, y: .862, z: -.05, yaw: -12, chest: -32, lean: -2, bend: -4, tip: 5, nod: 3, face: 4, flp: 0, frz: G.frz, frl: 0, frp: 0 }],
    [.31, { frz: G.frz + .17, frl: .035, frp: -12 }],
    [.375, { y: .862, z: .02, yaw: 4, chest: -2, lean: 5, bend: 8, tip: 1, frz: G.frz + S1, frl: 0, frp: -5, flz: G.flz, flp: 26, fll: 0 }],
    [.42, { frp: 0 }],
    [.48, B1],
    [.52, { ...B1, flz: G.flz + S1 * .55, flp: 24, fll: .012 }],
    [.60, { ...B1, flz: G.flz + S1 * .9, flp: 18, fll: 0 }],
    [.95, { ...G, frz: G.frz + S1, flz: G.flz + S1 }],
    [1.2, { ...G, frz: G.frz + S1, flz: G.flz + S1 }],
  ]), r = step([
    [0, 0],
    [.2, 0],
    [.50, S1 * .82],
    [.68, S1],
    [1.2, S1],
  ]);
  const q = turns([
    [0, GQ],
    [.12, blade([-.14, .90, .16], [.25, -.10, .95])],
    [.235, cutAt(L1, -128)],
    [.30, cutAt(L1, -119)],
    [.35, cutAt(L1, -84)],
    [.385, cutAt(L1, -38)],
    [.42, cutAt(L1, 6)],
    [.455, cutAt(L1, 24)],
    [.52, END1.q],
    [.60, cutAt(L1, 28)],
    [.95, GQ],
    [1.2, GQ],
  ]), p = line([
    [0, GP],
    [.12, [-.03, 1.17, .265]],
    [.235, [-.075, 1.405, .315]],
    [.30, [-.07, 1.405, .355]],
    [.35, [-.045, 1.29, .405]],
    [.385, [-.01, 1.12, .395]],
    [.42, [.025, .975, .345]],
    [.455, [.042, .915, .32]],
    [.52, END1.p],
    [.60, [.044, .897, .314]],
    [.95, GP],
    [1.2, GP],
  ]);
  add('cut_1', { sec: 1.2, stiff: .3, soft: 2.2, relax: (t) => 50 * (1 - swing(t, .10, .22)) * st(t / .06) + 50 * swing(t, .62, .74) * (1 - swing(t, .86, .97)), hit: [.345, .455], chain: .56, done: .95, at(t, S) { const k = r(t); put(S, b(t), k); return { q: q(t), p: v3(p(t)), out: 1, step: k, sheath: {}, ...both }; } }); }
{
  const S2 = .20, f0 = feet0(), b = track([
    [0, { ...B1, ...f0 }],
    [.13, { x: .02, y: .868, z: -.01, yaw: 20, chest: 32, lean: 3, bend: 2, tip: -5, nod: 3, face: 2, flp: 10 }],
    [.23, { x: .015, y: .872, z: -.035, yaw: 17, chest: 29, lean: 0, bend: -4, tip: -6, nod: 3, face: -2, flp: 4, frz: G.frz, frl: 0, frp: 0 }],
    [.31, { frz: G.frz + .12, frl: .03, frp: -9 }],
    [.385, { x: 0, y: .858, z: .02, yaw: 6, chest: 4, lean: 5, bend: 8, tip: 0, frz: G.frz + S2, frl: 0, frp: -3, flz: G.flz, flp: 25, fll: 0 }],
    [.48, { ...B2, flz: G.flz + S2 * .5, fll: .01, frp: 0 }],
    [.60, { ...B2, flz: G.flz + S2 * .95, flp: 18, fll: 0 }],
    [1.0, { ...G, frz: G.frz + S2, flz: G.flz + S2 }],
    [1.25, { ...G, frz: G.frz + S2, flz: G.flz + S2 }],
  ]), r = step([
    [0, 0],
    [.2, 0],
    [.50, S2 * .85],
    [.7, S2],
    [1.25, S2],
  ]);
  const q = turns([
    [0, END1.q],
    [.10, blade([.42, .42, .72], [.12, -.80, .40])],
    [.17, blade([.42, .86, .12], [.05, -.10, .95])],
    [.235, cutAt(L2, -127)],
    [.295, cutAt(L2, -120)],
    [.35, cutAt(L2, -84)],
    [.385, cutAt(L2, -38)],
    [.42, cutAt(L2, 5)],
    [.455, cutAt(L2, 21)],
    [.52, END2.q],
    [.60, cutAt(L2, 24)],
    [1.0, GQ],
    [1.25, GQ],
  ]), p = line([
    [0, END1.p],
    [.10, [.09, 1.10, .31]],
    [.17, [.115, 1.29, .30]],
    [.235, [.13, 1.41, .30]],
    [.295, [.13, 1.405, .34]],
    [.35, [.105, 1.26, .385]],
    [.385, [.045, 1.09, .375]],
    [.42, [-.045, .96, .315]],
    [.455, [-.095, .915, .28]],
    [.52, END2.p],
    [.60, [-.118, .907, .27]],
    [1.0, GP],
    [1.25, GP],
  ]);
  add('cut_2', { follow: ['cut_1', .56], sec: 1.25, stiff: .3, soft: 2.2, relax: (t) => 60 * st(t / .05) * (1 - swing(t, .16, .25)) + 50 * swing(t, .64, .76) * (1 - swing(t, .9, 1.02)), hit: [.345, .455], chain: .56, done: 1.0, at(t, S) { const k = r(t); put(S, b(t), k); return { q: q(t), p: v3(p(t)), out: 1, step: k, sheath: {}, ...both }; } }); }
{
  const S3 = .42, f0 = feet0(), b = track([
    [0, { ...B2, ...f0 }],
    [.17, { x: -.03, y: .845, z: -.03, yaw: -20, chest: -42, lean: 4, bend: 6, tip: 4, nod: 2, face: -6, flp: 6 }],
    [.28, { x: -.03, y: .835, z: -.045, yaw: -24, chest: -48, lean: 3, bend: 4, tip: 5, nod: 1, face: -2, flp: 0, frz: G.frz, frl: 0, frp: 0 }],
    [.365, { frz: G.frz + .34, frl: .05, frp: -14, y: .83 }],
    [.43, { x: 0, y: .795, z: .05, yaw: -4, chest: -12, lean: 9, bend: 12, tip: 0, frz: G.frz + S3 + .13, frl: 0, frp: -6, flz: G.flz, flp: 34, fll: 0 }],
    [.47, { frp: 0 }],
    [.54, { x: .03, y: .752, z: .10, lean: 14, yaw: 26, roll: 2, bend: 22, chest: 50, tip: -6, nod: 6, face: 16 }],
    [.70, { x: .03, y: .745, z: .105, lean: 14, yaw: 27, roll: 2, bend: 22, chest: 52, tip: -6, nod: 5, face: 14, frz: G.frz + S3 + .13, frl: 0, flz: G.flz + .03, flp: 38, fll: 0 }],
    [.92, { x: .01, y: .83, z: .03, bend: 10, yaw: 16, chest: 22, flz: G.flz + S3 * .7, flp: 22, fll: .012, frz: G.frz + S3 + .08, frl: .008 }],
    [1.18, { ...G, frz: G.frz + S3, flz: G.flz + S3 }],
    [1.45, { ...G, frz: G.frz + S3, flz: G.flz + S3 }],
  ]), r = step([
    [0, 0],
    [.27, 0],
    [.52, S3 * .72],
    [.74, S3 * .78],
    [1.05, S3],
    [1.45, S3],
  ]);
  const q = turns([
    [0, END2.q],
    [.10, blade([-.72, -.30, .48], [-.30, -.88, .20])],
    [.19, cutAt(L3, -122)],
    [.29, cutAt(L3, -140)],
    [.36, cutAt(L3, -118)],
    [.405, cutAt(L3, -70)],
    [.44, cutAt(L3, -14)],
    [.475, cutAt(L3, 38)],
    [.52, cutAt(L3, 74)],
    [.58, cutAt(L3, 86)],
    [.72, cutAt(L3, 88)],
    [.93, blade([.62, .10, .75], [.45, -.85, -.2])],
    [1.18, GQ],
    [1.45, GQ],
  ]), p = line([
    [0, END2.p],
    [.10, [-.17, .96, .235]],
    [.19, [-.205, 1.01, .20]],
    [.29, [-.235, 1.03, .175]],
    [.36, [-.19, 1.02, .235]],
    [.405, [-.10, .99, .31]],
    [.44, [.0, .955, .355]],
    [.475, [.085, .925, .335]],
    [.52, [.125, .905, .285]],
    [.58, [.14, .90, .26]],
    [.72, [.14, .895, .255]],
    [.93, [.07, .92, .28]],
    [1.18, GP],
    [1.45, GP],
  ]);
  add('cut_3', { follow: ['cut_2', .56], sec: 1.45, stiff: .3, soft: 2.2, relax: (t) => 70 * st(t / .05) * (1 - swing(t, .20, .30)) + 50 * swing(t, .76, .88) * (1 - swing(t, 1.06, 1.2)), hit: [.39, .505], chain: .72, done: 1.15, anchors: { away: (S) => { const c = S.P.pos('arm_stretchl'); return { kind: 'free', at: c.clone().add(v3([.30, -.20, -.12])), dir: [.80, -.40, -.35], palm: [.1, -.9, -.5], give: 1, fingers: 'open' }; } }, at(t, S) { const k = r(t); put(S, b(t), k); const w = swing(t, .395, .53) * (1 - swing(t, .86, 1.12)); return { q: q(t), p: v3(p(t)), out: 1, step: k, sheath: {}, r: { a: 'grip' }, l: { a: 'grip', b: 'away', k: w, arc: [.05, -.02, .06] } }; } }); }
// ---- drawing and putting away. The blade slides along the scabbard as long as its tip is inside.
const R0 = { x: -.045, y: .983, z: 0, lean: 2, yaw: 8, roll: -3.5, bend: -3, chest: 1, tip: 3, nod: 0, face: 6, frx: -.128, frz: .115, fry: -10, frp: 0, frl: 0, flx: .205, flz: .255, fly: 16, flp: 14, fll: 0 };
const OUT = .735;                                                                                     // the blade is free of the scabbard here
const loosening = (f) => (S, s, t) => ({ kind: 'grip', loose: s === 'r' ? f(t) : 0 });                    // the handle turns in his fingers while the arm runs out, as swordsmen do
{
  const b = track([
    [0, R0],
    [.16, { x: -.01, y: .935, z: .015, yaw: 6, roll: 0, lean: 7, bend: 9, chest: 20, tip: 0, nod: 5, face: 4, frz: .115, frl: 0 }],
    [.25, { frz: .27, frl: .035, frp: -8, flz: .255, flp: 10, fll: 0 }],
    [.36, { x: .01, y: .885, z: .02, yaw: 19, lean: 4, bend: 1, chest: 32, tip: 2, nod: 1, face: 0, frz: .39, frl: 0, frp: 0, fry: -5, flz: .10, fll: .03, flp: 22 }],
    [.43, { y: .878, yaw: 20, chest: 30, bend: -3, tip: 3 }],
    [.48, { flz: -.055, fll: 0, flp: 14, flx: .125, fly: 6 }],
    [.60, { yaw: 6, chest: 2, y: .872, lean: 4, bend: 2, tip: 1 }],
    [.88, G],
    [1.1, G],
  ]), sl = line([
    [0, 0],
    [.195, 0],
    [.27, .13],
    [.36, .50],
    [.425, OUT],
    [1.1, OUT],
  ]), sh = track([
    [0, { tilt: 55, out: 24, back: 0 }],
    [.15, { tilt: 54, out: 38, back: 0 }],
    [.27, { tilt: 50, out: 58, back: .05 }],
    [.36, { tilt: 46, out: 72, back: .13 }],
    [.43, { tilt: 45, out: 76, back: .16 }],
    [.60, { tilt: 48, out: 58, back: .10 }],
    [.98, { tilt: 55, out: 24, back: 0 }],
    [1.1, { tilt: 55, out: 24, back: 0 }],
  ]), ti = line([
    [0, 1],
    [.52, 1],
    [.68, 0],
    [1.1, 0],
  ]);
  let e = null; add('draw', { sec: 1.1, stiff: .5, soft: 2.4, relax: (t) => t < .43 ? 0 : 90 * st((t - .43) / .03) * (1 - swing(t, .68, .84)), swap: .19, ready: .72, anchors: { grip: loosening(ti) }, at(t, S) { if (!e) { put(S, b(.425)); S.sheath(sh(.425)); e = S.inCase(OUT); } put(S, b(t)); const c = { sheath: sh(t), out: t >= .185 ? 1 : 0, r: { a: 'hang', b: 'grip', k: swing(t, -.03, .175), arc: [-.03, .0, .10] }, l: { a: 'case', b: 'grip', k: swing(t, .62, .86), arc: [.03, .04, .06] } }; if (t < .425) { c.inCase = sl(t); return c; } const q = turns([
    [.425, e.q],
    [.51, blade([.93, -.06, .28], [-.02, .80, .60])],
    [.58, blade([.62, .56, .55], [-.62, .15, .70])],
    [.67, blade([.12, .74, .66], [-.40, -.52, .60])],
    [.84, GQ],
    [1.1, GQ],
  ]), p = line([
    [.425, e.p.toArray()],
    [.51, [-.255, 1.41, .43]],
    [.58, [-.16, 1.27, .41]],
    [.67, [-.05, 1.08, .34]],
    [.84, GP],
    [1.1, GP],
  ]); return { ...c, q: q(t), p: v3(p(t)) }; } }); }
{
  const IN = 1.02, b = track([
    [0, G],
    [.18, { y: .872, yaw: -4, chest: -14, lean: 3, bend: 2, tip: 2 }],
    [.32, { y: .868, yaw: -10, chest: -26, nod: 6, face: -14, tip: 3 }],
    [.60, { y: .871, yaw: -8, chest: -23, nod: 5, face: -12 }],
    [IN, { x: .0, y: .88, z: .02, yaw: 18, chest: 27, lean: 4, bend: 0, tip: 3, nod: 14, face: 26, frx: G.frx, frz: G.frz, frl: 0, fry: G.fry, flx: G.flx, flz: G.flz, fly: G.fly, flp: 14, fll: 0 }],
    [1.28, { frz: G.frz, frl: 0 }],
    [1.42, { x: .01, y: .918, z: -.01, yaw: 13, chest: 24, lean: 5, bend: 6, tip: 1, nod: 14, face: 22, frz: .24, frl: .03, frp: -5 }],
    [1.60, { frz: .115, frl: 0, frp: 0, fry: -10, flz: G.flz }],
    [1.80, { x: -.01, y: .946, z: .02, yaw: 8, roll: -1, chest: 18, lean: 5, bend: 8, nod: 10, face: 14, flz: .12, fll: .025, flp: 20 }],
    [2.0, { flz: .255, fll: 0, flx: .205, fly: 16, flp: 14, frx: -.128 }],
    [2.12, { x: -.03, y: .968, yaw: 8, chest: 14, bend: 5, nod: 5, face: 8 }],
    [2.65, R0],
  ]), sl = line([
    [0, OUT],
    [IN, OUT],
    [1.62, .17],
    [1.72, .125],
    [1.82, .105],
    [1.95, 0],
    [2.65, 0],
  ]), sh = track([
    [0, { tilt: 55, out: 24, back: 0 }],
    [.45, { tilt: 54, out: 36, back: .02 }],
    [IN - .06, { tilt: 45, out: 74, back: .15 }],
    [IN + .05, { tilt: 45, out: 74, back: .15 }],
    [1.35, { tilt: 47, out: 62, back: .08 }],
    [1.65, { tilt: 53, out: 38, back: .01 }],
    [1.96, { tilt: 55, out: 28, back: -.008 }],
    [2.06, { tilt: 55, out: 26, back: 0 }],
    [2.4, { tilt: 55, out: 24, back: 0 }],
    [2.65, { tilt: 55, out: 24, back: 0 }],
  ]), ti = line([
    [0, 0],
    [.10, 0],
    [.25, .8],
    [.6, .8],
    [.75, 1],
    [2.65, 1],
  ]);
  let e = null; add('sheathe', { sec: 2.65, stiff: 1, soft: 4.5, relax: (t) => 80 * st(t / .1) * (1 - st((t - 1.0) / .02)), from: 1.74, swap: 1.955, anchors: { grip: loosening(ti) }, at(t, S) { if (!e) { put(S, b(IN)); S.sheath(sh(IN)); e = S.inCase(OUT); } put(S, b(t)); const c = { sheath: sh(t), out: t < 1.955 ? 1 : 0, r: { a: 'grip', b: 'hang', k: swing(t, 2.12, 2.56), arc: [-.06, .0, .11] }, l: { a: 'grip', b: 'case', k: swing(t, .05, .40), arc: [.05, -.02, .05] } }; if (t >= IN) { c.inCase = sl(t); return c; } const q = turns([
    [0, GQ],
    [.12, blade([-.10, .75, .55], [-.45, -.40, .60])],
    [.22, blade([-.45, .10, .88], [-.80, -.35, -.35])],
    [.30, blade([-.48, -.36, .80], [-.74, -.32, -.58])],
    [.58, blade([-.47, -.34, .81], [-.74, -.32, -.58])],
    [.76, blade([.10, -.42, .90], [-.45, .80, .40])],
    [.90, blade([.62, -.62, .42], [.30, .74, .60])],
    [IN, e.q],
  ]), p = line([
    [0, GP],
    [.12, [-.09, 1.06, .30]],
    [.22, [-.215, 1.04, .30]],
    [.30, [-.255, .985, .275]],
    [.58, [-.25, .985, .275]],
    [.76, [-.24, 1.22, .40]],
    [.90, [-.25, 1.42, .43]],
    [IN, e.p.toArray()],
  ]); return { ...c, q: q(t), p: v3(p(t)) }; } }); }
// ---- on the move, from recordings of real people. v: speed in metres a second, one loop is two steps
const WALK = { walk: [1.8, .9], run: [4.85, 37 / 60], sprint: [7, .5] };
const gait = (name, extra) => ({ loop: true, v: WALK[name][0], sec: WALK[name][1], soft: 4, stiff: 1.5, wind: (t) => { const v = WALK[name][0]; return v3([.05 * Math.sin(t * 2.1), 0, -(.03 * v + .010 * v * v)]); }, ...extra });
// bare hands: the left steadies the scabbard, the right swings
for (const name of ['walk', 'run', 'sprint']) add(name, gait(name, { at(t, S) { const o = GAITS[name], g = S.gait(t / this.sec, { ...o, clear: name === 'walk' ? .10 : .085, flex: name === 'walk' ? 7 : 2, turn: name === 'walk' ? -14 : -4, fingers: name === 'walk' ? 'loose' : 'fist' }); return { sheath: { tilt: name === 'walk' ? 55 : name === 'run' ? 50 : 46, out: 24 }, arm: g.arm, clav: .45, low: -4, r: { a: 'swing' }, l: { a: 'case' } }; } }));
// sword held ready in front while he walks
add('sword_walk', gait('walk', { at(t, S) { const ph = t / this.sec, o = { ...GAITS.walk, lean: 5, look: 0, calm: .9, twist: .35, sink: .03 }; S.gait(ph, o); const P = S.P, h = P.pos('rootx'), w = 2 * Math.PI * ph, b = Math.sin(2 * w + .6), c = Math.sin(w); P.add('spine_03x', 0, -3, 0); return { q: blade([.02 * c, Math.sin((38 + 1.6 * b) * D2R), Math.cos((38 + 1.6 * b) * D2R)], [.03 * c, -.78, .62]), p: v3([h.x * .6 + .006 * c, .985 + (h.y - .92) * .8 + .006 * b, h.z + .30]), out: 1, sheath: { tilt: 55, out: 24 }, clav: .8, r: { a: 'grip' }, l: { a: 'grip' } }; } }));
// sword trailing low on his right, sharp side to the ground
for (const [name, base, tw] of [['sword_run', 'run', .75], ['sword_sprint', 'sprint', .7]]) add(name, gait(base, { at(t, S) { const ph = t / this.sec, o = { ...GAITS[base], twist: tw }, g = S.gait(ph, o), P = S.P, sh = P.pos('arm_stretchr'), w = 2 * Math.PI * ph, sw = Math.max(-1, Math.min(1, (g.arm.at.z - sh.z) / .25)), b = Math.sin(2 * w + .4), a = v3([-.60, -.20 + .05 * b, -.77 + .06 * sw]).normalize(), hand = v3([sh.x - .245, sh.y - .50 + .010 * b, sh.z - .02 + .075 * sw]); return { q: blade(a.toArray(), [.14, -.96, .16]), p: hand.addScaledVector(a, -.2), out: 1, sheath: { tilt: base === 'run' ? 50 : 46, out: 24 }, clav: .5, low: -4, r: { a: 'grip' }, l: { a: 'case' } }; } }));
// ---- jump, wave, bow, welcome
{
  const b = track([
    [0, { ...R0, x: 0, y: .93, yaw: 2, roll: 0, frx: -.12, frz: .10, fry: -8, flx: .13, flz: -.02, fly: 8, flp: 8, face: 0, chest: 0, tip: 0 }],
    [.07, { y: .85, z: .01, lean: 12, bend: 12, nod: -4, frp: 0, frl: 0, fll: 0, flp: 8 }],
    [.133, { y: 1.00, z: .03, lean: 6, bend: 2, nod: -4, frp: 38, frl: 0, flp: 40, fll: 0, frz: .10, flz: -.02 }],
    [.22, { y: 1.05, z: .03, lean: 2, bend: -3, frp: 46, frl: .06, flp: 56, fll: .05 }],
    [.36, { y: 1.0, z: 0, lean: 8, bend: 8, nod: 2, chest: 6, frp: 4, frl: .30, frz: .24, flp: 58, fll: .16, flz: -.20 }],
    [.45, { y: .985, lean: 9, bend: 10, nod: 6, frl: .26, fll: .15 }],
    [.58, { y: .985, lean: 6, bend: 4, nod: 6, frp: 0, frl: .055, frz: .19, flp: 26, fll: .055, flz: -.10 }],
    [.65, { y: .945, lean: 7, bend: 6, frp: -3, frl: 0, frz: .18, flp: 16, fll: 0, flz: -.08 }],
    [.77, { y: .80, z: .02, lean: 16, bend: 18, nod: 0, chest: 2, frp: 0, frl: 0, flp: 22, fll: 0 }],
    [1.15, { ...R0, x: 0, y: .955, z: .03, yaw: 2, roll: 0, frx: -.12, frz: .18, fry: -8, flx: .13, flz: -.08, fly: 8, flp: 14, face: 0, chest: 0, tip: 0 }],
    [1.3, { y: .957 }],
  ]), a = track([
    [0, { x: -.11, y: -.42, z: .06 }],
    [.07, { x: -.13, y: -.38, z: -.17 }],
    [.16, { x: -.17, y: -.24, z: .24 }],
    [.27, { x: -.27, y: -.02, z: .33 }],
    [.42, { x: -.38, y: -.06, z: .16 }],
    [.60, { x: -.34, y: -.24, z: .08 }],
    [.77, { x: -.20, y: -.38, z: .17 }],
    [1.0, { x: -.12, y: -.42, z: .09 }],
    [1.3, { x: -.105, y: -.435, z: .06 }],
  ]);
  add('jump', { sec: 1.3, takeoff: .133, tuck: .42, land: .65, settle: .85, wind: (t) => { const s = (t - .133) / .517 * 2 - 1; return v3([0, t < .133 ? 0 : s < 0 ? .7 * s : s < 1 ? 3.6 * s : t < .8 ? 1.6 * (1 - (t - .65) / .15) : 0, .02]); }, at(t, S) { put(S, b(t)); const sh = S.P.pos('arm_stretchr'), w = a(t); return { sheath: { tilt: 55 - 8 * Math.sin(Math.PI * cl((t - .1) / .6)), out: 24 + 6 * Math.sin(Math.PI * cl((t - .1) / .6)) }, arm: { at: sh.add(v3([w.x, w.y, w.z])), pole: [-.55, -.25, -1], flex: 2, turn: -14, clear: .09, fingers: 'grip' }, clav: .6, r: { a: 'swing' }, l: { a: 'case' } }; } }); }
const breath = (t, sec) => { const w = 2 * Math.PI * t / sec; return { b: Math.sin(w * Math.round(sec / 4.3)), c: Math.sin(w + 1), d: Math.sin(2 * w + 2) }; };
// a body that breathes and sways a little round a pose
const alive = (B, t, sec) => { const { b, c, d } = breath(t, sec); return { ...B, x: (B.x ?? 0) + .003 * c, y: B.y + .0012 * b, z: (B.z ?? 0) + .003 * d, bend: (B.bend ?? 0) - 1.1 * b, chest: (B.chest ?? 0) + .5 * c, nod: (B.nod ?? 0) + .5 * b + .5 * d, face: (B.face ?? 0) + .8 * c, roll: (B.roll ?? 0) + .25 * c }; };
{
  const env = (t) => swing(t, .05, .55) * (1 - swing(t, 2.35, 2.95)); add('wave', { sec: 3.1, from: 0, to: 2.9, soft: 2.5, stiff: .4, anchors: { up: (S, s, t) => { const sh = S.P.pos('arm_stretchr'), k = st((t - .5) / .25) * (1 - st((t - 2.15) / .25)), w = Math.sin((t - .55) * 2 * Math.PI * 1.9) * k, a = 13 + 17 * w, e = sh.clone().add(v3([-.19, -.085, .115])), d = v3([-Math.sin(a * D2R), Math.cos(a * D2R), .12]).normalize(); return { kind: 'free', at: e.addScaledVector(d, .242), dir: [-Math.sin((a + 9 * w) * D2R), Math.cos((a + 9 * w) * D2R), .02], palm: [.12, 0, 1], give: .3, elbow: [-.75, -.6, -.1], fingers: 'open' }; } }, at(t, S) { const k = env(t), B = { ...R0, chest: R0.chest - 5 * k, tip: R0.tip + 3 * k, nod: -3 * k, face: R0.face - 4 * k, bend: R0.bend - 2 * k }; put(S, alive(B, t, 3.1)); return { sheath: {}, r: { a: 'hang', b: 'up', k, arc: [-.03, 0, .09] }, l: { a: 'case' } }; } });
}
{
  const env = (t) => swing(t, .1, 1.05) * (1 - swing(t, 1.75, 2.85)); add('bow', { sec: 3.0, soft: 3, anchors: { case: (S, s, t) => ({ kind: 'case', x: mix(.115, .065, env(t)) }), thigh: (S) => { const h = S.P.pos('thigh_stretchr'), n = S.P.pos('leg_stretchr'), m = h.clone().lerp(n, .52); return { kind: 'free', at: m.add(v3([-.060, .150, .122])), dir: [.10, -1, .12], palm: [.10, .05, -1], give: 1, fingers: 'soft' }; } }, at(t, S) { const k = env(t); put(S, { ...R0, x: mix(R0.x, 0, k), y: mix(R0.y, .963, k), z: -.075 * k, lean: mix(2, 27, k), yaw: mix(8, 0, k), roll: mix(R0.roll, 0, k), bend: mix(-3, 38, k), chest: mix(1, 0, k), tip: mix(3, 0, k), nod: mix(0, 38, st((t - .15) / .9) * (1 - st((t - 1.65) / 1.1))), face: mix(6, 0, k), flz: .255, flp: 14 }); return { sheath: { tilt: 55 - 10 * k }, clav: .6, handOnCoat: true, r: { a: 'hang', b: 'thigh', k: swing(t, .1, .95) * (1 - swing(t, 1.95, 2.85)) }, l: { a: 'case' } }; } });
}

// ---- poses: he holds them, breathes and lets the coat hang
const pose = (name, sec, B, o) => add(name, { pose: true, sec, loop: true, soft: 6, stiff: 2, ...o, at(t, S) { const b = alive(B, t, sec); put(S, b); return { sheath: {}, r: { a: 'hang' }, l: { a: 'case' }, ...(o.hands ? o.hands(S, t, breath(t, sec)) : {}) }; } });
const rel = (S, n, v) => S.P.pos(n).add(v3(v)), chestDir = (S, v) => { const P = S.P; return v3(v).applyQuaternion(P.quat('spine_03x').multiply(P.B.spine_03x.q.clone().invert())); }, chestAt = (S, v) => chestDir(S, v).add(S.P.pos('spine_03x'));
pose('arms_crossed', 4.3, { ...R0, x: -.03, y: .984, yaw: 6, bend: -5, chest: 0, nod: -5, face: 4, frx: -.15, flx: .19, flz: .17, fly: 18 }, { anchors: { over: (S) => ({ kind: 'free', at: chestAt(S, [.045, .02, .215]), dir: chestDir(S, [.93, .10, -.22]), palm: chestDir(S, [-.18, -.1, -1]), give: .6, fingers: 'drape' }), under: (S) => ({ kind: 'free', at: chestAt(S, [-.035, -.045, .175]), dir: chestDir(S, [-.97, .06, -.16]), palm: chestDir(S, [.1, .1, -1]), give: .6, fingers: 'tuck' }) }, hands: () => ({ sheath: { tilt: 40, out: 31 }, clav: .7, low: -2, r: { a: 'over' }, l: { a: 'under' } }) });
pose('thinking', 5, { ...R0, y: .984, yaw: 4, bend: 1, chest: 4, nod: 9, face: -4, tip: 1 }, { anchors: { chin: (S) => { const P = S.P, hq = P.quat('headx').multiply(P.B.headx.q.clone().invert()), H = P.pos('headx'); return { kind: 'free', at: v3([-.035, -.075, .135]).applyQuaternion(hq).add(H), dir: v3([.30, .62, -.10]).applyQuaternion(hq), palm: v3([.62, -.30, -.55]).applyQuaternion(hq), give: 1, elbow: [-.15, -1, .3], fingers: 'chin' }; }, prop: (S) => ({ kind: 'free', at: chestAt(S, [.03, -.125, .175]), dir: chestDir(S, [-1, .05, .02]), palm: chestDir(S, [0, 1, -.15]), give: .8, fingers: 'soft' }) }, hands: () => ({ clav: .8, r: { a: 'chin' }, l: { a: 'prop' } }) });
pose('ready_to_draw', 4.3, { ...G, x: .01, y: .775, z: .05, lean: 14, yaw: 12, bend: 22, chest: 18, nod: -2, face: 0, frx: -.13, frz: .46, fry: -4, frp: 0, flx: .17, flz: -.27, fly: 24, flp: 26 }, { anchors: { grip: { kind: 'grip', loose: 1 } }, hands: () => ({ sheath: { tilt: 51, out: 45, back: 0 }, inCase: 0, r: { a: 'grip' }, l: { a: 'case' } }) });
pose('sword_ready', 4.3, { ...G }, { hands: (S, t, w) => ({ q: el(40 + w.c), p: v3([0, GP[1] + .004 * w.b, GP[2]]), out: 1, r: { a: 'grip' }, l: { a: 'grip' } }) });
pose('sword_high', 4.3, { ...G, y: .90, lean: 0, bend: -6, chest: 0, yaw: 2, nod: 2, frz: .36, flz: -.10, flp: 20 }, { hands: (S, t, w) => ({ q: cutAt([0, -1, 0], -132 + .8 * w.c), p: v3([0, 1.655 + .003 * w.b, .165]), out: 1, r: { a: 'grip' }, l: { a: 'grip' } }) });
pose('sword_shoulder', 4.3, { ...R0, x: .05, y: .975, roll: 3.2, yaw: 2, bend: -4, chest: -6, tip: -3, nod: -4, face: 10, frx: -.19, frz: .24, fry: -18, frp: 0, flx: .125, flz: .04, fly: 10, flp: 0 }, { hands: (S) => { const sh = S.P.pos('arm_stretchr'), top = sh.clone().add(v3([-.005, .100, -.015])), a = v3([-.20, .62, -.76]).normalize(), hand = top.clone().addScaledVector(a, -.40); return { q: blade(a.toArray(), [0, .79, .60]), p: hand.addScaledVector(a, -.2), out: 1, clav: .7, r: { a: 'grip' }, l: { a: 'case' } }; } });
pose('sword_low', 4.3, { ...R0, yaw: -2, chest: -10, face: 14, nod: 3, frx: -.15, frz: .20, fry: -14, flx: .16, flz: -.04, fly: 14, flp: 10, x: -.01, y: .965, roll: -1 }, { hands: (S, t, w) => { const sh = S.P.pos('arm_stretchr'), a = v3([-.36, -.62 + .01 * w.c, .69]).normalize(), hand = sh.clone().add(v3([-.17, -.50, .10])); return { q: blade(a.toArray(), [-.20, -.72, -.66]), p: hand.addScaledVector(a, -.2), out: 1, clav: .5, r: { a: 'grip' }, l: { a: 'case' } }; } });
pose('look_at_blade', 5, { ...R0, yaw: 6, chest: 4, bend: 1, nod: 15, face: 6, y: .982 }, { anchors: { under: (S, s, t, c) => { const A = v3([1, 0, 0]).applyQuaternion(c.q), at = c.p.clone().addScaledVector(A, .80); return { kind: 'free', at, touch: [0, .110, -.020], dir: [.22, .16, .95], palm: [0, 1, -.15], give: 1.2, fingers: 'flat' }; } }, hands: (S, t, w) => ({ q: blade([.985, .08 + .006 * w.c, .15], [-.10, .42, .90]), p: v3([-.45, 1.265 + .003 * w.b, .285]), out: 1, r: { a: 'grip' }, l: { a: 'under' } }) });
pose('hands_on_sword', 5, { ...R0, x: 0, y: .972, z: -.01, yaw: 0, roll: 0, lean: 2, bend: -2, chest: 0, tip: 0, nod: 2, face: 0, frx: -.17, frz: .06, fry: -14, flx: .17, flz: .06, fly: 14, flp: 0 }, { anchors: { top: (S, s) => s === 'r' ? { kind: 'free', at: v3([-.075, 1.112, .285]), dir: [.86, -.12, .28], palm: [.05, -1, .10], give: .8, elbow: [-.9, -.3, .1], fingers: 'drape' } : { kind: 'free', at: v3([.075, 1.078, .272]), dir: [-.86, -.12, .30], palm: [0, -1, .10], give: .8, elbow: [.9, -.3, .1], fingers: 'drape' } }, hands: () => ({ sheath: null, place: [[0, 1.045, .335], [0, -1, .035], [0, 0, 1]], clav: .7, r: { a: 'top' }, l: { a: 'top' } }) });
const knees = { kr: { at: [-.115, .056, -.115], knee: [-.35, -.3, 1], toe: [.10, -.10, -1], up: [0, -1, .10] }, kl: { at: [.115, .056, -.115], knee: [.35, -.3, 1], toe: [-.10, -.10, -1], up: [0, -1, .10] } };
pose('kneeling', 5, { x: 0, y: .266, z: -.06, lean: 2, yaw: 0, roll: 0, bend: 0, chest: 0, tip: 0, nod: 5, face: 0, frx: 0, frz: 0, fry: 0, frp: 0, frl: 0, flx: 0, flz: 0, fly: 0, flp: 0, fll: 0, ...knees }, { floor: .016, damp: .72, getDown: { ...G, fr: [G.frx, G.frz, G.fry, 0, 0], fl: [G.flx, G.flz, G.fly, G.flp, 0] }, anchors: { lap: (S, s) => { const o = s === 'r' ? -1 : 1, h = S.P.pos('thigh_stretch' + s), k = S.P.pos('leg_stretch' + s), m = h.clone().lerp(k, .50); return { kind: 'free', at: m.add(v3([o * .004, .132, -.045])), dir: [-o * .42, -.50, .78], palm: [0, -1, -.55], give: .8, elbow: [o * .8, -.4, -.5], fingers: 'flat' }; } }, hands: () => ({ sheath: null, place: [[-.375, .050, .44], [-.02, -.01, -1], [1, 0, 0]], clav: .5, r: { a: 'lap' }, l: { a: 'lap' } }) });
pose('by_the_water', 5, { x: 0, y: .47, z: -.02, lean: 8, yaw: -4, roll: 0, bend: 22, chest: -4, tip: 0, nod: 34, face: -8, frx: -.15, frz: .42, fry: -10, frp: 0, frl: 0, flx: .125, flz: -.36, fly: 4, flp: 74, fll: 0, pl: [.12, -1, .9] }, { floor: .016, damp: .72, getDown: { ...G, fr: [G.frx, G.frz, G.fry, 0, 0], fl: [G.flx, G.flz, G.fly, G.flp, 0] }, anchors: { case: { kind: 'case', x: .085 }, knee: (S) => { const k = S.P.pos('leg_stretchr'); return { kind: 'free', at: k.clone().add(v3([.045, .045, .045])), dir: [.30, -.62, .55], palm: [.25, -.55, -.80], give: 1, elbow: [-.9, -.2, -.3], fingers: 'loose' }; } }, hands: () => ({ sheath: { tilt: 27, out: 30, back: 0, lift: [0, .03, 0] }, clav: .6, r: { a: 'knee' }, l: { a: 'case' } }) });
pose('welcome', 4.3, { ...R0, x: .045, y: .975, roll: 2.6, yaw: -4, bend: 5, chest: -14, tip: 2, nod: 9, face: -6, frx: -.17, frz: .22, fry: -20, frp: 0, flx: .13, flz: .05, fly: 10, flp: 0 }, { anchors: { out: (S) => ({ kind: 'free', at: rel(S, 'arm_stretchr', [-.31, -.235, .20]), dir: [-.80, .10, .55], palm: [.18, .93, .20], give: .8, elbow: [.1, -1, -.4], fingers: 'open' }) }, hands: () => ({ clav: .7, r: { a: 'out' }, l: { a: 'case' } }) });
