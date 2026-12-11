// What `npm run print-check` prints. The kit (skill-kit) does the rest:
// it opens each case in Chromium, prints it to PDF, and checks the page count.
// Every example x theme x paper prints on exactly the sheets the layout planner counted,
// and every true-size drawing prints at 1 mm = 1 mm.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDieline, describe } from '../skills/papercraft-md/scripts/lib/render.mjs';
import { validate } from '../skills/papercraft-md/scripts/lib/validate.mjs';
import { PAPER_IDS } from '../skills/papercraft-md/scripts/lib/papers.mjs';
import { THEME_IDS } from '../skills/papercraft-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function* cases() {
  const examples = readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json')).sort();
  for (const file of examples) {
    const doc = JSON.parse(readFileSync(path.join(root, 'examples', file), 'utf8'));
    const { errors } = validate(doc);
    if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
    for (const theme of THEME_IDS) {
      for (const paper of PAPER_IDS) {
        const { sheets } = describe(doc, { paper });
        yield { name: `${path.basename(file, '.json')}-${theme}-${paper}`, html: renderDieline(doc, { theme, paper }), pages: sheets };
      }
    }
  }
}

/** 100 mm on the net must print as 100 mm: every true-size drawing and scale bar. */
export async function measure(page) {
  const r = await page.evaluate(() => {
    const MM = 96 / 25.4;
    const bad = [];
    let n = 0;
    for (const svg of document.querySelectorAll('svg[data-true]')) {
      n++;
      const vb = svg.viewBox.baseVal;
      const w = svg.getBoundingClientRect().width / MM;
      if (Math.abs(w - vb.width) > 0.3) bad.push(`svg ${w.toFixed(2)} vs ${vb.width.toFixed(2)} mm`);
    }
    for (const bar of document.querySelectorAll('.pc-scalebar[data-mm]')) {
      n++;
      const w = bar.getBoundingClientRect().width / MM;
      if (Math.abs(w - Number(bar.dataset.mm)) > 0.3) bad.push(`bar ${w.toFixed(2)} vs ${bar.dataset.mm} mm`);
    }
    const out = [...document.querySelectorAll('.sheet')].filter((s) => s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1).length;
    return { bad, n, out };
  });
  return { ok: r.bad.length === 0 && r.out === 0 && r.n > 0, note: r.bad.length ? r.bad.slice(0, 2).join('; ') : r.out ? `${r.out} sheets overflow` : `${r.n} true-size items at 1 mm = 1 mm` };
}
