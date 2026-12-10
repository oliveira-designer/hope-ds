// The places where the current Hope version is written and must change on every release ("group (a)"), each with the exact pattern
// and the exact number of matches expected. Used by scripts/release.mjs (bump) and scripts/check-release.mjs (consistency).
//
// What is NOT here, on purpose:
//   - historical mentions, which never change: CHANGELOG entries, the GOVERNANCE history, decision records (docs/case/), and prose such
//     as "dist/ starts at v2.27.0" in scripts/README.md and scripts/audit-hope.mjs;
//   - the example tag in the usage messages of scripts/pin-hope.mjs ("for example v2.27.0"): any valid tag works there;
//   - generated files, rewritten by the build and not by a pattern: css/hope.css (header copied from css/tokens.css) and everything in
//     dist/ (banners and manifest.json, by npm run dist:build).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CHANGELOG = 'design-organization/CHANGELOG.md';
export const GENERATED = ['css/hope.css', 'dist']; // rewritten by css:build and dist:build

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// cur: the version now in the files ("2.27.0"). Each regex matches the whole fragment that contains the version exactly once.
export function places(cur) {
  const v = esc(cur);
  return [
    { file: 'package.json', what: '"version" field', re: new RegExp(`"version":\\s*"${v}"`, 'g'), expected: 1 },
    { file: 'package-lock.json', what: 'root and packages[""] version', re: new RegExp(`"name":\\s*"@renanmoura/hope-css",\\s*"version":\\s*"${v}"`, 'g'), expected: 2 },
    { file: 'css/tokens.css', what: 'header comment', re: new RegExp(`^\\s*v${v} · `, 'gm'), expected: 1 },
    { file: 'design-organization/DESIGN.md', what: 'front matter version', re: new RegExp(`^version: v${v}(?=\\s*$)`, 'gm'), expected: 1 },
    { file: 'design-organization/DESIGN.md', what: 'footer', re: new RegExp(`\\*Hope Design System · v${v} · `, 'g'), expected: 1 },
    { file: 'README.md', what: 'CDN URL examples (@vX.Y.Z/dist/)', re: new RegExp(`hope-ds@v${v}/dist/`, 'g'), expected: 2 },
    { file: 'README.md', what: 'pin rule example (`@vX.Y.Z`)', re: new RegExp(`\\(\`@v${v}\`\\)`, 'g'), expected: 1 },
  ];
}

export const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Count of matches of every place against the files as they are now: [{ place, found }]
export function count(cur) {
  return places(cur).map((p) => ({ place: p, found: (read(p.file).match(p.re) || []).length }));
}

export function changelogHasHeading(version) {
  return new RegExp(`^## v${esc(version)}\\b`, 'm').test(read(CHANGELOG));
}
