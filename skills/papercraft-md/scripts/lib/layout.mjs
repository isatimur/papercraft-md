// Put the nets on sheets at true scale.
//   Plan A: every net fits one sheet, with its dimension arrows. One page.
//   Plan B: an overview page (scaled down, marked "not to scale"), then each net
//           cut into tiles. Tiles overlap by OVERLAP mm; alignment marks sit in the overlap.
// The page turns landscape or portrait, whichever needs fewer sheets.

import { PAPERS } from './papers.mjs';

/** Sheet frame in mm: margin, title band, foot band, and the gaps between them. */
export const SHEET = { margin: 8, head: 21, foot: 9, gap: 2.5, strip: 8 };
/** Room for the dimension arrows left of and below a net, and a pad on the other sides. */
export const GUTTER = { left: 20, bottom: 14, pad: 1.5, caption: 6 };
export const OVERLAP = 8;
const PART_GAP = 8;
const TILE_PAD = 3;

/** The drawing area of a full sheet. */
export const drawArea = (pw, ph) => ({ w: pw - 2 * SHEET.margin, h: ph - 2 * SHEET.margin - SHEET.head - SHEET.foot - 2 * SHEET.gap });
/** The window of a tile sheet. */
export const tileWindow = (pw, ph) => ({ w: pw - 2 * SHEET.margin, h: ph - 2 * SHEET.margin - 2 * SHEET.strip - 2 * 2 });

/** A net with its arrows: the size it takes and where the net itself starts inside it. */
function frame(net, captions) {
  const top = GUTTER.pad + (captions ? GUTTER.caption : 0);
  return { w: net.w + GUTTER.left + GUTTER.pad, h: net.h + top + GUTTER.bottom, ox: GUTTER.left, oy: top };
}

/** Lay the frames in a row or in a stack. Returns the total size and each net's origin. */
function arrange(parts, mode, frames = parts.map((p) => frame(p, parts.length > 1))) {
  const row = mode === 'row';
  const W = row ? frames.reduce((s, f) => s + f.w, 0) + PART_GAP * (frames.length - 1) : Math.max(...frames.map((f) => f.w));
  const H = row ? Math.max(...frames.map((f) => f.h)) : frames.reduce((s, f) => s + f.h, 0) + PART_GAP * (frames.length - 1);
  let at = 0;
  const items = frames.map((f, i) => {
    const x = row ? at : (W - f.w) / 2;
    const y = row ? (H - f.h) / 2 : at;
    at += (row ? f.w : f.h) + PART_GAP;
    return { part: i, x: x + f.ox, y: y + f.oy };
  });
  return { W, H, items };
}

const ORIENTATIONS = ['landscape', 'portrait'];
const pageSize = (paper, orientation) => (orientation === 'landscape' ? { pw: paper.h, ph: paper.w } : { pw: paper.w, ph: paper.h });

function tileGrid(net, win) {
  const cw = net.w + 2 * TILE_PAD;
  const ch = net.h + 2 * TILE_PAD;
  const count = (c, w) => (c <= w ? 1 : Math.ceil((c - OVERLAP) / (w - OVERLAP)));
  const cols = count(cw, win.w);
  const rows = count(ch, win.h);
  const sx = win.w - OVERLAP;
  const sy = win.h - OVERLAP;
  // Centre the net in the area the tiles cover.
  const x0 = -TILE_PAD - (cols * sx + OVERLAP - cw) / 2;
  const y0 = -TILE_PAD - (rows * sy + OVERLAP - ch) / 2;
  return { cols, rows, sx, sy, x0, y0, vw: win.w, vh: win.h };
}

/**
 * Plan the sheets for a list of nets on a paper.
 * Returns { orientation, pw, ph, tiled, pages }, where a page is one of
 *   { kind: 'full', scale: 1, area, items, W, H }
 *   { kind: 'overview', scale, area, items, W, H, grids }
 *   { kind: 'tile', part, grid, col, row, sheet }
 */
export function plan(parts, paperId) {
  const paper = PAPERS[paperId];
  if (!paper) throw new Error(`unknown paper "${paperId}"; use one of: ${Object.keys(PAPERS).join(', ')}`);

  // Plan A.
  let best = null;
  for (const orientation of ORIENTATIONS) {
    const { pw, ph } = pageSize(paper, orientation);
    const area = drawArea(pw, ph);
    for (const mode of ['row', 'stack']) {
      const a = arrange(parts, mode);
      const slack = Math.min(area.w / a.W, area.h / a.H);
      if (slack >= 1 && (!best || slack > best.slack + 1e-9)) best = { slack, orientation, pw, ph, area, ...a };
    }
  }
  if (best) {
    const { orientation, pw, ph, area, items, W, H } = best;
    return { orientation, pw, ph, tiled: false, pages: [{ kind: 'full', scale: 1, area, items, W, H }] };
  }

  // Plan B.
  let pick = null;
  for (const orientation of ORIENTATIONS) {
    const { pw, ph } = pageSize(paper, orientation);
    const grids = parts.map((p) => tileGrid(p, tileWindow(pw, ph)));
    const sheets = grids.reduce((s, g) => s + g.cols * g.rows, 0);
    if (!pick || sheets < pick.sheets) pick = { orientation, pw, ph, grids, sheets };
  }
  const { orientation, pw, ph, grids } = pick;
  const area = drawArea(pw, ph);
  // The overview shows each net inside the area its tiles cover, with a caption above.
  const CAPTION = 14;
  const covers = grids.map((g) => ({ w: g.cols * g.sx + OVERLAP, h: g.rows * g.sy + OVERLAP + CAPTION, ox: -g.x0, oy: CAPTION - g.y0 }));
  let over = null;
  for (const mode of ['row', 'stack']) {
    const a = arrange(parts, mode, covers);
    const scale = Math.min(area.w / a.W, area.h / a.H, 1);
    if (!over || scale > over.scale) over = { scale, ...a };
  }
  const pages = [{ kind: 'overview', scale: over.scale, area, items: over.items, W: over.W, H: over.H, grids }];
  let sheet = 1;
  grids.forEach((grid, part) => {
    grid.first = sheet + 1;
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) pages.push({ kind: 'tile', part, grid, col, row, sheet: ++sheet });
    }
  });
  return { orientation, pw, ph, tiled: true, pages };
}
