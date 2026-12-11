// Every piece of user text must reach the page escaped. Two layers:
//   1. known attack strings in every text field, style and theme;
//   2. a seeded property test with random hostile text (replay with the seed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDieline, renderPreview, renderCuttingSvg } from '../skills/papercraft-md/scripts/lib/render.mjs';
import { validate } from '../skills/papercraft-md/scripts/lib/validate.mjs';
import { STYLES, STYLE_IDS } from '../skills/papercraft-md/scripts/lib/geometry.mjs';
import { THEME_IDS } from '../skills/papercraft-md/scripts/themes/index.mjs';

const ATTACKS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "'><iframe src=javascript:alert(1)>",
  '</title><script>alert(1)</script>',
  '</style><script>alert(1)</script>',
  '</text><foreignObject><b onmouseover=alert(1)>x</b></foreignObject>',
  '&lt;script&gt; already escaped &amp; stays text',
];
const base = { title: 'T', style: 'tuck-end', length: 70, width: 40, depth: 60 };
const sizeFor = (style) => (style === 'pillow' ? { width: 80, depth: 30 } : {});

/** The page holds no script at all, no injected tag, and no event handler attribute. */
function assertSafe(html, label) {
  assert.equal((html.match(/<script\b/gi) || []).length, 0, `${label}: no script`);
  // Look at attribute names only: drop quoted values, which hold escaped text.
  for (const [tag] of html.matchAll(/<[a-z][^>]*>/gi)) {
    assert.doesNotMatch(tag.replace(/"[^"]*"/g, '""'), /\son[a-z]+\s*=/i, `${label}: event handler attribute in ${tag.slice(0, 80)}`);
  }
  assert.doesNotMatch(html, /<(img|iframe|foreignObject)\b|<b\s/i, `${label}: injected tag`);
  assert.doesNotMatch(html, /<[^>]*javascript:/i, `${label}: javascript: URL in a tag`);
}

/** Put the attack into one field: the title, the note, or the text of a panel. */
function withAttack(style, field, attack) {
  const doc = { ...base, style, ...sizeFor(style) };
  if (field === 'title' || field === 'note') return { ...doc, [field]: attack };
  return { ...doc, panels: { [field]: { text: attack } } };
}

test('attack strings in the title, the note and every panel of every style and theme are escaped', () => {
  for (const attack of ATTACKS) {
    for (const style of STYLE_IDS) {
      for (const field of ['title', 'note', ...STYLES[style].panels]) {
        const doc = withAttack(style, field, attack);
        for (const theme of THEME_IDS) assertSafe(renderDieline(doc, { theme }), `${style}/${field}/${theme}: ${attack}`);
        const svg = renderCuttingSvg(doc);
        assertSafe(svg, `${style}/${field}/svg`);
        assert.equal((svg.match(/<svg\b/g) || []).length, 1, 'one svg root in the cutting file');
      }
    }
  }
});

test('a hostile colour never reaches the page', () => {
  const colour = 'red" onload="alert(1)';
  const doc = { ...base, panels: { front: { text: 'x', color: colour }, lid: { color: 'url(javascript:alert(1))' } } };
  assert.equal(validate(doc).errors.length, 2);
  const html = renderDieline(doc);
  assertSafe(html, 'colour');
  assert.doesNotMatch(html, /onload|javascript/);
});

test('the lang attribute cannot break out of its quotes', () => {
  const html = renderDieline({ ...base, lang: 'en" onload="alert(1)' });
  assert.match(html, /lang="en&quot; onload=&quot;alert\(1\)"/);
  assertSafe(html, 'lang');
});

test('tiled sheets and the preview escape too', () => {
  const big = { ...base, style: 'mailer', length: 220, width: 160, title: ATTACKS[0], note: ATTACKS[1], panels: { lid: { text: ATTACKS[2] } } };
  const html = renderDieline(big);
  assert.ok((html.match(/data-kind="tile"/g) || []).length > 1);
  assertSafe(html, 'tiles');
  assertSafe(renderPreview({ ...base, title: ATTACKS[0], note: ATTACKS[1], panels: { front: { text: ATTACKS[2] }, lid: { text: ATTACKS[3] } } }), 'preview');
});

// mulberry32: small, fast, deterministic.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECES = ['<', '>', '"', "'", '&', '/', '=', 'script', 'onerror', ' ', '\n', '#', ';', 'مرحبا', 'שלום', '種', '🌱', 'é', 'x', String.fromCharCode(0x202e), String.fromCharCode(0)];

test('property: random hostile text never injects markup', () => {
  const SEED = 20261205;
  const CASES = 300;
  const r = rng(SEED);
  const text = (max) => Array.from({ length: 1 + Math.floor(r() * max) }, () => PIECES[Math.floor(r() * PIECES.length)]).join('');
  for (let i = 0; i < CASES; i++) {
    const style = STYLE_IDS[i % STYLE_IDS.length];
    const panels = Object.fromEntries(STYLES[style].panels.map((id) => [id, { text: text(10), color: text(4) }]));
    const doc = { ...base, style, ...sizeFor(style), title: text(12), note: text(20), panels };
    const theme = THEME_IDS[i % THEME_IDS.length];
    try {
      assertSafe(renderDieline(doc, { theme }), `case ${i}`);
      assertSafe(renderCuttingSvg(doc), `case ${i} svg`);
    } catch (e) {
      e.message += `\n(seed ${SEED}, case ${i}, doc ${JSON.stringify(doc)})`;
      throw e;
    }
  }
});
