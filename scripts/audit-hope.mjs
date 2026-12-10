// Audits a jump between two Hope releases against the classes a consumer project actually uses.
//
//   npm run audit -- --from vA.B.C --to vX.Y.Z --project <path> [--exclude dir,dir]
//
// 1. Fetches the Hope stylesheet of both tags from jsDelivr (dist/hope.css; for a tag that predates dist/, css/hope.css, the same
//    aggregate, and it says so). If either cannot be fetched it prints nothing but the error.
// 2. Parses both: for every class, the rules whose selector uses it (selector by selector, with the @media and @supports context),
//    with the declarations normalized (whitespace collapsed, sorted). States and modifiers (:hover, [aria-busy], --secondary) are
//    their own selectors, so they are compared too.
// 3. Collects the classes the project uses: HTML class attributes; in JS (and in inline <script>) classList and className, class="..."
//    inside strings, selectors in querySelector, closest and matches, and BEM-like string literals. docs/ is skipped, so are
//    node_modules and .git; --exclude adds folder names. Markup inside HTML comments is ignored.
// 4. Reports, for the classes the project uses:
//      (a) removed or renamed in --to          (the exit code is 1 when there is any)
//      (b) in both, with changed rule content
//      (c) used by the project and only in --to (a new Hope class the project already uses: a possible clash)
//    and, in a separate short list, the new Hope classes the project does not use.
//
// What it checks: the presence of a class and the content of its rules. It does NOT check rendered appearance: a cascade or order
// change, a new rule that overrides the project's own CSS, a changed token value or a changed script are not seen. Preview the pages.
// A class name built at run time ("btn--" + kind) cannot be seen; neither can a class used only in the project's CSS selectors.
// Exit codes: 0 nothing removed; 1 something removed or renamed; 2 the audit could not run.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, run, repoInfo, isTag, parseArgs, projectRoot, walk, fetchBuffer, CDN_BASE } from './cdn-lib.mjs';

/* ---------------------------------------------------------------- CSS parsing */

const collapse = (s) => s.replace(/\s+/g, ' ').trim();

// [{ prelude, body | null }] at one nesting level. Quote, parenthesis and brace aware (data: URIs contain ; and quotes).
function blocks(css) {
  const out = [];
  let i = 0;
  let start = 0;
  let paren = 0;
  let quote = null;
  const n = css.length;
  while (i < n) {
    const ch = css[i];
    if (quote) { if (ch === '\\') i += 1; else if (ch === quote) quote = null; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') paren += 1;
    else if (ch === ')') paren -= 1;
    else if (paren === 0 && ch === '{') {
      let j = i + 1;
      let depth = 1;
      let q = null;
      let p = 0;
      while (j < n && depth > 0) {
        const c = css[j];
        if (q) { if (c === '\\') j += 1; else if (c === q) q = null; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '(') p += 1;
        else if (c === ')') p -= 1;
        else if (p === 0 && c === '{') depth += 1;
        else if (p === 0 && c === '}') depth -= 1;
        j += 1;
      }
      out.push({ prelude: css.slice(start, i).trim(), body: css.slice(i + 1, j - 1) });
      i = j - 1;
      start = j;
    } else if (paren === 0 && ch === ';') start = i + 1; // an at-rule statement (@import, @charset)
    i += 1;
  }
  return out;
}

// split at top-level separators (not inside quotes or parentheses)
function splitTop(text, sep) {
  const parts = [];
  let cur = '';
  let paren = 0;
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) { cur += ch; if (ch === '\\') { cur += text[i + 1] || ''; i += 1; } else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === '(') paren += 1;
    if (ch === ')') paren -= 1;
    if (ch === sep && paren === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function declarations(body) {
  return splitTop(body, ';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const at = d.indexOf(':');
    if (at < 0) return collapse(d);
    return `${d.slice(0, at).trim().toLowerCase()}: ${collapse(d.slice(at + 1)).replace(/\s*,\s*/g, ', ')}`;
  });
}

export function classesOf(selector) {
  const clean = selector.replace(/"[^"]*"|'[^']*'/g, '').replace(/\[[^\]]*\]/g, '');
  return [...clean.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
}

const CONDITIONAL = /^@(media|supports|layer|container|document)\b/i;

// Map class -> Map(rule key -> declarations string). A rule key is "<@media/@supports context> | <one selector>".
export function indexCss(css) {
  const rules = new Map(); // key -> declaration items (a selector that appears twice is merged)
  (function parse(text, ctx) {
    for (const { prelude, body } of blocks(text.replace(/\/\*[\s\S]*?\*\//g, ' '))) {
      if (prelude.startsWith('@')) { if (CONDITIONAL.test(prelude)) parse(body, [...ctx, collapse(prelude)]); continue; } // @keyframes, @font-face: no classes
      for (const sel of splitTop(prelude, ',')) {
        const key = `${ctx.join(' > ')} | ${collapse(sel)}`;
        rules.set(key, [...(rules.get(key) || []), ...declarations(body)]);
      }
    }
  }(css, []));
  const index = new Map();
  for (const [key, items] of rules) {
    const value = [...items].sort().join('; ');
    for (const c of new Set(classesOf(key.slice(key.indexOf(' | ') + 3)))) {
      if (!index.has(c)) index.set(c, new Map());
      index.get(c).set(key, value);
    }
  }
  return index;
}

const propsOf = (value) => new Map(value.split('; ').filter(Boolean).map((d) => { const at = d.indexOf(': '); return [d.slice(0, at), d.slice(at + 2)]; }));
const short = (s, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}...` : s);

// What changed in the rules of one class: [line, ...]
function describeChange(fromRules, toRules) {
  const lines = [];
  for (const key of new Set([...fromRules.keys(), ...toRules.keys()])) {
    const a = fromRules.get(key);
    const b = toRules.get(key);
    const where = key.replace(/^ \| /, '');
    if (a === b) continue;
    if (a === undefined) { lines.push(`rule added: ${where} { ${short(b)} }`); continue; }
    if (b === undefined) { lines.push(`rule removed: ${where} { ${short(a)} }`); continue; }
    const pa = propsOf(a);
    const pb = propsOf(b);
    for (const p of new Set([...pa.keys(), ...pb.keys()])) {
      if (pa.get(p) === pb.get(p)) continue;
      lines.push(`${where}: ${p}: ${pa.has(p) ? short(pa.get(p), 50) : '(none)'} -> ${pb.has(p) ? short(pb.get(p), 50) : '(none)'}`);
    }
  }
  return lines;
}

/* ------------------------------------------------------- classes the project uses */

const CLASS_TOKEN = /^-?[_a-zA-Z][\w-]*$/;

function jsClasses(text, into) {
  const add = (s) => { for (const t of s.split(/\s+/)) if (CLASS_TOKEN.test(t)) into.add(t); };
  const strings = (s) => { for (const m of s.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(m[2]); };
  for (const m of text.matchAll(/classList\s*\.\s*(?:add|remove|toggle|contains|replace)\s*\(([^)]*)\)/g)) strings(m[1]);
  for (const m of text.matchAll(/className\s*(?:\+|\|)?=\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(m[2]);
  for (const m of text.matchAll(/setAttribute\(\s*['"]class['"]\s*,\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(m[2]);
  for (const m of text.matchAll(/getElementsByClassName\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(m[2]);
  for (const m of text.matchAll(/\bclass\s*=\s*\\?(["'])([^"'\\]*)\\?\1/g)) add(m[2]); // HTML inside a string or a template
  for (const m of text.matchAll(/(?:querySelector(?:All)?|closest|matches)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    for (const c of m[2].matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) into.add(c[1]);
  }
  // any other string literal: only BEM-like names (btn--primary, card__title, is-open), a plain word would be too often just a word
  for (const m of text.matchAll(/(['"`])([^'"`\n]{1,120})\1/g)) {
    for (const t of m[2].split(/\s+/)) if (/^[a-z][a-z0-9]*(?:(?:__|--|-)[a-z0-9]+)+$/.test(t)) into.add(t);
  }
}

// Map class -> Set(relative file)
export function collectUsage(root, exclude = []) {
  const used = new Map();
  const note = (set, file) => { for (const c of set) { if (!used.has(c)) used.set(c, new Set()); used.get(c).add(file); } };
  for (const file of walk(root, ['.html', '.js', '.mjs', '.jsx', '.ts', '.tsx'], exclude)) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const text = fs.readFileSync(file, 'utf8');
    const found = new Set();
    if (file.endsWith('.html')) {
      const html = text.replace(/<!--[\s\S]*?-->/g, ' ');
      for (const m of html.matchAll(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) for (const t of (m[1] ?? m[2]).split(/\s+/)) if (CLASS_TOKEN.test(t)) found.add(t);
      for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) jsClasses(m[1], found);
    } else jsClasses(text, found);
    note(found, rel);
  }
  return used;
}

/* ---------------------------------------------------------------- the comparison */

export function compare(fromIdx, toIdx, used) {
  const removed = [];
  const changed = [];
  const onlyTo = [];
  for (const [c, files] of [...used].sort((x, y) => x[0].localeCompare(y[0]))) {
    const a = fromIdx.get(c);
    const b = toIdx.get(c);
    if (a && !b) removed.push({ c, files: [...files] });
    else if (a && b) { const lines = describeChange(a, b); if (lines.length) changed.push({ c, files: [...files], lines }); }
    else if (!a && b) onlyTo.push({ c, files: [...files] });
  }
  const newUnused = [...toIdx.keys()].filter((c) => !fromIdx.has(c) && !used.has(c)).sort();
  // a removed class may have been renamed: new classes of the same block are the candidates
  const block = (c) => c.split(/__|--/)[0];
  for (const r of removed) r.candidates = [...toIdx.keys()].filter((c) => !fromIdx.has(c) && block(c) === block(r.c)).slice(0, 3);
  return { removed, changed, onlyTo, newUnused };
}

async function loadHope(info, tag, base) {
  const get = async (file) => fetchBuffer(`${base}/${info.owner}/${info.repo}@${tag}/${file}`);
  let r = await get('dist/hope.css');
  if (r.status === 200) return { css: r.body.toString('utf8'), source: 'dist/hope.css' };
  const first = r.status;
  if (first === 404) {
    r = await get('css/hope.css');
    if (r.status === 200) return { css: r.body.toString('utf8'), source: 'css/hope.css', note: `${tag} has no dist/hope.css (dist/ starts at v2.27.0); css/hope.css, the same aggregate, was used` };
  }
  return fail(`${base}/${info.owner}/${info.repo}@${tag}/dist/hope.css answered HTTP ${first}${first === 404 ? ` and css/hope.css HTTP ${r.status}` : ''}. Is ${tag} a published tag of ${info.owner}/${info.repo}? Nothing was audited.`, 2);
}

function groupByBlock(classes) {
  const groups = new Map();
  for (const c of classes) { const b = c.split(/__|--/)[0]; groups.set(b, (groups.get(b) || 0) + 1); }
  return [...groups].map(([b, n]) => `${b} (${n})`).join(', ');
}

const filesOf = (files) => `${files.slice(0, 3).join(', ')}${files.length > 3 ? `, +${files.length - 3} more` : ''}`;

export function formatReport(ctx, r) {
  const L = [];
  L.push(`Hope audit: ${ctx.from} -> ${ctx.to}, project ${ctx.project}`);
  for (const n of ctx.notes) L.push(`note: ${n}`);
  L.push(`Hope classes: ${ctx.fromCount} in ${ctx.from}, ${ctx.toCount} in ${ctx.to}. Classes the project uses that Hope defines in either: ${ctx.usedKnown}.`);
  L.push('');
  L.push(`(a) removed or renamed in ${ctx.to}: ${r.removed.length}`);
  for (const x of r.removed) {
    L.push(`  - .${x.c}  (used in ${filesOf(x.files)})`);
    if (x.candidates.length) L.push(`      possible rename, new in ${ctx.to}: ${x.candidates.map((c) => `.${c}`).join(', ')}`);
  }
  L.push(`(b) in both, rule content changed: ${r.changed.length}`);
  for (const x of r.changed) {
    L.push(`  - .${x.c}  (used in ${filesOf(x.files)})`);
    for (const line of x.lines.slice(0, 8)) L.push(`      ${line}`);
    if (x.lines.length > 8) L.push(`      ... ${x.lines.length - 8} more`);
  }
  L.push(`(c) used by the project and only in ${ctx.to}: ${r.onlyTo.length}${r.onlyTo.length ? ' (the project may already have its own class of this name: check for a clash)' : ''}`);
  for (const x of r.onlyTo) L.push(`  - .${x.c}  (used in ${filesOf(x.files)})`);
  L.push(`New in ${ctx.to}, not used by the project: ${r.newUnused.length}${r.newUnused.length ? ` classes. By block: ${groupByBlock(r.newUnused)}` : ''}`);
  L.push('');
  L.push('Limits: this compares which classes exist and what their rules contain. It does not check rendered appearance (cascade order, a new');
  L.push('rule overriding the project\'s CSS, a token value or a script change): preview the pages. A class name built at run time is not seen.');
  L.push(r.removed.length ? `Result: ${r.removed.length} used class(es) removed or renamed. Exit code 1.` : 'Result: no used class was removed or renamed.');
  return L.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run('audit', async () => {
    const { positional, flags } = parseArgs(process.argv.slice(2), ['from', 'to', 'project', 'exclude', 'cdn-base']);
    if (positional.length) fail(`unexpected argument ${positional[0]}`, 2);
    if (!isTag(flags.from) || !isTag(flags.to)) fail('usage: npm run audit -- --from vA.B.C --to vX.Y.Z --project <path> [--exclude dir,dir]', 2);
    let root;
    try { root = projectRoot(flags); } catch (e) { e.code = 2; throw e; }
    const info = repoInfo();
    const base = (flags['cdn-base'] || CDN_BASE).replace(/\/$/, ''); // for mirrors and for tests against a local server
    const [A, B] = [await loadHope(info, flags.from, base), await loadHope(info, flags.to, base)]; // nothing is printed before both are in
    const fromIdx = indexCss(A.css);
    const toIdx = indexCss(B.css);
    const usedAll = collectUsage(root, flags.exclude ? flags.exclude.split(',').map((s) => s.trim()).filter(Boolean) : []);
    const used = new Map([...usedAll].filter(([c]) => fromIdx.has(c) || toIdx.has(c)));
    const report = compare(fromIdx, toIdx, used);
    console.log(formatReport({
      from: flags.from, to: flags.to, project: root, notes: [A.note, B.note].filter(Boolean),
      fromCount: fromIdx.size, toCount: toIdx.size, usedKnown: used.size,
    }, report));
    if (report.removed.length) process.exitCode = 1;
  });
}
