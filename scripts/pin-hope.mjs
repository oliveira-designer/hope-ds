// Pins the Hope release a consumer project loads from jsDelivr, and checks the pin. Run it from this repository against a project:
//
//   npm run pin -- vX.Y.Z --project <path>    rewrites the tag and the integrity (SRI) attribute in every page of the project
//   npm run pin:check -- --project <path>     writes nothing; fails when a page disagrees with the files the CDN serves
//
// Owner and repo come from this repository's package.json "repository". The pages to edit are found by pattern, not from a list: any
// .html file under --project with a <link> or <script> whose URL matches
//   https://cdn.jsdelivr.net/gh/<owner>/<repo>@vX.Y.Z/dist/{hope.min.css | hope.min.js | js/lightbox.min.js}
// A folder named docs/ inside the project is never read or written. A page that does not load Hope yet is never edited: first-time
// adoption uses the snippet (npm run snippet). Only Node built-ins: fetch and crypto. SRI is sha384 in base64 of the bytes the CDN serves.
// A published tag is never moved (GOVERNANCE 11.1), so a pin that passes pin:check keeps passing.

import fs from 'node:fs';
import path from 'node:path';
import {
  PIN_FILES, fail, run, repoInfo, cdnUrl, sriOf, isTag, escapeRe, parseArgs, projectRoot, walk, fetchBuffer,
} from './cdn-lib.mjs';

const INTEGRITY_RE = /(\bintegrity=")(sha384-[A-Za-z0-9+/=]+)(")/;

function patterns({ owner, repo }) {
  const url = new RegExp(`https://cdn\\.jsdelivr\\.net/gh/${escapeRe(owner)}/${escapeRe(repo)}@(v\\d+\\.\\d+\\.\\d+)/dist/(hope\\.min\\.css|hope\\.min\\.js|js/lightbox\\.min\\.js)`);
  return { url, tags: /<(?:link|script)\b[^>]*>/g };
}

function load(root, info) {
  const { url, tags } = patterns(info);
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  const pages = [];
  for (const file of walk(root, ['.html'])) {
    const text = fs.readFileSync(file, 'utf8');
    const found = [];
    for (const m of text.matchAll(tags)) {
      const u = m[0].match(url);
      if (!u) continue;
      const i = m[0].match(INTEGRITY_RE);
      found.push({ index: m.index, text: m[0], tag: u[1], file: u[2], integrity: i ? i[2] : null });
    }
    if (found.length) pages.push({ file, text, tags: found });
  }
  if (!pages.length) {
    fail(`no page under ${root} loads Hope from https://cdn.jsdelivr.net/gh/${info.owner}/${info.repo}@vX.Y.Z/dist/ (docs/ is skipped). `
      + 'A page that does not load Hope yet is not edited by this tool: paste the output of "npm run snippet" into it first.');
  }
  return { pages, rel, url };
}

// The three served files, hashed. Fails here, before anything is written, if one is not HTTP 200.
async function served(info, tag) {
  const sri = {};
  for (const f of PIN_FILES) {
    const u = cdnUrl(info.owner, info.repo, tag, f);
    const { status, body } = await fetchBuffer(u);
    if (status !== 200) fail(`${u} answered HTTP ${status}, expected 200. Is ${tag} a published tag of ${info.owner}/${info.repo}? Nothing was written.`);
    if (!body.length) fail(`${u} is empty. Nothing was written.`);
    sri[f] = sriOf(body);
  }
  return sri;
}

async function pin(root, tag) {
  if (!isTag(tag)) fail('usage: npm run pin -- vX.Y.Z --project <path> (an exact release tag, for example v2.27.0)');
  const info = repoInfo();
  const { pages, rel, url } = load(root, info);
  const sri = await served(info, tag);
  const changes = [];
  for (const p of pages) {
    let next = p.text;
    // from the end, so the indexes of the earlier tags stay valid
    for (const t of [...p.tags].reverse()) {
      if (!t.integrity) fail(`${rel(p.file)}: a ${t.file} tag has no integrity attribute: ${t.text.slice(0, 100)}`);
      const fixed = t.text.replace(url, (_, _t, f) => `https://cdn.jsdelivr.net/gh/${info.owner}/${info.repo}@${tag}/dist/${f}`).replace(INTEGRITY_RE, `$1${sri[t.file]}$3`);
      next = next.slice(0, t.index) + fixed + next.slice(t.index + t.text.length);
    }
    if (next !== p.text) changes.push({ file: p.file, next });
  }
  for (const c of changes) fs.writeFileSync(c.file, c.next);
  if (changes.length) { console.log(`pinned ${info.owner}/${info.repo}@${tag}; changed ${changes.length} file(s) under ${root}:`); changes.forEach((c) => console.log(`  ${rel(c.file)}`)); }
  else console.log(`already pinned to ${info.owner}/${info.repo}@${tag}; nothing changed (${pages.length} page(s) checked)`);
}

async function check(root) {
  const info = repoInfo();
  const { pages, rel } = load(root, info);
  const problems = [];
  const tags = new Set(pages.flatMap((p) => p.tags.map((t) => t.tag)));
  if (tags.size > 1) problems.push(`the pages use more than one tag: ${[...tags].join(', ')}`);
  const tag = [...tags].sort().pop();
  const sri = await served(info, tag);
  let n = 0;
  for (const p of pages) for (const t of p.tags) {
    n += 1;
    if (!t.integrity) problems.push(`${rel(p.file)}: ${t.file} has no integrity attribute`);
    else if (t.integrity !== sri[t.file]) problems.push(`${rel(p.file)}: ${t.file} integrity ${t.integrity} is not the hash the CDN serves for ${tag} (${sri[t.file]})`);
    if (!/\bcrossorigin="anonymous"/.test(t.text)) problems.push(`${rel(p.file)}: ${t.file} has no crossorigin="anonymous" (SRI needs it)`);
  }
  if (problems.length) fail(`mismatch:\n  ${problems.join('\n  ')}\nRun: npm run pin -- <tag> --project <path>`);
  console.log(`pin:check ok: ${pages.length} page(s), ${n} tag(s), all on ${info.owner}/${info.repo}@${tag}, integrity matches the served files`);
}

await run('pin-hope', async () => {
  const [cmd, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest, ['project']);
  if (cmd === 'pin') {
    if (positional.length > 1) fail(`unexpected argument ${positional[1]}`);
    if (!isTag(positional[0])) fail('usage: npm run pin -- vX.Y.Z --project <path> (an exact release tag, for example v2.27.0)');
    await pin(projectRoot(flags), positional[0]);
  } else if (cmd === 'check') {
    if (positional.length) fail(`unexpected argument ${positional[0]}`);
    await check(projectRoot(flags));
  } else fail('usage: node scripts/pin-hope.mjs pin <vX.Y.Z> --project <path> | check --project <path>');
});
