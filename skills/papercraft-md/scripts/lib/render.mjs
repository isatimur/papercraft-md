// Render a dieline document to one self-contained HTML file.
// Every sheet is true scale: one SVG unit is one millimetre and @page matches the paper,
// so 100 mm on the net prints as 100 mm. Nothing is shrunk to fit; a net larger than the
// paper is cut into tiles.

import { esc, langDir } from './text.mjs';
import { PAPERS, DEFAULT_PAPER } from './papers.mjs';
import { STYLES, UNITS, buildParts, sizes, fmt } from './geometry.mjs';
import { plan, SHEET } from './layout.mjs';
import { netMarkup, dimsMarkup, marksMarkup, gridMarkup, hatchDef, cuttingSvg } from './svg.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from '../themes/index.mjs';

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%}
body{background:#d9dcd6;display:flex;flex-direction:column;align-items:center;gap:10mm;padding:10mm 4mm}
.sheet{--ink:#151515;--paper:#fff;--cut:#151515;--fold:#151515;--glue:#151515;--dim:#444;--accent:#0a7d55;
  position:relative;flex:none;width:var(--pw);height:var(--ph);padding:${SHEET.margin}mm;display:grid;
  grid-template-rows:${SHEET.head}mm minmax(0,1fr) ${SHEET.foot}mm;gap:${SHEET.gap}mm;overflow:hidden;
  background:var(--paper);color:var(--ink);font-size:3.1mm;line-height:1.25;box-shadow:0 .4mm 1mm rgba(0,0,0,.12),0 4mm 12mm rgba(0,0,0,.16)}
.sheet-tile{grid-template-rows:${SHEET.strip}mm minmax(0,1fr) ${SHEET.strip}mm;gap:2mm}
.pc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm;min-height:0;overflow:hidden}
.pc-titles{min-width:0;flex:1 1 auto}
.pc-kicker,.pc-title,.pc-meta,.pc-note,.pc-where{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-kicker{font-size:2.9mm;font-weight:600}
.pc-title{font-size:6.2mm;line-height:1.12;font-weight:700}
.pc-title span{font-weight:400}
.pc-meta{font-size:3.1mm}
.pc-legend{flex:none;display:grid;gap:1.1mm;padding:2mm 3mm;border:.3mm solid currentColor;border-radius:1mm;font-size:2.8mm;line-height:1.2}
.pc-legend div{display:flex;align-items:center;gap:2.5mm;white-space:nowrap}
.pc-legend svg{width:11mm;height:3.4mm;flex:none;overflow:visible}
.pc-draw{min-height:0;min-width:0;display:flex;align-items:center;justify-content:center}
.pc-svg{display:block;overflow:hidden;font-family:inherit}
.pc-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:6mm;font-size:2.7mm;min-height:0;overflow:hidden}
.pc-scale{display:flex;align-items:flex-end;gap:2.5mm;flex:none;white-space:nowrap}
.pc-scalebar{display:block;flex:none;height:2.2mm;border:.25mm solid currentColor;background:repeating-linear-gradient(90deg,currentColor 0 10mm,transparent 10mm 20mm)}
.pc-note{flex:1 1 auto;min-width:0;text-align:center}
.pc-page{flex:none;white-space:nowrap}
.pc-strip{display:flex;align-items:center;justify-content:space-between;gap:5mm;font-size:2.9mm;min-height:0;overflow:hidden}
.pc-where{min-width:0}
.pc-where b{font-weight:700}
.pc-map{flex:none;display:grid;gap:.5mm}
.pc-map i{display:block;width:3.4mm;height:2.6mm;border:.25mm solid currentColor}
.pc-map i.on{background:currentColor}
.pc-cut{fill:none;stroke:var(--cut);stroke-width:calc(.5px / var(--s,1));stroke-linejoin:round;stroke-linecap:round}
.pc-fold{fill:none;stroke:var(--fold);stroke-width:calc(.3px / var(--s,1));stroke-dasharray:calc(2.2px / var(--s,1)) calc(1.5px / var(--s,1))}
.pc-glue{stroke:none}
.pc-hatch{stroke:var(--glue);stroke-width:.3px}
.pc-hatch-bg{fill:var(--glue-bg,transparent)}
.pc-art{fill:var(--ink);font-weight:700;letter-spacing:.02em}
.pc-label{fill:var(--dim);letter-spacing:.2em;text-transform:uppercase;opacity:.75}
.pc-dim,.pc-ext{stroke:var(--dim);stroke-width:.2px;fill:none}
.pc-arrow{fill:var(--dim)}
.pc-dimtext{fill:var(--ink);font-size:2.9px}
.pc-caption{fill:var(--ink);font-size:calc(3.3px / var(--s,1));font-weight:700}
.pc-join{stroke:var(--accent);stroke-width:.25px;stroke-dasharray:4 1.2 .6 1.2;fill:none}
.pc-mark circle{fill:none;stroke:var(--accent);stroke-width:.25px}
.pc-mark line{stroke:var(--accent);stroke-width:.25px}
.pc-tilebox{fill:none;stroke:var(--accent);stroke-width:calc(.3px / var(--s,1));stroke-dasharray:calc(3px / var(--s,1)) calc(1.4px / var(--s,1))}
.pc-tileno{fill:var(--accent);font-size:calc(5px / var(--s,1));font-weight:700}
.preview{display:flex;flex-direction:column;align-items:center;gap:12px}
.preview .sheet{zoom:.42}
.preview figcaption{font:500 14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:#26282c}
.preview figcaption span{color:#5f6368;font-weight:400}
body.previews{flex-direction:row;flex-wrap:wrap;justify-content:center;gap:32px;padding:32px 16px}
@media print{
  html,body{background:none}
  body{display:block;padding:0}
  .sheet{box-shadow:none;break-after:page;page-break-after:always;break-inside:avoid}
  .sheet:last-child{break-after:auto;page-break-after:auto}
}`;

function pickTheme(id) {
  const theme = THEMES[id];
  if (!theme) throw new Error(`unknown theme "${id}"; use one of: ${THEME_IDS.join(', ')}`);
  return theme;
}

function fontLink(themes) {
  const families = [...new Set(themes.flatMap((t) => t.fonts || []))];
  if (!families.length) return '';
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&amp;')}&amp;display=swap">`;
}

const f = (n) => String(Math.round(n * 100) / 100);

/** Everything the sheets share: the nets, the plan and the header text. */
function prepare(doc, paperId) {
  const style = STYLES[doc.style];
  const parts = buildParts(doc);
  const paper = paperId || doc.paper || DEFAULT_PAPER;
  const layout = plan(parts, paper);
  const units = doc.units || 'mm';
  const s = sizes(doc);
  const inside = `${fmt(s.L, units, false)} × ${fmt(s.W, units, false)} × ${fmt(s.D, units, false)} ${units}`;
  const paperLabel = `${PAPERS[paper].label} ${layout.orientation}`;
  return { style, parts, paper, layout, units, inside, paperLabel, thickness: fmt(s.t, units), bar: units === 'in' ? { mm: 101.6, label: '4 in' } : { mm: 100, label: '100 mm' } };
}

function legend(uid, tiled) {
  const row = (shape, label) => `<div><svg viewBox="0 0 11 3.4" aria-hidden="true">${shape}</svg><span>${label}</span></div>`;
  return `<div class="pc-legend" dir="ltr">
${row('<line class="pc-cut" x1="0" y1="1.7" x2="11" y2="1.7"/>', 'Cut line (cut)')}
${row('<line class="pc-fold" x1="0" y1="1.7" x2="11" y2="1.7"/>', 'Fold line (fold)')}
${row(`<defs>${hatchDef(uid + 'l')}</defs><rect class="pc-glue" fill="url(#hatch-${uid}l)" x="0" y="0" width="11" height="3.4"/><rect class="pc-ext" x="0" y="0" width="11" height="3.4"/>`, 'Glue flap (glue)')}
${tiled ? row('<line class="pc-tilebox" x1="0" y1="1.7" x2="11" y2="1.7"/>', 'Sheet edge (tile)') : ''}
</div>`;
}

/** The sheets of one document in one theme. `uid` keeps SVG ids apart when a page holds several documents. */
function sheets(doc, theme, ctx, uid, firstOnly = false) {
  const { style, parts, layout, units, inside, paperLabel, thickness, bar } = ctx;
  const total = layout.pages.length;
  const size = `--pw:${layout.pw}mm;--ph:${layout.ph}mm`;
  const title = `<p class="pc-kicker" dir="auto">${esc(doc.title)}</p>`;
  const pages = firstOnly ? layout.pages.slice(0, 1) : layout.pages;
  return pages
    .map((page, index) => {
      const id = `${uid}p${index}`;
      const sheetNo = `Sheet ${index + 1} of ${total}`;
      if (page.kind === 'tile') {
        const part = parts[page.part];
        const g = page.grid;
        const vx = g.x0 + page.col * g.sx;
        const vy = g.y0 + page.row * g.sy;
        const map = Array.from({ length: g.rows * g.cols }, (_, i) => `<i${i === page.row * g.cols + page.col ? ' class="on"' : ''}></i>`).join('');
        return `<section class="sheet sheet-tile theme-${theme.id}" style="${size}" data-kind="tile">
<header class="pc-strip"><p class="pc-where" dir="auto"><b>${esc(doc.title)}</b> · ${esc(part.label)} · row ${page.row + 1} of ${g.rows}, column ${page.col + 1} of ${g.cols}</p><div class="pc-map" style="grid-template-columns:repeat(${g.cols},auto)" aria-hidden="true">${map}</div></header>
<div class="pc-draw"><svg class="pc-svg" data-true="1" xmlns="http://www.w3.org/2000/svg" viewBox="${f(vx)} ${f(vy)} ${f(g.vw)} ${f(g.vh)}" width="${f(g.vw)}mm" height="${f(g.vh)}mm" direction="ltr" role="img" aria-label="${esc(part.label)}, tile ${page.sheet - g.first + 1}">
<defs>${hatchDef(id)}</defs>
<g class="pc-net">${netMarkup(part, { uid: id })}</g>
${marksMarkup(g)}
</svg></div>
<footer class="pc-foot"><div class="pc-scale"><span class="pc-scalebar" data-mm="50" style="width:50mm"></span><span>${units === 'in' ? '50 mm (1.97 in)' : '50 mm'}</span></div><p class="pc-note">Print at 100%. Trim on the dot-dash lines, match the round marks, then tape.</p><p class="pc-page">${sheetNo} · ${esc(paperLabel)}</p></footer>
</section>`;
      }
      const over = page.kind === 'overview';
      const s = page.scale;
      const vw = page.area.w / s;
      const vh = page.area.h / s;
      const dx = (vw - page.W) / 2;
      const dy = (vh - page.H) / 2;
      const nets = page.items
        .map((item) => {
          const part = parts[item.part];
          const flat = over ? ` · flat size ${fmt(part.w, units, false)} × ${fmt(part.h, units)}` : '';
          const grid = over ? page.grids[item.part] : null;
          const [cx, cy] = over ? [grid.x0, grid.y0 - 4] : [0, -2.2];
          const caption = parts.length > 1 || over ? `<text class="pc-caption" x="${f(cx)}" y="${f(cy)}">${esc(part.label + flat)}</text>` : '';
          const arrows = over ? '' : dimsMarkup(part, units);
          return `<g transform="translate(${f(item.x + dx)} ${f(item.y + dy)})">${caption}<g class="pc-net">${netMarkup(part, { uid: id, labels: !over || s > 0.6 })}</g>${arrows}${over ? gridMarkup(grid, s) : ''}</g>`;
        })
        .join('\n');
      const meta = over
        ? `Overview at ${Math.round(s * 100)}% · not to scale · sheets 2 to ${total} are true size`
        : `Units: ${UNITS[units].label} · Paper: ${esc(thickness)} · Arrows run fold to fold`;
      const scale = over
        ? `<div class="pc-scale" dir="ltr"><span>Do not cut this sheet. It shows how the sheets join.</span></div>`
        : `<div class="pc-scale" dir="ltr"><span class="pc-scalebar" data-mm="${bar.mm}" style="width:${bar.mm}mm"></span><span>${bar.label} at 100%</span></div>`;
      return `<section class="sheet theme-${theme.id}${over ? ' sheet-overview' : ''}" style="${size};--s:${f(s)}" data-kind="${page.kind}">
<header class="pc-head"><div class="pc-titles">${title}<h1 class="pc-title" dir="ltr">${esc(style.label)} <span>(dieline)</span></h1><p class="pc-meta" dir="ltr">Inside (L × W × D): ${esc(inside)}</p><p class="pc-meta" dir="ltr">${meta}</p></div>${legend(id, over)}</header>
<div class="pc-draw"><svg class="pc-svg"${over ? '' : ' data-true="1"'} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(vw)} ${f(vh)}" width="${f(page.area.w)}mm" height="${f(page.area.h)}mm" direction="ltr" role="img" aria-label="${esc(style.label)} dieline">
<defs>${hatchDef(id)}</defs>
${nets}
</svg></div>
<footer class="pc-foot">${scale}<p class="pc-note" dir="auto">${esc(doc.note || '')}</p><p class="pc-page" dir="ltr">${sheetNo} · ${esc(paperLabel)}</p></footer>
</section>`;
    })
    .join('\n');
}

function page({ doc, themes, ctx, body, webfonts, cls = '' }) {
  const lang = doc.lang || 'en';
  const { layout } = ctx;
  return `<!doctype html>
<html lang="${esc(lang)}" dir="${langDir(lang)}" data-fit="ok" data-pw="${layout.pw}" data-ph="${layout.ph}" data-sheets="${layout.pages.length}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}</title>
${webfonts ? fontLink(themes) : ''}
<style>
@page{size:${layout.pw}mm ${layout.ph}mm;margin:0}
${BASE_CSS}
${themes.map((t) => t.css).join('\n')}
</style>
</head>
<body${cls ? ` class="${cls}"` : ''}>
${body}
</body>
</html>
`;
}

/** Sheet count, orientation and tiling of a document on a paper. */
export function describe(doc, { paper } = {}) {
  const ctx = prepare(doc, paper);
  return { sheets: ctx.layout.pages.length, tiled: ctx.layout.tiled, orientation: ctx.layout.orientation, paper: ctx.paper, paperLabel: ctx.paperLabel, parts: ctx.parts.map((p) => ({ id: p.id, w: p.w, h: p.h })) };
}

/** Render the print-ready dieline. Options override the document's theme and paper. */
export function renderDieline(doc, { theme, paper, webfonts = true } = {}) {
  const t = pickTheme(theme || doc.theme || DEFAULT_THEME);
  const ctx = prepare(doc, paper);
  return page({ doc, themes: [t], ctx, body: sheets(doc, t, ctx, 'd'), webfonts });
}

/** The default preview: the document's theme first, then the next ones in the list. */
export function previewThemes(doc, count = 3) {
  const start = Math.max(0, THEME_IDS.indexOf(doc.theme || DEFAULT_THEME));
  return Array.from({ length: Math.min(count, THEME_IDS.length) }, (_, i) => THEME_IDS[(start + i) % THEME_IDS.length]);
}

/** Render the first sheet in several themes side by side, for the user to pick one. */
export function renderPreview(doc, { themes, paper, webfonts = true } = {}) {
  const list = (themes || previewThemes(doc)).map(pickTheme);
  const ctx = prepare(doc, paper);
  const body = list
    .map((t, i) => `<figure class="preview">${sheets(doc, t, ctx, `v${i}`, true)}<figcaption>${esc(t.id)} <span>· ${esc(t.label)}</span></figcaption></figure>`)
    .join('\n');
  return page({ doc, themes: list, ctx, body, webfonts, cls: 'previews' });
}

/** The SVG file for a cutting machine. */
export function renderCuttingSvg(doc) {
  return cuttingSvg(buildParts(doc), doc.title);
}
