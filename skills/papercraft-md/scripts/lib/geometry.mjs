// Box geometry. Every style turns an inside size into one or more nets, in millimetres.
//
// The model: a fold line sits on the centre of the paper. Two walls that face each other
// each take half a thickness from the space between their fold lines, so
//   fold-to-fold distance = inside size + paper thickness.
// A wall doubled by a glued tab or a rolled edge takes one more thickness.
//
// A net holds:
//   cuts    closed or open paths (solid lines), as command lists: M, L, Q, A, Z
//   folds   paths (dashed lines)
//   glue    polygons (hatched)
//   panels  named faces: where artwork goes and how it turns, plus the hinge to the parent
//           panel, which lib/fold.mjs uses to fold the net in 3D
//   dims    the fold positions along x and y, for the dimension arrows
// The net is drawn from the printed side: that side ends up outside the box.

const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** The point at distance r from `from`, on the way to `to`. */
const toward = (from, to, r) => add(from, mul(sub(to, from), r / (dist(from, to) || 1)));
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function emptyNet(id, label) {
  return { id, label, cuts: [], folds: [], glue: [], panels: [], dims: { x: [], y: [] }, extra: [] };
}

const line = (a, b) => [['M', ...a], ['L', ...b]];

/**
 * A flap on the edge p0 -> p1. The outline runs clockwise on the page, so the flap grows
 * to the left of the direction of travel. Returns the path commands from p0 to p1.
 *   depth   how far the flap reaches
 *   inset   [start, end] gap between the edge ends and the hinge
 *   taper   [start, end] how far each side leans in
 *   round   corner radius on the two outer corners
 *   child   a flap on the outer edge;  sides: [flap, flap] on the two side edges
 */
function flap(p0, p1, s, net) {
  const length = dist(p0, p1);
  const d = mul(sub(p1, p0), 1 / length);
  const n = [d[1], -d[0]];
  const [i0, i1] = s.inset || [0, 0];
  const [t0, t1] = s.taper || [0, 0];
  const a0 = add(p0, mul(d, i0));
  const a1 = sub(p1, mul(d, i1));
  const q0 = add(add(a0, mul(d, t0)), mul(n, s.depth));
  const q1 = add(sub(a1, mul(d, t1)), mul(n, s.depth));
  const cmds = [];
  if (i0 > 0) cmds.push(['L', ...a0]);
  const plain = !s.child && !s.sides;
  const r = plain ? Math.min(s.round || 0, dist(q0, q1) / 2, dist(a0, q0) * 0.9) : 0;
  if (s.sides?.[0]) cmds.push(...flap(a0, q0, s.sides[0], net));
  else cmds.push(['L', ...(r ? toward(q0, a0, r) : q0)]);
  if (s.child) cmds.push(...flap(q0, q1, s.child, net));
  else if (r) cmds.push(['Q', ...q0, ...toward(q0, q1, r)], ['L', ...toward(q1, q0, r)], ['Q', ...q1, ...toward(q1, a1, r)]);
  else cmds.push(['L', ...q1]);
  if (s.sides?.[1]) cmds.push(...flap(q1, a1, s.sides[1], net));
  else cmds.push(['L', ...a1]);
  if (i1 > 0) cmds.push(['L', ...p1]);
  net.folds.push(line(a0, a1));
  if (s.glue) net.glue.push([a0, q0, q1, a1]);
  if (s.id) net.panels.push({ id: s.id, label: s.label || '', pts: [a0, q0, q1, a1], rot: s.rot || 0, parent: s.parent, hinge: [a0, a1], tri: false });
  return cmds;
}

/** Trace a body polygon clockwise; `specs[i]` puts a flap on the edge from point i to point i + 1. */
function outline(net, pts, specs) {
  const cmds = [['M', ...pts[0]]];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    if (specs[i]) cmds.push(...flap(p0, p1, specs[i], net));
    else cmds.push(['L', ...p1]);
  }
  cmds.push(['Z']);
  net.cuts.push(cmds);
}

function rect(net, id, label, x0, y0, x1, y1, more = {}) {
  net.panels.push({ id, label, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], rot: 0, tri: false, ...more });
}

/** Points of a command, without the radius and flag of an arc. */
const cmdPoints = (c) => (c[0] === 'A' ? [[c[3], c[4]]] : c[0] === 'Q' ? [[c[1], c[2]], [c[3], c[4]]] : c[0] === 'Z' ? [] : [[c[1], c[2]]]);
const mapCmd = (c, fn) => {
  if (c[0] === 'Z') return c;
  if (c[0] === 'A') return ['A', c[1], c[2], ...fn([c[3], c[4]])];
  if (c[0] === 'Q') return ['Q', ...fn([c[1], c[2]]), ...fn([c[3], c[4]])];
  return [c[0], ...fn([c[1], c[2]])];
};

/** Move the net so its bounding box starts at 0,0 and fill in the size and the panel boxes. */
function finish(net) {
  const all = [...net.cuts.flat().flatMap(cmdPoints), ...net.extra];
  const minX = Math.min(...all.map((p) => p[0]));
  const minY = Math.min(...all.map((p) => p[1]));
  const fn = (p) => [p[0] - minX, p[1] - minY];
  net.cuts = net.cuts.map((path) => path.map((c) => mapCmd(c, fn)));
  net.folds = net.folds.map((path) => path.map((c) => mapCmd(c, fn)));
  net.glue = net.glue.map((poly) => poly.map(fn));
  net.w = Math.max(...all.map((p) => p[0])) - minX;
  net.h = Math.max(...all.map((p) => p[1])) - minY;
  net.dims = {
    x: [...new Set(net.dims.x.map((v) => Math.round((v - minX) * 1000) / 1000))].sort((a, b) => a - b),
    y: [...new Set(net.dims.y.map((v) => Math.round((v - minY) * 1000) / 1000))].sort((a, b) => a - b),
  };
  for (const p of net.panels) {
    p.pts = p.pts.map(fn);
    if (p.hinge) p.hinge = p.hinge.map(fn);
    const xs = p.pts.map((q) => q[0]);
    const ys = p.pts.map((q) => q[1]);
    const bw = Math.max(...xs) - Math.min(...xs);
    const bh = Math.max(...ys) - Math.min(...ys);
    p.cx = p.tri ? xs.reduce((a, b) => a + b, 0) / xs.length : (Math.max(...xs) + Math.min(...xs)) / 2;
    p.cy = p.tri ? ys.reduce((a, b) => a + b, 0) / ys.length : (Math.max(...ys) + Math.min(...ys)) / 2;
    // The text box: `tw` runs along the text line, `th` across it.
    if (p.tri) {
      // A triangle is two thirds of its base wide at the centroid.
      const [a, apex, b] = p.pts;
      p.tw = 0.58 * dist(a, b);
      p.th = 0.45 * dist(apex, mul(add(a, b), 0.5));
    } else [p.tw, p.th] = p.rot % 180 === 0 ? [bw, bh] : [bh, bw];
    p.w = bw;
    p.h = bh;
  }
  delete net.extra;
  return net;
}

// ---------------------------------------------------------------- tuck-end

function tuckEnd({ L, W, D, t }) {
  const net = emptyNet('box', 'Box');
  const A = L + t;
  const B = W + t;
  const H = D + t;
  const g = Math.min(clamp(0.4 * B, 8, 16), B - 2);
  const tk = clamp(0.4 * W, 7, 16);
  const df = Math.max(4, Math.min(0.7 * W, A / 2 - 1));
  const lid = (id, label) => ({
    id, label, depth: W, inset: [t / 2, t / 2], rot: 180, parent: 'back',
    child: { id: `${id}-tuck`, depth: tk, taper: [tk * 0.22, tk * 0.22], round: tk * 0.55, parent: id },
  });
  const dust = (parent, taper) => ({ id: `dust-${parent}`, depth: df, inset: [0.5, 0.5], taper, round: 1.6, parent });
  const big = df * 0.32;
  outline(net, [[0, 0], [A, 0], [A + B, 0], [2 * A + B, 0], [2 * A + 2 * B, 0], [2 * A + 2 * B, H], [2 * A + B, H], [A + B, H], [A, H], [0, H]], {
    0: lid('lid', 'Lid'),
    1: dust('left', [1, big]),
    3: dust('right', [big, 1]),
    5: dust('right', [1, big]),
    7: dust('left', [big, 1]),
    8: lid('bottom', 'Bottom'),
    9: { id: 'glue', depth: g, taper: [g * 0.4, g * 0.4], glue: true, parent: 'back' },
  });
  for (const x of [A, A + B, 2 * A + B]) net.folds.push(line([x, 0], [x, H]));
  rect(net, 'front', 'Front', A + B, 0, 2 * A + B, H);
  rect(net, 'left', 'Side', A, 0, A + B, H, { parent: 'front', hinge: [[A + B, 0], [A + B, H]] });
  rect(net, 'right', 'Side', 2 * A + B, 0, 2 * A + 2 * B, H, { parent: 'front', hinge: [[2 * A + B, 0], [2 * A + B, H]] });
  rect(net, 'back', 'Back', 0, 0, A, H, { parent: 'left', hinge: [[A, 0], [A, H]] });
  net.dims = { x: [-g, 0, A, A + B, 2 * A + B, 2 * A + 2 * B], y: [-(W + tk), -W, 0, H, H + W, H + W + tk] };
  return [finish(net)];
}

// ---------------------------------------------------------------- mailer

function mailer({ L, W, D, t }) {
  const net = emptyNet('box', 'Mailer');
  const A = L + 3 * t; // the side walls are rolled double
  const B = W + t;
  const hBack = D + t;
  const hFront = D + t / 2;
  const hSide = D + t;
  const roll = Math.max(3, D - t);
  const y1 = B;
  const y2 = y1 + hBack;
  const y3 = y2 + B;
  const y4 = y3 + hFront;
  const ear = clamp(0.45 * W, 6, Math.max(6, hSide + roll - 2));
  const lidFlap = Math.max(3, D - t);
  const sideWall = (id, rot) => ({ id, label: 'Side', depth: hSide, rot, parent: 'base', child: { id: `${id}-roll`, depth: roll, inset: [t, t], parent: id } });
  const earSpec = (parent, taper) => ({ id: `ear-${parent}`, depth: ear, inset: [0.5, 0.5], taper, round: 1.6, parent });
  outline(net, [[0, 0], [A, 0], [A, y1], [A, y2], [A, y3], [A, y4], [0, y4], [0, y3], [0, y2], [0, y1]], {
    0: { id: 'lid-flap', depth: lidFlap, inset: [2 * t + 0.5, 2 * t + 0.5], taper: [2, 2], round: 2.5, parent: 'lid' },
    1: { id: 'lid-ear-r', depth: lidFlap, inset: [0.5, t + 1], taper: [1.5, 3.5], round: 1.6, parent: 'lid' },
    2: earSpec('back', [1.5, 1.5]),
    3: sideWall('right', 90),
    4: earSpec('front', [1.5, 1.5]),
    6: earSpec('front', [1.5, 1.5]),
    7: sideWall('left', 270),
    8: earSpec('back', [1.5, 1.5]),
    9: { id: 'lid-ear-l', depth: lidFlap, inset: [t + 1, 0.5], taper: [3.5, 1.5], round: 1.6, parent: 'lid' },
  });
  for (const y of [y1, y2, y3]) net.folds.push(line([0, y], [A, y]));
  rect(net, 'base', 'Base', 0, y2, A, y3);
  rect(net, 'front', 'Front', 0, y3, A, y4, { rot: 180, parent: 'base', hinge: [[0, y3], [A, y3]] });
  rect(net, 'back', 'Back', 0, y1, A, y2, { parent: 'base', hinge: [[0, y2], [A, y2]] });
  rect(net, 'lid', 'Lid', 0, 0, A, y1, { rot: 180, parent: 'back', hinge: [[0, y1], [A, y1]] });
  net.dims = { x: [-(hSide + roll), -hSide, 0, A, A + hSide, A + hSide + roll], y: [-lidFlap, 0, y1, y2, y3, y4] };
  return [finish(net)];
}

// ---------------------------------------------------------------- pillow

function pillow({ L, W, D, t }) {
  const net = emptyNet('box', 'Pillow box');
  const B = W + t;
  const s = D / 2; // how far each curved end dips into the face
  const R = (B * B / 4 + s * s) / (2 * s);
  const H = L + 2 * s;
  const g = clamp(0.2 * B, 8, 14);
  const glue = flap([0, H], [0, 0], { id: 'glue', depth: g, inset: [s + 1.5, s + 1.5], taper: [3, 3], glue: true, parent: 'back' }, net);
  net.cuts.push([['M', 0, 0], ['A', R, 1, B, 0], ['A', R, 1, 2 * B, 0], ['L', 2 * B, H], ['A', R, 1, B, H], ['A', R, 1, 0, H], ...glue, ['Z']]);
  net.folds.push(line([B, 0], [B, H]));
  for (const x of [0, B]) {
    net.folds.push([['M', x, 0], ['A', R, 0, x + B, 0]]);
    net.folds.push([['M', x, H], ['A', R, 1, x + B, H]]);
  }
  net.extra.push([0, -s], [0, H + s]);
  // Each face is the lens between its two fold arcs; sample the arcs so a colour fills the true shape.
  const dip = (u) => Math.sqrt(R * R - (B * u - B / 2) ** 2) - (R - s);
  const steps = Array.from({ length: 17 }, (_, i) => i / 16);
  const face = (x) => [...steps.map((u) => [x + B * u, dip(u)]), ...steps.map((u) => [x + B * (1 - u), H - dip(1 - u)])];
  net.panels.push({ id: 'back', label: 'Back', pts: face(0), rot: 0, tri: false });
  net.panels.push({ id: 'front', label: 'Front', pts: face(B), rot: 0, tri: false });
  net.dims = { x: [-g, 0, B, 2 * B], y: [-s, 0, H, H + s] };
  return [finish(net)];
}

// ---------------------------------------------------------------- trays, for the sleeve and the gift box

/** A tray: a base, four walls, and a glue tab on each end of the two long walls. */
function tray(id, label, { A, B, h, t, isLid, prefix = '' }) {
  const net = emptyNet(id, label);
  const tb = Math.max(3, Math.min(h - 1, 14, B / 2 - 1));
  const tab = (taper) => ({ depth: tb, inset: [t + 0.3, 0.6], taper, glue: true });
  const tabEnd = (taper) => ({ depth: tb, inset: [0.6, t + 0.3], taper, glue: true });
  // Walls of an open tray rise from the base; walls of a lid hang from the top.
  const rots = isLid ? { front: 0, back: 180, left: 90, right: 270 } : { front: 180, back: 0, left: 270, right: 90 };
  const base = `${prefix}${isLid ? 'lid' : 'base'}`;
  const wall = (side, tabs) => ({ id: `${prefix}${isLid ? 'lid-' : ''}${side}`, label: side[0].toUpperCase() + side.slice(1), depth: h, rot: rots[side], parent: base, sides: tabs });
  outline(net, [[0, 0], [A, 0], [A, B], [0, B]], {
    0: wall('back', [tab([1, 2.5]), tabEnd([2.5, 1])]),
    1: wall('right'),
    2: wall('front', [tab([1, 2.5]), tabEnd([2.5, 1])]),
    3: wall('left'),
  });
  rect(net, base, isLid ? 'Lid' : 'Base', 0, 0, A, B);
  net.dims = { x: [-h, 0, A, A + h], y: [-h, 0, B, B + h] };
  return finish(net);
}

/** Crease sizes of a tray with a given inside size: the end walls are doubled by the tabs. */
const traySize = (L, W, D, t) => ({ A: L + 3 * t, B: W + t, h: D + t / 2 });
/** Outside size of that tray. */
const trayOutside = (L, W, D, t) => ({ L: L + 4 * t, W: W + 2 * t, D: D + t });
const clearance = (t) => Math.max(0.5, t);

function sleeveTray({ L, W, D, t }) {
  const out = trayOutside(L, W, D, t);
  const c = clearance(t);
  const P = out.W + c + t; // top and bottom of the sleeve, fold to fold
  const S = out.D + c + t; // its two sides
  const len = out.L;
  const g = clamp(0.5 * S, 6, 14);
  const sleeve = emptyNet('sleeve', 'Sleeve');
  outline(sleeve, [[0, 0], [len, 0], [len, 2 * P + 2 * S], [0, 2 * P + 2 * S]], {
    0: { id: 'glue', depth: g, taper: [g * 0.35, g * 0.35], glue: true, parent: 'top' },
  });
  for (const y of [P, P + S, 2 * P + S]) sleeve.folds.push(line([0, y], [len, y]));
  rect(sleeve, 'top', 'Top', 0, 0, len, P);
  rect(sleeve, 'front', 'Side', 0, P, len, P + S, { parent: 'top', hinge: [[0, P], [len, P]] });
  rect(sleeve, 'bottom', 'Bottom', 0, P + S, len, 2 * P + S, { parent: 'front', hinge: [[0, P + S], [len, P + S]] });
  rect(sleeve, 'back', 'Side', 0, 2 * P + S, len, 2 * P + 2 * S, { rot: 180, parent: 'bottom', hinge: [[0, 2 * P + S], [len, 2 * P + S]] });
  sleeve.dims = { x: [0, len], y: [-g, 0, P, P + S, 2 * P + S, 2 * P + 2 * S] };
  return [finish(sleeve), tray('tray', 'Tray', { ...traySize(L, W, D, t), t, isLid: false, prefix: 'tray-' })];
}

function giftBox({ L, W, D, t, lidDepth }) {
  const out = trayOutside(L, W, D, t);
  const c = clearance(t);
  const lid = traySize(out.L + c, out.W + c, lidDepth, t);
  return [
    tray('base', 'Base', { ...traySize(L, W, D, t), t, isLid: false }),
    tray('lid', 'Lid', { ...lid, t, isLid: true }),
  ];
}

// ---------------------------------------------------------------- pyramid

function pyramid({ L, W, D, t }) {
  const net = emptyNet('box', 'Pyramid');
  const A = L + t;
  const B = W + t;
  const h = D + t / 2;
  const sA = Math.hypot(h, B / 2); // slant height of the faces on the long edges
  const sB = Math.hypot(h, A / 2);
  const g = clamp(0.14 * Math.min(A, B), 5, 10);
  const corners = [[0, 0], [A, 0], [A, B], [0, B]];
  const apex = [[A / 2, -sA], [A + sB, B / 2], [A / 2, B + sA], [-sB, B / 2]];
  const ids = ['back', 'right', 'front', 'left'];
  const cmds = [['M', 0, 0]];
  for (let i = 0; i < 4; i++) {
    const p1 = corners[(i + 1) % 4];
    cmds.push(['L', ...apex[i]]);
    cmds.push(...flap(apex[i], p1, { id: `tab-${ids[i]}`, depth: g, inset: [g * 1.1, 1], taper: [g * 0.9, g * 0.6], glue: true, parent: ids[i] }, net));
    net.folds.push(line(corners[i], p1));
    net.panels.push({ id: ids[i], label: ids[i][0].toUpperCase() + ids[i].slice(1), pts: [corners[i], apex[i], p1], rot: i * 90, tri: true, parent: 'base', hinge: [corners[i], p1] });
  }
  cmds.push(['Z']);
  net.cuts.push(cmds);
  rect(net, 'base', 'Base', 0, 0, A, B);
  net.dims = { x: [-sB, 0, A, A + sB], y: [-sA, 0, B, B + sA] };
  return [finish(net)];
}

// ---------------------------------------------------------------- the catalogue

export const STYLES = {
  'tuck-end': { label: 'Tuck-end box', build: tuckEnd, panels: ['front', 'back', 'left', 'right', 'lid', 'bottom'], about: 'A carton with a tuck flap at both ends. One glue seam.' },
  mailer: { label: 'Mailer box', build: mailer, panels: ['lid', 'front', 'back', 'left', 'right', 'base'], about: 'A one-piece shipping box with rolled side walls. No glue.' },
  pillow: { label: 'Pillow box', build: pillow, panels: ['front', 'back'], about: 'Two curved faces that close with curved end flaps. One glue seam.' },
  'sleeve-tray': { label: 'Sleeve and tray', build: sleeveTray, panels: ['top', 'front', 'bottom', 'back', 'tray-base', 'tray-front', 'tray-back', 'tray-left', 'tray-right'], about: 'A matchbox: a glued tray that slides into a sleeve.' },
  'gift-box': { label: 'Gift box with lid', build: giftBox, panels: ['lid', 'lid-front', 'lid-back', 'lid-left', 'lid-right', 'base', 'front', 'back', 'left', 'right'], about: 'A base tray and a lid that slides over it.' },
  pyramid: { label: 'Pyramid box', build: pyramid, panels: ['base', 'front', 'back', 'left', 'right'], about: 'A base with four triangle faces that meet at a point.' },
};
export const STYLE_IDS = Object.keys(STYLES);

export const UNITS = { mm: { k: 1, label: 'millimetres (mm)', thickness: 0.3 }, in: { k: 25.4, label: 'inches (in)', thickness: 0.012 } };
export const UNIT_IDS = Object.keys(UNITS);

/** Format a length in the document's units: 55.4 mm, 2.18 in. */
export function fmt(mm, units = 'mm', withUnit = true) {
  const v = units === 'in' ? (mm / 25.4).toFixed(2) : (Math.round(mm * 10) / 10).toFixed(1);
  const text = v.replace(/\.?0+$/, '');
  return withUnit ? `${text} ${units}` : text;
}

/** The inside size in millimetres. Throws when a number is missing or not finite. */
export function sizes(doc) {
  const unit = UNITS[doc.units || 'mm'];
  if (!unit) throw new Error(`unknown units "${doc.units}"; use one of: ${UNIT_IDS.join(', ')}`);
  const num = (key, fallback) => {
    const v = doc[key] === undefined ? fallback : doc[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new Error(`"${key}" must be a number above 0`);
    return v * unit.k;
  };
  const L = num('length');
  const W = num('width');
  const D = num('depth');
  const t = num('thickness', unit.thickness);
  const lidDepth = doc.lidDepth === undefined ? Math.min(D, Math.max(12, D * 0.4)) : num('lidDepth');
  return { L, W, D, t, lidDepth };
}

/** Build the nets of a document and attach the artwork to its panels. */
export function buildParts(doc) {
  const style = STYLES[doc.style];
  if (!style) throw new Error(`unknown style "${doc.style}"; use one of: ${STYLE_IDS.join(', ')}`);
  const parts = style.build(sizes(doc));
  const art = doc.panels && typeof doc.panels === 'object' ? doc.panels : {};
  for (const part of parts) {
    for (const p of part.panels) {
      p.art = style.panels.includes(p.id);
      const a = p.art && Object.hasOwn(art, p.id) ? art[p.id] : null;
      if (a && typeof a === 'object') {
        if (typeof a.text === 'string' && a.text.trim()) p.text = a.text.trim();
        if (typeof a.color === 'string' && HEX.test(a.color)) p.color = a.color;
      }
    }
  }
  return parts;
}

export const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
export { trayOutside, traySize, clearance };
