// Prints to stdout the HTML a new project pastes to load Hope from the CDN, pinned to this repository's version, with SRI.
//
//   npm run snippet            prints the snippet (no network). The tag is v<package.json version>; the integrity values are the
//                              sha384 of the local dist/ files, so run it from a checkout of a released tag (dist/ is that tag's build).
//
// First-time adoption only. A project that already loads Hope is updated with: npm run pin -- vX.Y.Z --project <path>
// The tags it prints match the pattern pin-hope.mjs looks for, so pin keeps them in sync later (including the commented Lightbox).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, PKG, fail, run, repoInfo, cdnUrl, sriOf, parseArgs } from './cdn-lib.mjs';

// The Google Fonts links the docs pages use (Plus Jakarta Sans 400 to 700). Hope ships no @font-face: the project loads the font.
const FONTS = [
  '<link rel="preconnect" href="https://fonts.googleapis.com" />',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
  '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />',
];

export function buildSnippet() {
  const tag = `v${PKG.version}`;
  const { owner, repo } = repoInfo();
  const entry = (f) => {
    const file = path.join(ROOT, 'dist', f);
    if (!fs.existsSync(file)) fail(`dist/${f} does not exist. Run: npm run dist:build`);
    return { url: cdnUrl(owner, repo, tag, f), integrity: sriOf(fs.readFileSync(file)) };
  };
  const css = entry('hope.min.css');
  const js = entry('hope.min.js');
  const lb = entry('js/lightbox.min.js');
  const attrs = (x) => `src="${x.url}" integrity="${x.integrity}" crossorigin="anonymous"`;
  return `<!-- Hope Design System ${tag}: pinned to this tag, with SRI. To move to another tag use: npm run pin -- vX.Y.Z --project <path> (in the hope-ds repository). -->

<!-- ===== In <head>, in this order ===== -->
${FONTS.join('\n')}
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="stylesheet" href="${css.url}" integrity="${css.integrity}" crossorigin="anonymous" />
<!-- The project's own CSS goes AFTER Hope's, so it can override it. Tailwind or any reset of the project goes BEFORE Hope's. -->
<!-- <link rel="stylesheet" href="css/site.css" /> -->

<!-- ===== Before </body> ===== -->
<!-- Only if the page uses an interactive component (Accordion, Bottom Sheet, Menu, Modal, Multiselect, Popover, Tabs, Tag, Tooltip). -->
<script ${attrs(js)}></script>
<!-- Optional, only if the page wants the Lightbox. It is not part of hope.min.js, so it loads AFTER it. It targets every <img> inside .case-section and img[data-lightbox]. -->
<!-- <script ${attrs(lb)}></script> -->
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run('snippet', async () => {
    const { positional } = parseArgs(process.argv.slice(2), []);
    if (positional.length) fail(`unexpected argument ${positional[0]}`);
    process.stdout.write(buildSnippet());
  });
}
