// Shared by scripts/pin-hope.mjs, scripts/snippet.mjs and scripts/audit-hope.mjs: where Hope is served from, how a file is hashed
// for SRI, how a consumer project is scanned. Node built-ins only.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

// The files a consumer page loads from dist/, and that pin-hope keeps in sync.
export const PIN_FILES = ['hope.min.css', 'hope.min.js', 'js/lightbox.min.js'];

// A folder the tools never read or write inside a consumer project. "docs" is a rule of the pin tool: a project's docs/ may load a
// frozen local copy of Hope and is a separate decision.
export const SKIP_DIRS = new Set(['node_modules', '.git', '.snapshots', '.vercel', 'docs']);

export class ToolError extends Error {
  constructor(message, code = 1) { super(message); this.code = code; }
}
export function fail(message, code = 1) {
  throw new ToolError(message, code);
}

// Runs a tool's main(): a ToolError prints its message and sets the exit code. No process.exit(): on Windows it can abort Node (a
// libuv assertion) while a fetch is still closing, which turns exit 1 into a crash code.
export async function run(name, main) {
  try {
    await main();
  } catch (e) {
    if (!(e instanceof ToolError)) throw e;
    console.error(`${name}: ${e.message}`);
    process.exitCode = e.code || 1;
  }
}

// owner and repo of this repository, from package.json "repository" (git+https://github.com/<owner>/<repo>.git)
export function repoInfo() {
  const url = typeof PKG.repository === 'string' ? PKG.repository : PKG.repository && PKG.repository.url;
  const m = (url || '').match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?$/);
  if (!m) fail('package.json "repository" does not name a GitHub repository (expected https://github.com/<owner>/<repo>)');
  return { owner: m[1], repo: m[2] };
}

export const CDN_BASE = 'https://cdn.jsdelivr.net/gh';
export const cdnUrl = (owner, repo, tag, file, base = CDN_BASE) => `${base}/${owner}/${repo}@${tag}/dist/${file}`;
export const sriOf = (buf) => 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
export const isTag = (s) => /^v\d+\.\d+\.\d+$/.test(s || '');
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "vX.Y.Z --project <path> --exclude a,b" -> { positional: [...], flags: { project, exclude } }
export function parseArgs(argv, valueFlags) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const name = a.slice(2);
      if (!valueFlags.includes(name)) fail(`unknown option --${name}`);
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) fail(`--${name} needs a value`);
      flags[name] = argv[i + 1];
      i += 1;
    } else positional.push(a);
  }
  return { positional, flags };
}

// --project: must be given and must be an existing folder
export function projectRoot(flags) {
  if (!flags.project) fail('--project <path> is required: the folder of the consumer project (for example --project ../portfolio)');
  const root = path.resolve(flags.project);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) fail(`--project ${flags.project} does not exist or is not a folder`);
  if (SKIP_DIRS.has(path.basename(root))) fail(`--project ${flags.project} is a folder named ${path.basename(root)}, which the tools never read or write. Point --project at the project root.`);
  return root;
}

// Every file with one of the extensions under root, skipping SKIP_DIRS (at any depth) and the extra folder names in `exclude`.
export function walk(root, exts, exclude = []) {
  const skip = new Set([...SKIP_DIRS, ...exclude]);
  const out = [];
  (function go(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!skip.has(e.name)) go(path.join(dir, e.name)); continue; }
      if (exts.some((x) => e.name.endsWith(x))) out.push(path.join(dir, e.name));
    }
  })(root);
  return out.sort();
}

export async function fetchBuffer(url) {
  let res;
  try { res = await fetch(url, { signal: AbortSignal.timeout(30000) }); } catch (e) { fail(`could not fetch ${url}: ${e.message}`); }
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
