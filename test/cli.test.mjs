// CLI tests: run the real entry point as a user would and check exit codes and files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../skills/papercraft-md/scripts/papercraft-md.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(root, 'cli', 'papercraft-md.mjs');
const ENGINE = path.join(root, 'skills', 'papercraft-md', 'scripts', 'papercraft-md.mjs');
const example = path.join(root, 'examples', 'tea-tuck-box.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'papercraft-md-cli-'));
const run = (args, bin = CLI) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: tmp });
const write = (name, value) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value));
  return p;
};
const box = { title: 'T', style: 'tuck-end', length: 70, width: 25, depth: 60 };

test('help and version', () => {
  const r = run(['help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
  assert.match(r.stdout, /Styles: tuck-end, mailer, pillow, sleeve-tray, gift-box, pyramid/);
  assert.equal(run([]).status, 0);
  assert.equal(run(['--version']).stdout.trim(), VERSION);
});

test('the wrapper and the engine inside the skill give the same result', () => {
  assert.equal(run(['themes'], ENGINE).stdout, run(['themes']).stdout);
  const list = JSON.parse(run(['themes', '--json']).stdout);
  assert.equal(list.length, 5);
  assert.ok(list.every((t) => t.id && t.label && t.mood));
  const styles = JSON.parse(run(['styles', '--json']).stdout);
  assert.equal(styles.length, 6);
  assert.ok(styles.every((s) => s.id && s.label && s.panels.length));
  assert.match(run(['styles']).stdout, /tuck-end\s+Tuck-end box/);
});

test('validate: ok exits 0; a bad file exits 1 and lists every problem', () => {
  const ok = run(['validate', example]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /is valid/);
  const bad = run(['validate', write('bad.json', { title: '', style: 'tuck-end', length: 70, width: 25, depth: 60, theme: 'neon', extra: 1 })]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /3 problems/);
  const broken = run(['validate', write('broken.json', '{ "title": ')]);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /not valid JSON/);
  assert.match(run(['validate', 'missing.json']).stderr, /no such file/);
  const bom = run(['validate', write('bom.json', String.fromCharCode(0xfeff) + JSON.stringify(box))]);
  assert.equal(bom.status, 0, bom.stderr);
  const big = run(['validate', write('big.json', { ...box, style: 'mailer', length: 220, width: 160 })]);
  assert.equal(big.status, 0);
  assert.match(big.stderr, /warning: the net is larger than one A4 sheet/);
});

test('render writes the HTML file; theme and paper flags apply', () => {
  const out = path.join(tmp, 'out', 'box.html');
  const r = run(['render', example, '--theme', 'blueprint', '--paper', 'letter', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /theme blueprint, paper US Letter landscape, 1 sheet/);
  const html = fs.readFileSync(out, 'utf8');
  assert.match(html, /class="sheet theme-blueprint"/);
  assert.match(html, /@page\{size:279.4mm 215.9mm/);
});

test('render defaults the output next to the input file, and reports tiles', () => {
  const input = write('note.json', box);
  assert.equal(run(['render', input]).status, 0);
  assert.ok(fs.existsSync(path.join(tmp, 'note.html')));
  assert.ok(fs.existsSync(input), 'keeps the input');
  const big = run(['render', write('big2.json', { ...box, style: 'mailer', length: 220, width: 160 })]);
  assert.match(big.stdout, /\d+ sheets \(overview plus tiles\)/);
});

test('preview renders three themes by default, or the chosen ones', () => {
  const out = path.join(tmp, 'prev.html');
  const r = run(['preview', example, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /3 theme previews \(kraft, blueprint, studio\)/);
  assert.equal((fs.readFileSync(out, 'utf8').match(/<figure/g) || []).length, 3);
  assert.equal(run(['preview', example, '--themes', 'sketch,atelier', '--out', out]).status, 0);
  assert.equal((fs.readFileSync(out, 'utf8').match(/<figure/g) || []).length, 2);
});

test('svg writes the cutting file', () => {
  const out = path.join(tmp, 'box.svg');
  const r = run(['svg', example, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /1 net at true size \(box 201.8 x 130.4 mm\)/);
  const svg = fs.readFileSync(out, 'utf8');
  assert.match(svg, /^<\?xml version="1.0"/);
  assert.match(svg, /width="221.76mm" height="150.4mm" viewBox="0 0 221.76 150.4"/);
});

test('usage errors exit 2', () => {
  assert.equal(run(['bogus']).status, 2);
  assert.equal(run(['render']).status, 2);
  assert.equal(run(['svg']).status, 2);
  assert.equal(run(['render', example, '--theme', 'neon']).status, 2);
  assert.equal(run(['render', example, '--paper']).status, 2);
  assert.equal(run(['preview', example, '--themes', 'kraft,neon']).status, 2);
  assert.equal(run(['pdf']).status, 2);
  assert.match(run(['render']).stderr, /Missing the box JSON file/);
});

test('pdf of a missing file exits 1 with a clear message', () => {
  const r = run(['pdf', 'nope.html']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no such file/);
});
