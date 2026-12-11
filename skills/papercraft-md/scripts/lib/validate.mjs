// Validate a dieline document. Zero dependencies: this mirrors schema/papercraft-md.schema.json,
// and test/engine.test.mjs keeps the two in step.

import { THEME_IDS } from '../themes/index.mjs';
import { PAPER_IDS, PAPERS, DEFAULT_PAPER } from './papers.mjs';
import { charCount } from './text.mjs';
import { STYLES, STYLE_IDS, UNIT_IDS, UNITS, HEX, buildParts } from './geometry.mjs';
import { plan } from './layout.mjs';
import { artSize } from './svg.mjs';

export const LIMITS = { title: 80, note: 140 };
export const PANEL_TEXT_LIMIT = 40;
export const REQUIRED = ['title', 'style', 'length', 'width', 'depth'];
/** Limits in millimetres. */
export const RANGE = { size: [10, 1500], thickness: [0.05, 3] };
const FIELDS = ['$schema', 'title', 'style', 'units', 'length', 'width', 'depth', 'thickness', 'lidDepth', 'panels', 'note', 'theme', 'paper', 'lang'];
const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/** Check a document. Returns { errors, warnings }; errors block rendering. */
export function validate(doc) {
  const errors = [];
  const warnings = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return { errors: ['the file must hold one JSON object'], warnings };
  }
  for (const key of Object.keys(doc)) {
    if (!FIELDS.includes(key)) errors.push(`unknown field "${key}" (allowed: ${FIELDS.slice(1).join(', ')})`);
  }
  if (typeof doc.title !== 'string' || doc.title.trim() === '') errors.push('"title" is required and must be non-empty text');
  for (const key of ['$schema', 'note', 'theme', 'paper', 'lang', 'units']) {
    if (doc[key] !== undefined && typeof doc[key] !== 'string') errors.push(`"${key}" must be text`);
  }
  for (const [key, max] of Object.entries(LIMITS)) {
    if (typeof doc[key] === 'string' && charCount(doc[key]) > max) errors.push(`"${key}" has ${charCount(doc[key])} characters; the limit is ${max}`);
  }
  if (typeof doc.style !== 'string' || !STYLE_IDS.includes(doc.style)) {
    errors.push(`"style" is ${doc.style === undefined ? 'missing' : `"${doc.style}"`}; use one of: ${STYLE_IDS.join(', ')}`);
  }
  if (typeof doc.units === 'string' && !UNIT_IDS.includes(doc.units)) errors.push(`"units" is "${doc.units}"; use "mm" or "in"`);
  if (typeof doc.theme === 'string' && !THEME_IDS.includes(doc.theme)) errors.push(`"theme" is "${doc.theme}"; use one of: ${THEME_IDS.join(', ')}`);
  if (typeof doc.paper === 'string' && !PAPER_IDS.includes(doc.paper)) errors.push(`"paper" is "${doc.paper}"; use one of: ${PAPER_IDS.join(', ')}`);
  if (typeof doc.lang === 'string' && !LANG.test(doc.lang)) errors.push(`"lang" is "${doc.lang}"; use a language tag such as "en", "pt-BR" or "ar"`);

  // Sizes, in the document's units; the limits are in millimetres.
  const unit = UNITS[doc.units] || UNITS.mm;
  const unitName = UNIT_IDS.includes(doc.units) ? doc.units : 'mm';
  const show = (mm) => `${Math.round((mm / unit.k) * 1000) / 1000} ${unitName}`;
  const number = (key, [lo, hi], required) => {
    const v = doc[key];
    if (v === undefined) {
      if (required) errors.push(`"${key}" is required: the inside ${key} of the box, as a number in ${unitName}`);
      return false;
    }
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      errors.push(`"${key}" must be a number in ${unitName}, without quotes`);
      return false;
    }
    if (v * unit.k < lo || v * unit.k > hi) {
      errors.push(`"${key}" is ${v} ${unitName}; use a value from ${show(lo)} to ${show(hi)}`);
      return false;
    }
    return true;
  };
  let sizesOk = true;
  for (const key of ['length', 'width', 'depth']) sizesOk = number(key, RANGE.size, true) && sizesOk;
  if (doc.thickness !== undefined) sizesOk = number('thickness', RANGE.thickness, false) && sizesOk;
  if (doc.lidDepth !== undefined) {
    if (doc.style !== 'gift-box') errors.push('"lidDepth" only applies to the style "gift-box"; remove it');
    else if (number('lidDepth', [5, RANGE.size[1]], false)) {
      if (typeof doc.depth === 'number' && doc.lidDepth > doc.depth) errors.push(`"lidDepth" is ${doc.lidDepth}; it cannot be more than "depth" (${doc.depth})`);
    } else sizesOk = false;
  }
  if (sizesOk && doc.style === 'pillow' && doc.depth > 0.6 * doc.width) {
    errors.push(`a pillow box needs "depth" at most 0.6 × "width": use a depth up to ${Math.floor(doc.width * 0.6 * 100) / 100} ${unitName}, or a wider box`);
  }

  // Artwork.
  const style = STYLES[doc.style];
  if (doc.panels !== undefined) {
    if (!doc.panels || typeof doc.panels !== 'object' || Array.isArray(doc.panels)) errors.push('"panels" must be an object such as { "front": { "text": "Tea" } }');
    else {
      for (const [id, art] of Object.entries(doc.panels)) {
        if (style && !style.panels.includes(id)) {
          errors.push(`"panels.${id}" is not a panel of the style "${doc.style}"; use one of: ${style.panels.join(', ')}`);
          continue;
        }
        if (!art || typeof art !== 'object' || Array.isArray(art)) {
          errors.push(`"panels.${id}" must be an object with "text", "color" or both`);
          continue;
        }
        for (const key of Object.keys(art)) if (key !== 'text' && key !== 'color') errors.push(`unknown field "panels.${id}.${key}" (allowed: text, color)`);
        if (art.text !== undefined && typeof art.text !== 'string') errors.push(`"panels.${id}.text" must be text`);
        else if (typeof art.text === 'string' && charCount(art.text) > PANEL_TEXT_LIMIT) errors.push(`"panels.${id}.text" has ${charCount(art.text)} characters; the limit is ${PANEL_TEXT_LIMIT}`);
        if (art.color !== undefined && (typeof art.color !== 'string' || !HEX.test(art.color))) errors.push(`"panels.${id}.color" must be a hex colour such as "#c8a06a"`);
      }
    }
  }

  if (!errors.length) {
    try {
      const parts = buildParts(doc);
      for (const part of parts) {
        if (!Number.isFinite(part.w) || !Number.isFinite(part.h)) throw new Error('the sizes do not make a box');
        for (const p of part.panels) {
          if (p.text && artSize(p, p.text) <= 2.2) warnings.push(`the text on "${p.id}" is long for that panel, so it prints very small; shorten it`);
        }
      }
      const paper = doc.paper || DEFAULT_PAPER;
      const layout = plan(parts, paper);
      if (layout.tiled) {
        warnings.push(`the net is larger than one ${PAPERS[paper].label} sheet: it prints as an overview plus ${layout.pages.length - 1} true-size sheets to join. A larger paper needs fewer.`);
      }
    } catch (e) {
      errors.push(e.message);
    }
  }
  return { errors, warnings };
}
