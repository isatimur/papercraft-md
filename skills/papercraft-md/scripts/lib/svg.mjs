// Draw a net as SVG. One user unit is one millimetre.
// In a page the shapes carry classes and the theme styles them.
// In the cutting file they carry plain attributes, because cutting software ignores CSS.

import { esc, textDir } from './text.mjs';
import { fmt, HEX } from './geometry.mjs';
import { OVERLAP } from './layout.mjs';

const f = (n) => String(Math.round(n * 100) / 100);

/** Path commands to an SVG path string. */
export function pathD(cmds) {
  return cmds
    .map((c) => {
      if (c[0] === 'Z') return 'Z';
      if (c[0] === 'A') return `A${f(c[1])} ${f(c[1])} 0 0 ${c[2]} ${f(c[3])} ${f(c[4])}`;
      return c[0] + c.slice(1).map(f).join(' ');
    })
    .join('');
}

const points = (pts) => pts.map((p) => `${f(p[0])},${f(p[1])}`).join(' ');

// Cutting-file colours: red cuts and blue folds, the usual layer colours.
const EXPORT = {
  cut: 'fill="none" stroke="#e02020" stroke-width="0.25" stroke-linejoin="round"',
  fold: 'fill="none" stroke="#1f5fd0" stroke-width="0.25" stroke-dasharray="2 1.2"',
  glue: 'fill="#9aa0a6" fill-opacity="0.25" stroke="none"',
  art: 'fill="#111111" font-family="Helvetica, Arial, sans-serif" font-weight="700"',
};

/** Black or white, whichever reads on the given fill. */
function inkOn(hex) {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, (c) => c + c) : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff';
}

/** Font size in mm that fits the text into a panel; never below 2.2. */
export function artSize(panel, text) {
  const n = Math.max([...text].length, 1);
  return Math.max(2.2, Math.min(panel.th * 0.3, (panel.tw * 0.84) / (0.6 * n), 14));
}

/**
 * The shapes of one net.
 *   mode 'page'    classes, for a sheet
 *   mode 'export'  attributes, for the cutting file
 */
export function netMarkup(net, { uid = 'n', mode = 'page', labels = true } = {}) {
  const page = mode === 'page';
  const a = (name) => (page ? `class="pc-${name}"` : EXPORT[name]);
  const out = [];
  const fills = net.panels.filter((p) => p.color && HEX.test(p.color));
  if (fills.length) {
    out.push(`<g ${page ? 'class="pc-fills"' : 'id="colour"'}>${fills.map((p) => `<polygon points="${points(p.pts)}" fill="${esc(p.color)}"/>`).join('')}</g>`);
  }
  if (net.glue.length) {
    const fill = page ? `fill="url(#hatch-${uid})"` : '';
    out.push(`<g ${page ? 'class="pc-glues"' : 'id="glue"'}>${net.glue.map((poly) => `<polygon ${a('glue')} ${fill} points="${points(poly)}"/>`).join('')}</g>`);
  }
  out.push(`<g ${page ? 'class="pc-folds"' : 'id="fold"'}>${net.folds.map((p) => `<path ${a('fold')} d="${pathD(p)}"/>`).join('')}</g>`);
  out.push(`<g ${page ? 'class="pc-cuts"' : 'id="cut"'}>${net.cuts.map((p) => `<path ${a('cut')} d="${pathD(p)}"/>`).join('')}</g>`);
  const texts = [];
  for (const p of net.panels) {
    if (!p.art) continue;
    const ink = p.color && HEX.test(p.color) ? ` style="fill:${inkOn(p.color)}"` : '';
    const at = `transform="translate(${f(p.cx)} ${f(p.cy)}) rotate(${p.rot})" text-anchor="middle" dominant-baseline="central"`;
    if (p.text) {
      const dir = textDir(p.text) === 'rtl' ? ' direction="rtl" unicode-bidi="plaintext"' : '';
      texts.push(`<text ${a('art')} data-panel="${esc(p.id)}" ${at}${dir} font-size="${f(artSize(p, p.text))}"${ink}>${esc(p.text)}</text>`);
    } else if (labels && page && p.label && p.tw > 13 && p.th > 5) {
      texts.push(`<text class="pc-label" ${at} font-size="2.5"${ink}>${esc(p.label)}</text>`);
    }
  }
  if (texts.length) out.push(`<g ${page ? 'class="pc-arts"' : 'id="artwork"'}>${texts.join('')}</g>`);
  return out.join('\n');
}

/** The hatch pattern for glue flaps. Each sheet needs its own id. */
export const hatchDef = (uid) =>
  `<pattern id="hatch-${uid}" patternUnits="userSpaceOnUse" width="2.2" height="2.2" patternTransform="rotate(45)"><rect class="pc-hatch-bg" width="2.2" height="2.2"/><line class="pc-hatch" x1="0" y1="0" x2="0" y2="2.2"/></pattern>`;

const arrow = (x, y, dx, dy) => {
  // A small filled head pointing along (dx, dy).
  const [bx, by] = [x - dx * 2, y - dy * 2];
  return `<polygon class="pc-arrow" points="${f(x)},${f(y)} ${f(bx - dy * 0.7)},${f(by + dx * 0.7)} ${f(bx + dy * 0.7)},${f(by - dx * 0.7)}"/>`;
};

/** Dimension arrows below and left of a net, as in a drawing: fold to fold. */
export function dimsMarkup(net, units) {
  const out = [];
  const { x: xs, y: ys } = net.dims;
  const y0 = net.h + 4.5;
  let lastRow = 0;
  for (const x of xs) out.push(`<line class="pc-ext" x1="${f(x)}" y1="${f(net.h + 1.2)}" x2="${f(x)}" y2="${f(y0 + 1.5)}"/>`);
  for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b] = [xs[i], xs[i + 1]];
    const label = fmt(b - a, units);
    const narrow = b - a < label.length * 1.6 + 1.5;
    const row = narrow && lastRow === 0 ? 1 : 0;
    lastRow = narrow ? row : 0;
    out.push(`<line class="pc-dim" x1="${f(a)}" y1="${f(y0)}" x2="${f(b)}" y2="${f(y0)}"/>`);
    if (b - a > 6) out.push(arrow(a, y0, -1, 0), arrow(b, y0, 1, 0));
    out.push(`<text class="pc-dimtext" x="${f((a + b) / 2)}" y="${f(y0 + 3.9 + row * 3.6)}" text-anchor="middle">${esc(label)}</text>`);
  }
  const x0 = -4.5;
  for (const y of ys) out.push(`<line class="pc-ext" x1="${f(-1.2)}" y1="${f(y)}" x2="${f(x0 - 1.5)}" y2="${f(y)}"/>`);
  for (let i = 0; i + 1 < ys.length; i++) {
    const [a, b] = [ys[i], ys[i + 1]];
    out.push(`<line class="pc-dim" x1="${f(x0)}" y1="${f(a)}" x2="${f(x0)}" y2="${f(b)}"/>`);
    if (b - a > 6) out.push(arrow(x0, a, 0, -1), arrow(x0, b, 0, 1));
    out.push(`<text class="pc-dimtext" x="${f(x0 - 2.2)}" y="${f((a + b) / 2)}" text-anchor="end" dominant-baseline="central">${esc(fmt(b - a, units))}</text>`);
  }
  return `<g class="pc-dims">${out.join('')}</g>`;
}

const mark = (x, y) =>
  `<g class="pc-mark" transform="translate(${f(x)} ${f(y)})"><circle r="1.8"/><line x1="-3.2" y1="0" x2="3.2" y2="0"/><line x1="0" y1="-3.2" x2="0" y2="3.2"/></g>`;

/** Join lines and alignment marks of a tile grid, in net coordinates. Every tile draws them all; its window clips them. */
export function marksMarkup(grid) {
  const out = [];
  const { cols, rows, sx, sy, x0, y0, vw, vh } = grid;
  const xEnd = x0 + cols * sx + OVERLAP;
  const yEnd = y0 + rows * sy + OVERLAP;
  const xs = [];
  const ys = [];
  for (let c = 1; c < cols; c++) xs.push(x0 + c * sx + OVERLAP / 2);
  for (let r = 1; r < rows; r++) ys.push(y0 + r * sy + OVERLAP / 2);
  for (const x of xs) out.push(`<line class="pc-join" x1="${f(x)}" y1="${f(y0)}" x2="${f(x)}" y2="${f(yEnd)}"/>`);
  for (const y of ys) out.push(`<line class="pc-join" x1="${f(x0)}" y1="${f(y)}" x2="${f(xEnd)}" y2="${f(y)}"/>`);
  // Three marks along each join inside every tile it crosses.
  for (const x of xs) for (let r = 0; r < rows; r++) for (const k of [0.2, 0.5, 0.8]) out.push(mark(x, y0 + r * sy + vh * k));
  for (const y of ys) for (let c = 0; c < cols; c++) for (const k of [0.2, 0.5, 0.8]) out.push(mark(x0 + c * sx + vw * k, y));
  return `<g class="pc-marks">${out.join('')}</g>`;
}

/** The tile windows on the overview, numbered by sheet. */
export function gridMarkup(grid, s = 1) {
  const out = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const x = grid.x0 + col * grid.sx;
      const y = grid.y0 + row * grid.sy;
      out.push(`<rect class="pc-tilebox" x="${f(x)}" y="${f(y)}" width="${f(grid.vw)}" height="${f(grid.vh)}"/>`);
      out.push(`<text class="pc-tileno" x="${f(x + 3 / s)}" y="${f(y + 3 / s)}" dominant-baseline="hanging">${grid.first + row * grid.cols + col}</text>`);
    }
  }
  return `<g class="pc-grid">${out.join('')}</g>`;
}

/**
 * The cutting file: every net side by side at true size, cuts and folds on their own layers.
 * No arrows, no legend, no title.
 */
export function cuttingSvg(parts, title) {
  const gap = 10;
  const W = parts.reduce((s, p) => s + p.w, 0) + gap * (parts.length + 1);
  const H = Math.max(...parts.map((p) => p.h)) + 2 * gap;
  let x = gap;
  const groups = parts.map((p) => {
    const g = `<g id="${esc(p.id)}" transform="translate(${f(x)} ${f(gap)})">\n${netMarkup(p, { mode: 'export' })}\n</g>`;
    x += p.w + gap;
    return g;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(W)}mm" height="${f(H)}mm" viewBox="0 0 ${f(W)} ${f(H)}">
<title>${esc(title)}</title>
<desc>Dieline at true size: 1 unit is 1 mm. Red solid lines are cuts. Blue dashed lines are folds. Grey areas take glue.</desc>
${groups.join('\n')}
</svg>
`;
}
