// Theme registry. To add a theme: copy a theme file, give it a new id,
// import it here, and add the id to the "theme" enum in both schema files.

import kraft from './kraft.mjs';
import blueprint from './blueprint.mjs';
import studio from './studio.mjs';
import atelier from './atelier.mjs';
import sketch from './sketch.mjs';

export const THEMES = Object.fromEntries([kraft, blueprint, studio, atelier, sketch].map((t) => [t.id, t]));
export const THEME_IDS = Object.keys(THEMES);
export const DEFAULT_THEME = 'kraft';
