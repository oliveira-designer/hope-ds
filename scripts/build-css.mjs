// Builds css/hope.css, the single stylesheet the pages load, from the CSS source files.
//
// Run: npm run css:build            (writes css/hope.css)
//      node scripts/build-css.mjs --check   (exit 1 when css/hope.css is out of date)
//
// Order (fixed, so the cascade is the one the site had before the split, D-18):
//   1. css/tokens.css                 token layer
//   2. css/reset.css                  base element rules
//   3. css/components/*.css           one file per component, alphabetical. Files do not
//                                     depend on each other, so the order only matters for
//                                     equal-specificity rules between different components;
//                                     the visual diff (0 differences) proved this order safe.
// The portfolio's site layer (css/site/*.css) and its portfolio components stay in the portfolio
// repository: hope-ds holds the Core components only.
// css/hope.css is generated: never edit it by hand.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = path.join(ROOT, 'css');
export const OUTPUT = path.join(CSS, 'hope.css');

export function sources() {
  const comps = fs.readdirSync(path.join(CSS, 'components')).filter((n) => n.endsWith('.css')).sort().map((n) => `css/components/${n}`);
  return ['css/tokens.css', 'css/reset.css', ...comps];
}

export function buildCss() {
  const list = sources();
  const parts = list.map((rel) => {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n').replace(/\s+$/, '\n');
    return `/* ===== ${rel} ===== */\n${text}`;
  });
  const header = `/* ============================================================
   HOPE DESIGN SYSTEM: hope.css
   GENERATED FILE. Do not edit by hand.
   Built by scripts/build-css.mjs (npm run css:build) from ${list.length} source files:
   tokens, reset, components/*. Edit the sources, then rebuild.
   ============================================================ */

`;
  return header + parts.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = buildCss();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n/g, '\n') : null;
    if (current !== built) {
      console.error('css/hope.css is out of date with its sources. Run: npm run css:build');
      process.exit(1);
    }
    console.log('css/hope.css is up to date');
  } else {
    fs.writeFileSync(OUTPUT, built);
    console.log(`css/hope.css: ${sources().length} sources, ${built.length} bytes`);
  }
}
