// Release consistency check. Writes nothing, runs no git command, publishes nothing.
//
//   npm run release:check -- [vX.Y.Z]     the tag name defaults to v + package.json version
//   npm run release:changelog             only the CHANGELOG heading check (part of npm run check)
//
// Fails (exit 1) unless:
//   1. the tag name equals v + package.json version;
//   2. dist/manifest.json has the same version;
//   3. dist:check passes (dist/ is the build of the sources, integrity values included);
//   4. CHANGELOG has a "## vX.Y.Z" entry for that version;
//   5. every place that carries the version (scripts/release-places.mjs) holds exactly that version, the expected number of times.
// It exists because a tag is permanent: a published tag is never moved, so a tag whose files say another version is a mistake that
// cannot be undone (v2.27.1 was tagged on files that still said 2.27.0). Run it on the commit BEFORE tagging, and CI runs it on the tag.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, CHANGELOG, count, changelogHasHeading } from './release-places.mjs';

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
const changelogOnly = args.includes('--changelog');
const tagArg = args.find((a) => !a.startsWith('--'));

const problems = [];
const ok = [];

if (!changelogHasHeading(pkg.version)) problems.push(`${CHANGELOG} has no "## v${pkg.version}" entry (package.json is ${pkg.version}). Write the entry before releasing.`);
else ok.push(`${CHANGELOG} has a "## v${pkg.version}" entry`);

if (!changelogOnly) {
  const tag = tagArg || `v${pkg.version}`;
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) problems.push(`tag name "${tag}" is not vX.Y.Z`);
  else if (tag !== `v${pkg.version}`) problems.push(`tag ${tag} does not match package.json version ${pkg.version} (the tag would be v${pkg.version}). A published tag is never moved: fix the files, not the tag.`);
  else ok.push(`tag ${tag} equals v + package.json version`);

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/manifest.json'), 'utf8'));
  if (manifest.version !== pkg.version) problems.push(`dist/manifest.json is version ${manifest.version}, package.json is ${pkg.version}. Run: npm run dist:build`);
  else ok.push(`dist/manifest.json is version ${manifest.version}`);

  const dist = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build-dist.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  if (dist.status !== 0) problems.push(`dist:check failed:\n${(dist.stderr || dist.stdout).trim().split('\n').map((l) => `    ${l}`).join('\n')}`);
  else ok.push('dist:check passes (files, integrity values and manifest version)');

  for (const { place, found } of count(pkg.version)) {
    if (found !== place.expected) problems.push(`${place.file} (${place.what}): ${found} match(es) for ${pkg.version}, expected ${place.expected}. The file carries another version.`);
  }
  if (!problems.some((p) => /match\(es\) for/.test(p))) ok.push('every version place (package, lock, tokens header, DESIGN.md, README examples) holds the version');
}

if (problems.length) {
  console.error(`release:check FAILED (${problems.length}):\n  - ${problems.join('\n  - ')}`);
  process.exitCode = 1;
} else {
  console.log(`release:check ok (${pkg.version}):\n  - ${ok.join('\n  - ')}`);
}
