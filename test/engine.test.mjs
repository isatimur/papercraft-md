// Engine tests: validation, box geometry, folding, sheet layout, rendering, schema agreement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, LIMITS, REQUIRED, PANEL_TEXT_LIMIT } from '../skills/papercraft-md/scripts/lib/validate.mjs';
import { renderDieline, renderPreview, renderCuttingSvg, describe, previewThemes } from '../skills/papercraft-md/scripts/lib/render.mjs';
import { buildParts, STYLES, STYLE_IDS, UNIT_IDS, fmt, trayOutside, clearance } from '../skills/papercraft-md/scripts/lib/geometry.mjs';
import { fold } from '../skills/papercraft-md/scripts/lib/fold.mjs';
import { plan, tileWindow, drawArea, OVERLAP, GUTTER } from '../skills/papercraft-md/scripts/lib/layout.mjs';
import { textDir, langDir, esc } from '../skills/papercraft-md/scripts/lib/text.mjs';
import { PAPERS, PAPER_IDS } from '../skills/papercraft-md/scripts/lib/papers.mjs';
import { THEMES, THEME_IDS } from '../skills/papercraft-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json'));
const load = (f) => JSON.parse(fs.readFileSync(path.join(root, 'examples', f), 'utf8'));
const base = { title: 'Tea carton', style: 'tuck-end', length: 70, width: 25, depth: 60, thickness: 0.4 };
const [L, W, D, t] = [70, 25, 60, 0.4];
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-3, `${msg || ''} expected ${b}, got ${a}`);
const panel = (net, id) => net.panels.find((p) => p.id === id);
const net = (style, more = {}) => buildParts({ ...base, style, ...more });

test('there are at least five examples, every style has one, and every example is valid', () => {
  assert.ok(examples.length >= 5);
  const docs = examples.map(load);
  for (const [i, doc] of docs.entries()) assert.deepEqual(validate(doc).errors, [], examples[i]);
  assert.deepEqual([...new Set(docs.map((d) => d.style))].sort(), [...STYLE_IDS].sort());
});

test('validate: required fields, unknown fields, limits, enums', () => {
  assert.deepEqual(validate(base), { errors: [], warnings: [] });
  assert.match(validate({ ...base, title: undefined }).errors.join(), /"title" is required/);
  assert.match(validate({ ...base, style: undefined }).errors.join(), /"style" is missing/);
  assert.match(validate({ ...base, style: 'cube' }).errors.join(), /"style" is "cube"; use one of: tuck-end/);
  assert.match(validate({ ...base, length: undefined }).errors.join(), /"length" is required/);
  assert.match(validate({ ...base, width: '25' }).errors.join(), /"width" must be a number in mm, without quotes/);
  assert.match(validate({ ...base, depth: 2 }).errors.join(), /"depth" is 2 mm; use a value from 10 mm to 1500 mm/);
  assert.match(validate({ ...base, thickness: 9 }).errors.join(), /"thickness" is 9 mm/);
  assert.match(validate({ ...base, colour: 'red' }).errors.join(), /unknown field "colour"/);
  assert.match(validate({ ...base, title: 'x'.repeat(81) }).errors.join(), /81 characters; the limit is 80/);
  assert.match(validate({ ...base, units: 'cm' }).errors.join(), /"units" is "cm"/);
  assert.match(validate({ ...base, theme: 'neon' }).errors.join(), /"theme" is "neon"/);
  assert.match(validate({ ...base, paper: 'a9' }).errors.join(), /"paper" is "a9"/);
  assert.match(validate({ ...base, lang: 'english!' }).errors.join(), /"lang"/);
  assert.match(validate({ ...base, note: 5 }).errors.join(), /"note" must be text/);
  assert.match(validate({ ...base, lidDepth: 20 }).errors.join(), /only applies to the style "gift-box"/);
  assert.match(validate({ ...base, style: 'gift-box', lidDepth: 80 }).errors.join(), /cannot be more than "depth"/);
  assert.match(validate({ ...base, style: 'pillow' }).errors.join(), /pillow box needs "depth" at most 0.6/);
  assert.match(validate([]).errors.join(), /one JSON object/);
  assert.match(validate(null).errors.join(), /one JSON object/);
});

test('validate: inches use their own limits and messages', () => {
  assert.deepEqual(validate({ ...base, units: 'in', length: 4, width: 2, depth: 3, thickness: 0.02 }).errors, []);
  assert.match(validate({ ...base, units: 'in', length: 0.1, width: 2, depth: 3, thickness: 0.02 }).errors.join(), /"length" is 0.1 in; use a value from 0.394 in to 59.055 in/);
});

test('validate: panel artwork', () => {
  assert.deepEqual(validate({ ...base, panels: { front: { text: 'Tea', color: '#c8a06a' }, lid: { color: '#fff' } } }).errors, []);
  assert.match(validate({ ...base, panels: { roof: { text: 'x' } } }).errors.join(), /"panels.roof" is not a panel of the style "tuck-end"; use one of: front, back/);
  assert.match(validate({ ...base, panels: { front: { text: 'x', color: 'red' } } }).errors.join(), /hex colour/);
  assert.match(validate({ ...base, panels: { front: { text: 'x', font: 'y' } } }).errors.join(), /unknown field "panels.front.font"/);
  assert.match(validate({ ...base, panels: { front: 'Tea' } }).errors.join(), /must be an object/);
  assert.match(validate({ ...base, panels: [] }).errors.join(), /"panels" must be an object/);
  assert.equal(validate({ ...base, panels: { front: { text: '🌱'.repeat(PANEL_TEXT_LIMIT) } } }).errors.length, 0);
  assert.match(validate({ ...base, panels: { front: { text: '🌱'.repeat(PANEL_TEXT_LIMIT + 1) } } }).errors.join(), /41 characters; the limit is 40/);
  assert.match(validate({ ...base, panels: { left: { text: 'A very long line for a narrow side panel' } } }).warnings.join(), /prints very small/);
});

test('validate warns when the net needs tiles', () => {
  const big = { ...base, style: 'mailer', length: 200, width: 150, depth: 50 };
  assert.match(validate(big).warnings.join(), /larger than one A4 sheet: it prints as an overview plus \d+ true-size sheets/);
  assert.deepEqual(validate(base).warnings, []);
});

test('the skill copy of the schema matches schema/, and both match the engine', () => {
  const a = fs.readFileSync(path.join(root, 'schema/papercraft-md.schema.json'), 'utf8');
  const b = fs.readFileSync(path.join(root, 'skills/papercraft-md/schema.json'), 'utf8');
  assert.equal(b, a, 'copy schema/papercraft-md.schema.json to skills/papercraft-md/schema.json');
  const schema = JSON.parse(a);
  assert.deepEqual(schema.properties.theme.enum, THEME_IDS);
  assert.deepEqual(schema.properties.paper.enum, PAPER_IDS);
  assert.deepEqual(schema.properties.style.enum, STYLE_IDS);
  assert.deepEqual(schema.properties.units.enum, UNIT_IDS);
  assert.deepEqual(schema.required, REQUIRED);
  for (const [k, max] of Object.entries(LIMITS)) assert.equal(schema.properties[k].maxLength, max, k);
  assert.equal(schema.properties.panels.additionalProperties.properties.text.maxLength, PANEL_TEXT_LIMIT);
});

// ---------------------------------------------------------------- geometry

test('fold-to-fold size is the inside size plus one paper thickness', () => {
  const [box] = net('tuck-end');
  for (const id of ['front', 'back']) {
    near(panel(box, id).w, L + t, `${id} width`);
    near(panel(box, id).h, D + t, `${id} height`);
  }
  for (const id of ['left', 'right']) near(panel(box, id).w, W + t, `${id} width`);
  // The lid drops between the walls, so it is the inside size exactly.
  near(panel(box, 'lid').w, L, 'lid width');
  near(panel(box, 'lid').h, W, 'lid depth');
});

test('a thicker paper makes a larger net for the same inside size', () => {
  const thin = net('tuck-end', { thickness: 0.2 })[0];
  const thick = net('tuck-end', { thickness: 1 })[0];
  near(panel(thick, 'front').w - panel(thin, 'front').w, 0.8);
  assert.ok(thick.w > thin.w && thick.h > thin.h);
});

test('tuck-end: the folded walls stand the inside size apart', () => {
  const [box] = net('tuck-end');
  const f = fold(box, 'front');
  // Fold lines sit on the paper centre, so wall centres are inside + t apart.
  near(f.back.centre[2] - f.front.centre[2] - t, W, 'front to back');
  near(f.right.centre[0] - f.left.centre[0] - t, L, 'side to side');
  near(f.bottom.centre[1] - f.lid.centre[1] - t, D, 'lid to bottom');
  assert.deepEqual(f.back.normal, [0, 0, 1]);
  assert.deepEqual(f.left.normal, [-1, 0, 0]);
});

test('tuck-end artwork: the front reads upright, the lid reads from the front', () => {
  const f = fold(net('tuck-end')[0], 'front');
  // The viewer stands at -z and looks at the front; up is -y.
  assert.deepEqual(f.front.up, [0, -1, 0]);
  assert.deepEqual(f.front.right, [1, 0, 0]);
  assert.deepEqual(f.front.normal, [0, 0, -1]);
  // Closed lid: it faces up, the top of its text points to the back, and the text runs left to right.
  assert.deepEqual(f.lid.normal, [0, -1, 0]);
  assert.deepEqual(f.lid.up, [0, 0, 1]);
  assert.deepEqual(f.lid.right, [1, 0, 0]);
  // The sides and the back read upright too.
  for (const id of ['left', 'right', 'back']) assert.deepEqual(f[id].up, [0, -1, 0], id);
  // In the flat net that means the lid text is printed upside down.
  assert.equal(panel(net('tuck-end')[0], 'lid').rot, 180);
});

test('mailer: inside size and artwork after folding', () => {
  const [box] = net('mailer');
  near(panel(box, 'base').w, L + 3 * t, 'rolled side walls add a thickness each');
  near(panel(box, 'base').h, W + t);
  const f = fold(box, 'base');
  // The base lies printed side down, so up is +z.
  near(f.lid.centre[2] - t, D, 'base to lid');
  near(f.front.centre[1] - f.back.centre[1] - t, W, 'front to back');
  near(f.right.centre[0] - f.left.centre[0] - 3 * t, L, 'side to side');
  assert.deepEqual(f.lid.normal, [0, 0, 1]);
  assert.deepEqual(f.front.up, [0, 0, 1]);
  assert.deepEqual(f.back.up, [0, 0, 1]);
  assert.deepEqual(f.left.up, [0, 0, 1]);
  // The top of the lid text points away from the front wall.
  assert.deepEqual(f.lid.up, [0, -1, 0]);
  assert.deepEqual(f.front.normal, [0, 1, 0]);
});

test('gift box: the lid clears the base, and both parts read upright', () => {
  const [bottom, lid] = net('gift-box', { width: 50, lidDepth: 20 });
  const out = trayOutside(L, 50, D, t);
  const c = clearance(t);
  near(panel(bottom, 'base').w, L + 3 * t);
  near(panel(bottom, 'base').h, 50 + t);
  near(panel(bottom, 'front').h, D + t / 2);
  // Inside of the lid = outside of the base + clearance.
  near(panel(lid, 'lid').w - 3 * t, out.L + c, 'lid length');
  near(panel(lid, 'lid').h - t, out.W + c, 'lid width');
  near(panel(lid, 'lid-front').h, 20 + t / 2, 'lid depth');
  const fb = fold(bottom, 'base');
  for (const id of ['front', 'back', 'left', 'right']) assert.deepEqual(fb[id].up, [0, 0, 1], `base ${id}`);
  // The lid top faces the viewer (-z is up), so its walls hang toward +z.
  const fl = fold(lid, 'lid');
  for (const id of ['lid-front', 'lid-back', 'lid-left', 'lid-right']) assert.deepEqual(fl[id].up, [0, 0, -1], id);
  assert.deepEqual(fl['lid-front'].normal, [0, 1, 0]);
});

test('sleeve and tray: the sleeve is the outside of the tray plus clearance', () => {
  const [sleeve, tray] = net('sleeve-tray', { width: 44, depth: 14 });
  const out = trayOutside(L, 44, 14, t);
  const c = clearance(t);
  near(panel(sleeve, 'top').w, out.L, 'sleeve length');
  near(panel(sleeve, 'top').h - t, out.W + c, 'sleeve width');
  near(panel(sleeve, 'front').h - t, out.D + c, 'sleeve height');
  near(panel(tray, 'tray-base').w, L + 3 * t);
  const f = fold(sleeve, 'top');
  near(Math.abs(f.bottom.centre[2] - f.top.centre[2]) - t, out.D + c, 'top to bottom after folding');
  assert.deepEqual(f.front.up, [0, 0, -1]);
  assert.deepEqual(f.back.up, [0, 0, -1]);
});

test('pillow and pyramid sizes', () => {
  const [p] = net('pillow', { width: 70, depth: 26, length: 95 });
  near(panel(p, 'front').w, 70 + t);
  near(p.dims.y[1] - p.dims.y[0], 13, 'each end dips by half the depth');
  near(p.dims.y[2] - p.dims.y[1], 95 + 26, 'edge length');
  const [y] = net('pyramid', { length: 50, width: 40, depth: 52 });
  near(panel(y, 'base').w, 50 + t);
  near(panel(y, 'base').h, 40 + t);
  const h = 52 + t / 2;
  near(y.dims.y[1] - y.dims.y[0], Math.hypot(h, (40 + t) / 2), 'slant of the long faces');
  near(y.dims.x[1] - y.dims.x[0], Math.hypot(h, (50 + t) / 2), 'slant of the short faces');
});

test('every style builds a closed outline with folds, and inches convert', () => {
  for (const style of STYLE_IDS) {
    const doc = { ...base, style, ...(style === 'pillow' ? { width: 70, depth: 26 } : {}) };
    for (const part of buildParts(doc)) {
      assert.ok(part.w > 0 && part.h > 0, style);
      assert.ok(part.folds.length > 0, style);
      for (const cut of part.cuts) assert.equal(cut.at(-1)[0], 'Z', `${style}: closed outline`);
      for (const cmd of [...part.cuts.flat(), ...part.folds.flat()]) for (const n of cmd.slice(1)) assert.ok(Number.isFinite(n), `${style}: ${cmd}`);
      const ids = part.panels.filter((p) => p.art).map((p) => p.id);
      for (const id of ids) assert.ok(STYLES[style].panels.includes(id));
    }
    const all = buildParts(doc).flatMap((part) => part.panels.filter((p) => p.art).map((p) => p.id));
    assert.deepEqual([...all].sort(), [...STYLES[style].panels].sort(), `${style}: every listed panel exists`);
  }
  const mm = buildParts(base)[0];
  const inch = buildParts({ ...base, units: 'in', length: 70 / 25.4, width: 25 / 25.4, depth: 60 / 25.4, thickness: 0.4 / 25.4 })[0];
  near(inch.w, mm.w);
  assert.equal(fmt(25.4, 'in'), '1 in');
  assert.equal(fmt(55.4), '55.4 mm');
  assert.equal(fmt(60, 'mm', false), '60');
});

// ---------------------------------------------------------------- layout

test('a small net prints on one sheet; the sheet turns to fit', () => {
  const one = plan(buildParts(base), 'a4');
  assert.equal(one.tiled, false);
  assert.equal(one.pages.length, 1);
  assert.equal(one.orientation, 'landscape');
  const [page] = one.pages;
  assert.ok(page.W <= page.area.w && page.H <= page.area.h);
  assert.equal(page.scale, 1);
  const tall = plan(net('pillow', { width: 70, depth: 26, length: 95 }), 'a4');
  assert.equal(tall.orientation, 'portrait');
});

test('a large net is tiled: the tiles cover it and overlap', () => {
  const parts = net('mailer', { length: 200, width: 150, depth: 50 });
  for (const paper of PAPER_IDS) {
    const p = plan(parts, paper);
    if (!p.tiled) continue;
    assert.equal(p.pages[0].kind, 'overview');
    assert.ok(p.pages[0].scale < 1);
    const tiles = p.pages.filter((x) => x.kind === 'tile');
    assert.equal(tiles.length, p.pages.length - 1);
    const g = tiles[0].grid;
    assert.equal(tiles.length, g.cols * g.rows);
    const win = tileWindow(p.pw, p.ph);
    assert.ok(g.x0 <= 0 && g.y0 <= 0, 'the first tile starts before the net');
    assert.ok(g.x0 + (g.cols - 1) * g.sx + win.w >= parts[0].w, `${paper}: covers the width`);
    assert.ok(g.y0 + (g.rows - 1) * g.sy + win.h >= parts[0].h, `${paper}: covers the height`);
    near(win.w - g.sx, OVERLAP, 'neighbours share a strip');
    tiles.forEach((tile, i) => assert.equal(tile.sheet, i + 2));
  }
  assert.equal(plan(parts, 'a4').tiled, true);
  assert.ok(plan(parts, 'a3').pages.length < plan(parts, 'a4').pages.length, 'a larger paper needs fewer sheets');
});

test('two parts share a sheet when they fit', () => {
  const p = plan(net('sleeve-tray', { length: 72, width: 44, depth: 14 }), 'a4');
  assert.equal(p.pages.length, 1);
  assert.equal(p.pages[0].items.length, 2);
  assert.ok(drawArea(p.pw, p.ph).w >= p.pages[0].W);
  assert.ok(GUTTER.left > 0);
});

// ---------------------------------------------------------------- rendering

test('render: the page size, one true-scale drawing per sheet, theme CSS', () => {
  for (const theme of THEME_IDS) {
    for (const paper of PAPER_IDS) {
      const html = renderDieline(base, { theme, paper });
      const info = describe(base, { paper });
      const p = PAPERS[paper];
      const [pw, ph] = info.orientation === 'landscape' ? [p.h, p.w] : [p.w, p.h];
      assert.match(html, new RegExp(`@page\\{size:${pw}mm ${ph}mm;margin:0\\}`));
      assert.equal((html.match(/<section class="sheet /g) || []).length, info.sheets);
      assert.match(html, new RegExp(`class="sheet theme-${theme}"`));
      assert.match(html, /data-fit="ok"/);
      assert.match(html, /<title>Tea carton<\/title>/);
      assert.match(html, /Inside \(L × W × D\): 70 × 25 × 60 mm/);
      assert.match(html, /data-mm="100" style="width:100mm"/);
    }
  }
});

test('render: one SVG unit is one millimetre on every true-scale drawing', () => {
  const docs = [base, { ...base, style: 'mailer', length: 200, width: 150, depth: 50 }];
  for (const doc of docs) {
    const html = renderDieline(doc);
    const svgs = [...html.matchAll(/<svg class="pc-svg"( data-true="1")? [^>]*viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)" width="([\d.]+)mm" height="([\d.]+)mm"/g)];
    assert.ok(svgs.length >= 1);
    for (const m of svgs) {
      if (m[1]) {
        assert.equal(m[4], m[6], 'viewBox width equals the width in mm');
        assert.equal(m[5], m[7], 'viewBox height equals the height in mm');
      } else assert.notEqual(m[4], m[6], 'the overview is scaled');
    }
  }
  assert.match(renderDieline(docs[1]), /Overview at \d+% · not to scale/);
  assert.match(renderDieline(docs[1]), /class="pc-mark"/);
});

test('render: dimension arrows, legend, glue hatch and artwork', () => {
  const html = renderDieline({ ...base, panels: { front: { text: 'FERNHILL', color: '#224433' }, lid: { text: 'OPEN' } } });
  assert.match(html, />70\.4 mm<\/text>/);
  assert.match(html, />60\.4 mm<\/text>/);
  assert.match(html, /Cut line \(cut\)/);
  assert.match(html, /Fold line \(fold\)/);
  assert.match(html, /Glue flap \(glue\)/);
  assert.match(html, /class="pc-glue" fill="url\(#hatch-dp0\)"/);
  assert.match(html, /<polygon points="[^"]+" fill="#224433"\/>/);
  assert.match(html, /data-panel="front" transform="translate\([\d. ]+\) rotate\(0\)"[^>]*style="fill:#ffffff">FERNHILL</);
  assert.match(html, /data-panel="lid" transform="translate\([\d. ]+\) rotate\(180\)"[^>]*>OPEN</);
  const inches = renderDieline({ ...base, units: 'in', length: 2, width: 1, depth: 1.5, thickness: 0.02 });
  assert.match(inches, /Inside \(L × W × D\): 2 × 1 × 1.5 in/);
  assert.match(inches, />2\.02 in<\/text>/);
  assert.match(inches, /data-mm="101.6"/);
});

test('render: options override the document; unknown theme, paper and style throw', () => {
  assert.match(renderDieline({ ...base, theme: 'sketch' }), /theme-sketch/);
  assert.match(renderDieline({ ...base, theme: 'sketch' }, { theme: 'studio' }), /class="sheet theme-studio"/);
  assert.throws(() => renderDieline(base, { theme: 'neon' }), /unknown theme/);
  assert.throws(() => renderDieline(base, { paper: 'a9' }), /unknown paper/);
  assert.throws(() => renderDieline({ ...base, style: 'cube' }), /unknown style/);
  assert.throws(() => renderDieline({ ...base, length: 'x' }), /"length" must be a number/);
  assert.doesNotMatch(renderDieline(base, { webfonts: false }), /fonts\.googleapis/);
  assert.match(renderDieline(base), /fonts\.googleapis/);
});

test('preview: three themes side by side by default, with labels', () => {
  assert.deepEqual(previewThemes(base), THEME_IDS.slice(0, 3));
  assert.equal(previewThemes({ ...base, theme: 'sketch' })[0], 'sketch');
  const html = renderPreview(base);
  assert.equal((html.match(/<figure class="preview">/g) || []).length, 3);
  for (const id of THEME_IDS.slice(0, 3)) assert.match(html, new RegExp(`${id} <span>· ${esc(THEMES[id].label)}`));
  assert.equal((renderPreview(base, { themes: THEME_IDS }).match(/<figure/g) || []).length, THEME_IDS.length);
  const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'pattern ids are unique in one page');
});

test('cutting file: true size in mm, cut and fold layers, no page furniture', () => {
  const svg = renderCuttingSvg({ ...base, panels: { front: { text: 'TEA' } } });
  const [box] = buildParts(base);
  const m = svg.match(/<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="([\d.]+)mm" height="([\d.]+)mm" viewBox="0 0 ([\d.]+) ([\d.]+)">/);
  assert.ok(m, 'svg root');
  assert.equal(m[1], m[3]);
  assert.equal(m[2], m[4]);
  near(Number(m[1]), Math.round((box.w + 20) * 100) / 100);
  assert.match(svg, /<g id="cut"><path fill="none" stroke="#e02020"/);
  assert.match(svg, /<g id="fold"><path fill="none" stroke="#1f5fd0"[^>]*stroke-dasharray/);
  assert.match(svg, /<g id="glue">/);
  assert.match(svg, />TEA<\/text>/);
  assert.doesNotMatch(svg, /class=|pc-dim|<style/);
  assert.equal((renderCuttingSvg({ ...base, style: 'gift-box' }).match(/<g id="(base|lid)"/g) || []).length, 2);
});

test('right-to-left and non-Latin text', () => {
  assert.equal(textDir('مرحبا'), 'rtl');
  assert.equal(textDir('שלום'), 'rtl');
  assert.equal(textDir('123 hello'), 'ltr');
  assert.equal(textDir('123'), 'auto');
  assert.equal(langDir('ar'), 'rtl');
  assert.equal(langDir('fa-IR'), 'rtl');
  assert.equal(langDir('pt-BR'), 'ltr');
  const doc = { ...base, title: 'علبة حلوى العيد', lang: 'ar', panels: { front: { text: 'عيد مبارك' } }, note: 'مخبز الياسمين' };
  assert.deepEqual(validate(doc).errors, []);
  const html = renderDieline(doc);
  assert.match(html, /<html lang="ar" dir="rtl"/);
  assert.match(html, /<p class="pc-kicker" dir="auto">علبة حلوى العيد<\/p>/);
  assert.match(html, /direction="rtl" unicode-bidi="plaintext"[^>]*>عيد مبارك<\/text>/);
  // The drawing and the measurements stay left to right.
  assert.match(html, /<svg class="pc-svg" data-true="1"[^>]*direction="ltr"/);
  const jp = renderDieline({ ...base, title: '灯りのギフト', panels: { lid: { text: 'ありがとう' } } });
  assert.match(jp, /灯りのギフト/);
  assert.match(jp, />ありがとう<\/text>/);
  assert.match(jp, /<html lang="en" dir="ltr"/);
});

test('every theme has an id, label, mood, fonts and scoped CSS', () => {
  assert.equal(THEME_IDS.length, 5);
  for (const [id, th] of Object.entries(THEMES)) {
    assert.equal(th.id, id);
    for (const k of ['label', 'mood', 'css']) assert.equal(typeof th[k], 'string', `${id}.${k}`);
    assert.ok(Array.isArray(th.fonts) && th.fonts.length > 0);
    for (const rule of th.css.split('}').map((r) => r.trim()).filter(Boolean)) {
      assert.match(rule, new RegExp(`^\\.theme-${id}`), `${id}: scope every rule to .theme-${id}: ${rule.slice(0, 60)}`);
    }
  }
  assert.equal(new Set(Object.values(THEMES).map((th) => th.fonts[0])).size, 5, 'each theme has its own typeface');
});
