// Builds dist/, the folder consumers load from a CDN pinned to a git tag (jsDelivr serving this GitHub repo).
//
// Run: npm run dist:build                 (writes dist/)
//      node scripts/build-dist.mjs --check   (exit 1 when dist/ is out of sync with the sources; npm run dist:check)
//
// dist/ holds Hope only: tokens, reset and Core components. The consumer's own layer (the portfolio's css/site/*) is not here.
//   dist/hope.css, dist/hope.min.css   the css/hope.css build (css/tokens.css, css/reset.css, css/components/*.css)
//   dist/hope.js, dist/hope.min.js     the behaviour scripts in one file, in dependency order (all but Lightbox, see BUNDLE_SKIP)
//   dist/js/<name>.js, <name>.min.js   the same scripts one by one, for a page that needs a single component
//   dist/logos/*.svg                   the images the Logo component markup points to (the CSS does not reference them)
//   dist/manifest.json                 name, version and, for every file, its size, SHA-256 (hex) and integrity (sha384, base64, ready for SRI)
// The CSS has no relative url(): its only url() values are two data: URIs (the Checkbox mark), so the stylesheet works from any
// address. The build fails if a relative url() ever appears. There is no @font-face: Plus Jakarta Sans is loaded by the consumer page
// (Google Fonts), see README.
//
// Output is deterministic (no dates), text files are written with LF and the check compares text with LF, so a Windows checkout with
// autocrlf does not trip it. .gitattributes marks dist/ as -text, so the bytes in the repository are the bytes the CDN serves.
// Minification is esbuild, pinned to an exact version in package.json: another esbuild version can change dist/*.min.* and fails the check.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { buildCss } from './build-css.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

// Dependency order of the bundle: position.js and overlay.js are used by others (popover, menu, tooltip need position; modal,
// bottom-sheet and lightbox need overlay; multiselect needs popover), then the rest alphabetically.
// Lightbox is not in the bundle: it builds and appends its own dialog to <body> as soon as it loads, on every page, and it targets
// every <img> inside .case-section (a portfolio hook). A page that wants it loads dist/js/lightbox.min.js after hope.min.js.
const BUNDLE_SKIP = ['lightbox'];
const JS_ORDER = ['position', 'overlay', 'accordion', 'bottom-sheet', 'lightbox', 'menu', 'modal', 'popover', 'multiselect', 'sidebar', 'tabs', 'tag', 'tooltip', 'action-bar', 'line-chart'];

const lf = (text) => text.replace(/\r\n/g, '\n');
const banner = (name) => `/*! Hope Design System v${PKG.version} (${PKG.name}) · ${name} */\n`;
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
// SRI value, the one a page writes in integrity="...": sha384, base64, with the algorithm prefix
const sri384 = (data) => 'sha384-' + crypto.createHash('sha384').update(data).digest('base64');

function minify(code, loader) {
  // legalComments none: the banner is added by hand, so it is the same in every file
  return transformSync(code, { loader, minify: true, legalComments: 'none' }).code;
}

// Every url() in the CSS must be a data: URI or an absolute address: a relative one would break when the file is served from a CDN.
export function relativeUrls(css) {
  const found = [];
  for (const m of css.matchAll(/url\(\s*(["']?)([^)"']+)\1\s*\)/g)) {
    const target = m[2].trim();
    if (!/^(data:|https?:\/\/|#)/i.test(target)) found.push(target);
  }
  return found;
}

export function buildDist() {
  const files = new Map(); // relative path inside dist/ -> string (text files)

  const css = buildCss();
  const bad = relativeUrls(css);
  if (bad.length) throw new Error(`css/hope.css has relative url() values, which break from a CDN: ${bad.join(', ')}`);
  // the build marks each source with "/* ===== path ===== */": only tokens, reset and components may be there (a comment that mentions
  // css/site/ is only a comment, so it is not what is checked)
  const foreign = [...css.matchAll(/^\/\* ===== (\S+) ===== \*\/$/gm)].map((m) => m[1]).filter((p) => !/^css\/(tokens\.css|reset\.css|components\/[^/]+\.css)$/.test(p));
  if (foreign.length) throw new Error(`css/hope.css contains sources outside tokens, reset and components (the site layer belongs to the consumers): ${foreign.join(', ')}`);
  files.set('hope.css', banner('hope.css') + css);
  files.set('hope.min.css', banner('hope.min.css') + minify(css, 'css'));

  const jsDir = path.join(ROOT, 'js');
  const onDisk = fs.readdirSync(jsDir).filter((n) => n.endsWith('.js')).map((n) => n.replace(/\.js$/, '')).sort();
  const missing = onDisk.filter((n) => !JS_ORDER.includes(n));
  const gone = JS_ORDER.filter((n) => !onDisk.includes(n));
  if (missing.length || gone.length) {
    throw new Error(`scripts/build-dist.mjs JS_ORDER is out of date. In js/ but not listed: ${missing.join(', ') || 'none'}. Listed but missing: ${gone.join(', ') || 'none'}.`);
  }
  const parts = [];
  for (const name of JS_ORDER) {
    const code = lf(fs.readFileSync(path.join(jsDir, `${name}.js`), 'utf8')).replace(/\s+$/, '\n');
    if (!BUNDLE_SKIP.includes(name)) parts.push(`/* ===== js/${name}.js ===== */\n${code}`);
    files.set(`js/${name}.js`, banner(`js/${name}.js`) + code);
    files.set(`js/${name}.min.js`, banner(`js/${name}.min.js`) + minify(code, 'js'));
  }
  const bundle = parts.join('\n');
  files.set('hope.js', banner('hope.js') + bundle);
  files.set('hope.min.js', banner('hope.min.js') + minify(bundle, 'js'));

  const logosDir = path.join(ROOT, 'logos');
  for (const n of fs.readdirSync(logosDir).filter((x) => x.endsWith('.svg')).sort()) {
    files.set(`logos/${n}`, lf(fs.readFileSync(path.join(logosDir, n), 'utf8')));
  }

  const list = [...files.keys()].sort().map((p) => {
    const buf = Buffer.from(files.get(p), 'utf8');
    return { path: p, bytes: buf.length, sha256: sha256(buf), integrity: sri384(buf) };
  });
  const manifest = { name: PKG.name, version: PKG.version, files: list };
  files.set('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
  return files;
}

function listDist(dir = DIST, base = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listDist(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = buildDist();
  if (process.argv.includes('--check')) {
    const problems = [];
    const present = new Set(listDist());
    for (const [p, text] of built) {
      const file = path.join(DIST, p);
      if (!present.has(p)) { problems.push(`missing: dist/${p}`); continue; }
      if (lf(fs.readFileSync(file, 'utf8')) !== text) problems.push(`out of date: dist/${p}`);
    }
    for (const p of present) if (!built.has(p)) problems.push(`not produced by the build (stale or hand-added): dist/${p}`);
    const man = fs.existsSync(path.join(DIST, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf8')) : null;
    if (man && man.version !== PKG.version) problems.push(`dist/manifest.json is version ${man.version}, package.json is ${PKG.version}`);
    // the integrity of every entry must be there and must be the sha384 of the file on disk (the bytes the CDN serves)
    if (man) {
      for (const f of man.files || []) {
        if (!f.integrity) { problems.push(`dist/manifest.json: ${f.path} has no integrity (sha384) value`); continue; }
        const file = path.join(DIST, f.path);
        if (fs.existsSync(file) && f.integrity !== sri384(fs.readFileSync(file))) problems.push(`dist/manifest.json: integrity of ${f.path} is stale, it is not the sha384 of dist/${f.path}`);
      }
    }
    if (problems.length) {
      console.error(problems.join('\n'));
      console.error('dist/ is out of sync with the sources. Run: npm run dist:build');
      process.exit(1);
    }
    console.log(`dist/ is up to date (v${PKG.version}, ${built.size} files)`);
  } else {
    fs.rmSync(DIST, { recursive: true, force: true });
    for (const [p, text] of built) {
      const file = path.join(DIST, p);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    }
    const sizes = ['hope.css', 'hope.min.css', 'hope.js', 'hope.min.js'].map((n) => `${n} ${Buffer.byteLength(built.get(n))}`).join(', ');
    console.log(`dist/: ${built.size} files, v${PKG.version} (${sizes})`);
  }
}
