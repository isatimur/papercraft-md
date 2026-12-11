// Fold a net in 3D. Every hinge turns 90 degrees, away from the printed side,
// so the printed side ends up outside the box. The tests use this to prove two things:
// the folded walls stand the right distance apart, and the artwork reads the right way up.
//
// Axes: x runs right and y runs down the sheet, as in the net. The viewer looks at the
// printed side from -z, so a flat panel has the outward normal (0, 0, -1).

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const apply = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const matmul = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
const IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** A quarter turn about the unit axis k: sign +1 or -1. */
function quarterTurn(k, sign) {
  // Rodrigues with cos = 0, sin = sign:  R = k k^T + sign [k]x
  const K = [[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]];
  return IDENTITY.map((_, i) => [0, 1, 2].map((j) => k[i] * k[j] + sign * K[i][j]));
}

/**
 * Fold the net. Returns a map: panel id -> { normal, up, right, point(x, y) }.
 * `up` and `right` are the directions of the panel's artwork after folding.
 * Panels without a hinge chain to the root panel are left out.
 */
export function fold(net, rootId) {
  const byId = new Map(net.panels.map((p) => [p.id, p]));
  const frames = new Map(); // id -> { m, o }: world = m * flat + o
  frames.set(rootId, { m: IDENTITY, o: [0, 0, 0] });
  const frameOf = (id) => {
    if (frames.has(id)) return frames.get(id);
    const p = byId.get(id);
    if (!p || !p.parent || !p.hinge) return null;
    const parent = frameOf(p.parent);
    if (!parent) return null;
    const h0 = [...p.hinge[0], 0];
    const h1 = [...p.hinge[1], 0];
    const axis = sub(h1, h0);
    const k = scale(axis, 1 / Math.hypot(...axis));
    const centre = [p.cx, p.cy, 0];
    // Turn the side that moves the panel away from the viewer (+z).
    const sign = apply(quarterTurn(k, 1), sub(centre, h0))[2] > 0 ? 1 : -1;
    const r = quarterTurn(k, sign);
    // flat -> folded in the parent's flat frame: r * (v - h0) + h0, then the parent's frame.
    const m = matmul(parent.m, r);
    const o = add(apply(parent.m, sub(h0, apply(r, h0))), parent.o);
    const frame = { m, o };
    frames.set(id, frame);
    return frame;
  };
  const out = {};
  for (const p of net.panels) {
    const f = frameOf(p.id);
    if (!f) continue;
    const a = (p.rot * Math.PI) / 180;
    const round = (v) => v.map((n) => Math.round(n * 1e6) / 1e6 + 0);
    out[p.id] = {
      normal: round(apply(f.m, [0, 0, -1])),
      up: round(apply(f.m, [Math.sin(a), -Math.cos(a), 0])),
      right: round(apply(f.m, [Math.cos(a), Math.sin(a), 0])),
      point: (x, y) => add(apply(f.m, [x, y, 0]), f.o),
      centre: add(apply(f.m, [p.cx, p.cy, 0]), f.o),
    };
  }
  return out;
}

export { cross, dot, sub };
