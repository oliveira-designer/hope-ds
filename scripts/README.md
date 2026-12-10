# scripts/

Build and check scripts of the Hope design system. Run them from the repository root with npm.

| Command | What it does |
|---|---|
| `npm run css:build` | Builds `css/hope.css` (generated, never edited by hand) from the CSS sources. |
| `npm run dist:build` | Builds `dist/` (the folder consumers load from a CDN pinned to a tag): `hope.css` and `hope.min.css`, `hope.js` and `hope.min.js`, one file per script, the logos and `manifest.json`. Uses esbuild (exact version in `package.json`) to minify. Fails if the CSS has a relative `url()` or a source outside tokens, reset and components. |
| `npm run dist:check` | Fails when `dist/` is missing, has a stale or extra file, or has a version different from `package.json`. |
| `npm run check` | `css/hope.css` check, `docs:check`, `dist:check`, the CHANGELOG heading check and `design:lint`, in this order. There is no CI in the repository yet; this is what to run before a release. |
| `npm run release -- X.Y.Z [--dry-run]` | Bumps the version everywhere it lives, rebuilds `css/hope.css` and `dist/`, runs `npm run check` and prints the git commands. Runs no git command (below). |
| `npm run release:check -- [vX.Y.Z]` | Release consistency: tag name, `package.json`, `dist/manifest.json`, `dist:check`, the CHANGELOG entry and every version place agree. Writes nothing. |
| `npm run release:changelog` | Only the CHANGELOG heading for the `package.json` version (part of `npm run check`). |
| `npm run pin -- vX.Y.Z --project <path>` | Pins the Hope tag and the SRI hash in the pages of a consumer project (below). |
| `npm run pin:check -- --project <path>` | Checks a consumer project's pin against the files the CDN serves. Writes nothing. |
| `npm run snippet` | Prints the HTML a new project pastes to load Hope from the CDN, with SRI. No network. |
| `npm run audit -- --from vA.B.C --to vX.Y.Z --project <path>` | Reports which classes a project uses were removed, renamed or changed between two Hope tags (below). |
| `npm run docs:tokens` | Generates `docs/tokens.html`, `docs/index.html` and `docs/data/tokens.json`. |
| `npm run docs:components` | Generates the component pages in `docs/components/` from `docs/data/*.json`. |
| `npm run docs:review` | Generates `docs/components/review.html` (the variant inventory). |
| `npm run docs:check` | Checks the docs against the real CSS, including the all caps rule (D-46) and the typography literals (D-52). Fails on errors. |
| `npm run design:lint` | Lints `design-organization/DESIGN.md` with `@google/design.md` 0.4.0 (alpha format), run through `npm exec` so nothing is added to the dependencies (needs network the first time). Exit code 1 only when it finds errors; warnings do not fail it. It uses the `designmd` alias: on Windows, `npx` with the dotted `design.md` bin prints nothing. |
| `npm run snapshots:open` | Open-state snapshots of the Modal, Lightbox and Popover demos (below). Not part of `docs:check`. |

## Release and CI (`release.mjs`, `check-release.mjs`, `release-places.mjs`, `.github/workflows/`)

`release-places.mjs` is the one list of the places that carry the current version and must change on every release, each with its exact pattern and the exact number of matches: `package.json` (1), `package-lock.json` (2, root and `packages[""]`), the header of `css/tokens.css` (1), `design-organization/DESIGN.md` (front matter 1, footer 1) and the `@vX.Y.Z` examples in `README.md` (2 URLs and 1 rule example). `css/hope.css` and everything in `dist/` are generated and rewritten by the build. What never changes: CHANGELOG entries, the GOVERNANCE history, decision records, prose such as "dist/ starts at v2.27.0", and the example tag in the usage messages of `pin-hope.mjs`.

**`release.mjs`**: `npm run release -- X.Y.Z [--dry-run]`. It stops, writing nothing, when X.Y.Z is not plain semver, is not greater than the `package.json` version, already has a tag (read from `.git/refs/tags` and `.git/packed-refs` as files), or when the CHANGELOG has no `## vX.Y.Z` heading, or when any pattern does not match exactly its expected number of times. Then it bumps, runs `css:build`, `dist:build` and `npm run check` (the first failure stops it), lists the files that really changed (generated files are compared with line endings ignored, so a CRLF-only change is not listed) and prints `git add`, `git commit`, `git merge`, `release:check`, `git tag -a` and `git push` for the owner to run. `--dry-run` prints the plan and writes nothing.

**`check-release.mjs`**: fails unless the tag name equals `v` + the `package.json` version, `dist/manifest.json` has that version, `dist:check` passes (integrity values included), the CHANGELOG has the entry and every version place holds that version. It writes nothing and runs no git command.

**CI** (`.github/workflows/`, `permissions: contents: read`, no secrets, actions pinned to a commit SHA):
- `ci.yml`, on pull requests and pushes to `main`, on `ubuntu-latest` with Node 24 and `npm ci`: `css:build --check`, `docs:check`, `dist:check`, `release:changelog` and `design:lint`. These are the steps of `npm run check`, one per step. None needs a browser.
- Not in CI, on purpose: `docs:tokens` and `snapshots:open` (they drive Playwright and Chromium, and write files), `docs:components` and `docs:review` (they regenerate `docs/`, they are generators and not checks). Run them locally.
- `release-check.yml`, on a pushed tag `v*`: `npm run release:check -- <tag>`. It does not publish, create a release or push anything. It can only run when a real tag is pushed; a failure means "fix it in a new version", never "move the tag".
- The repository is edited on Windows with `core.autocrlf`; the index holds LF, which is what the runner checks out. `dist/` is `-text` (see `.gitattributes`), so the bytes in the repository are the bytes the CDN serves.

## Tools for consumer projects (`pin-hope.mjs`, `snippet.mjs`, `audit-hope.mjs`)

They run from this repository against a project folder (`--project <path>`) and use only Node built-ins. `cdn-lib.mjs` holds what they share. Owner and repository come from `package.json` `repository`, so the URL they look for is `https://cdn.jsdelivr.net/gh/<owner>/<repo>@vX.Y.Z/dist/`. They skip `node_modules`, `.git` and any folder named `docs`, at any depth, and a `--project` that is itself such a folder is refused.

**`pin-hope.mjs`**: `npm run pin -- vX.Y.Z --project <path>` fetches `dist/hope.min.css`, `dist/hope.min.js` and `dist/js/lightbox.min.js` for the tag; if any answer is not HTTP 200 it stops and writes nothing. Otherwise it computes sha384 in base64 and rewrites the tag and `integrity` of every `<link>` and `<script>` that matches the URL pattern (a commented-out Lightbox tag from the snippet included), listing the files it changed. Running it again for the same tag changes nothing. It fails with a clear message when `--project` is missing or does not exist, or when no page uses the pattern; it never edits a page that does not load Hope yet (use the snippet for that). `npm run pin:check -- --project <path>` writes nothing and exits 1 on a mix of tags, a wrong or missing `integrity`, or a missing `crossorigin="anonymous"`.

**`snippet.mjs`**: `npm run snippet` prints the head block (Google Fonts for Plus Jakarta Sans, preconnect to the CDN, the Hope CSS with SRI, a note that the project's CSS goes after) and the end-of-body block (`hope.min.js`, and the Lightbox as a commented option). The tag is `v<package.json version>` and the integrity values come from the local `dist/` files, so run it from a checkout of a released tag. `dist/manifest.json` carries the same sha384 values and `npm run dist:check` fails when one is missing or does not match its file.

**`audit-hope.mjs`**: `npm run audit -- --from vA.B.C --to vX.Y.Z --project <path> [--exclude dir,dir]`. It fetches the Hope stylesheet of both tags (`dist/hope.css`; for a tag older than `v2.27.0`, which has no `dist/`, it says so and uses `css/hope.css`, the same aggregate) and prints nothing else if either cannot be fetched. It reports, for the classes the project uses: (a) removed or renamed, (b) present in both with changed rules (compared selector by selector, states and modifiers included, with the declarations normalized), (c) present only in the new tag. Then a short list of new Hope classes the project does not use. Exit code 0: nothing used was removed; 1: something was; 2: the audit could not run. `--cdn-base` points it at a mirror or a local server (used by the tests).
- It checks class presence and rule content. It does **not** check rendered appearance (cascade order, a new rule overriding the project's CSS, token values, scripts): preview the pages.
- Classes built at run time (`"btn--" + kind`) are not seen. Usage is read from HTML `class` attributes and, best effort, from JS (`classList`, `className`, `class="..."` in strings, selectors in `querySelector`, `closest` and `matches`, BEM-like string literals). Markup inside HTML comments is ignored; so is the project's own CSS.

## Open-state snapshots (`snapshot-open-states.mjs`)

A closed Modal or Lightbox is invisible to a full-page snapshot, so this suite opens each demo with a click on its real trigger
and captures it: Modal, destructive Modal, Lightbox and Popover, at 375, 768 and 1280 wide, in Light and Dark. That is 24 PNGs.
Since 2.18.0 it also captures the Bottom Sheet and the destructive Bottom Sheet at 375 and 390 wide (a narrow-screen component), in Light and
Dark: 8 more PNGs, 32 in all. A checkout whose page does not exist (a baseline from before 2.18.0) skips those cases and prints which ones, so
`--control` against an older `main` still compares the 24 cases both have and lists the new ones as "only in the candidate".
Nothing that ships changes: the demos, the CSS and the JavaScript are the real ones. It uses Playwright, which is already a
devDependency (`npm install`; if a browser is missing, `npx playwright install chromium`).

```
npm run snapshots:open                                   # captures the working tree into .snapshots/open/<timestamp>/
node scripts/snapshot-open-states.mjs --out <dir>        # captures into <dir>
node scripts/snapshot-open-states.mjs --root <checkout>  # captures another checkout, for example a git worktree of main
node scripts/snapshot-open-states.mjs --compare <dirA> <dirB> [--threshold N]
```

Typical use: capture `main` (a worktree) and your branch, then compare the two folders. `--compare` prints, for each case, the
number of differing pixels and their bounding box, marks the case `noise` or `REAL`, and exits 1 when any case is `REAL`.

**`--control`: detect the noise instead of guessing it.**

```
node scripts/snapshot-open-states.mjs --control --baseline <checkout> [--root <checkout>] [--threshold N]
```

It captures the baseline twice and the candidate once (`--root`, default this working tree), prints the noise floor (baseline capture 1
against baseline capture 2), then compares the candidate with the baseline. A case that is not identical between the two baseline captures
cannot be judged: it is reported as `INCONCLUSIVE` with its floor and is never `REAL`. Exit code: 1 when a case is `REAL`, 3 when there is
no `REAL` case but a difference landed in a noisy case, 0 otherwise. If the floor says "0 px in all cases", a difference below is a real
difference at that moment. It costs three captures (about two and a half minutes). Repeat a pair that shows a difference before interpreting it.

**Environment fingerprint.** Every capture prints, and saves in `fingerprint.txt` next to the PNGs, one block: browser and version, Playwright
version, the browser flags, OS, CPU and a 400 ms load sample, free memory, device scale factor, the GPU renderer string and the Node version.
It is there so that a change of browser, flags, scaling or load shows in the output. `--compare` warns when the two sets were captured with
a different first line (browser and flags).

**What is known about the noise (25 November 2026, measured on one machine).**

- *What was seen.* Rendering the same commit twice was not always pixel-identical. Between 15:41 and 16:30 about 4 of the 24 cases differed
  in a set of 5 captures (43 noisy cases in 50 captures, 0.86 per capture); from about 16:35 the rate was a few percent of that.
  **The cause of that window was not identified.** The browser (Chrome 158.0.8127.38, installed before the first zero-noise runs of 24
  November), Playwright (1.60.0), the OS build, the GPU drivers and the long-running processes (Figma, Chrome, VS Code) were the same before,
  during and after it. The earlier runs that gave 0 px (Prompts 29 and 30) were not under a recorded fingerprint, so what they had in common
  cannot be proven.
- *Where it was.* Two kinds, each with a few fixed variants (the same pixel counts came back: 313, 602, 605, 611, 776, 778, 801 and so on):
  glyph edges of small semibold text (the 11px section labels, the nav links, the buttons of the docs chrome) in the Modal and Popover pages;
  and single pixels 1 level apart in the Lightbox thumbnail (a 2218 by 2686 PNG shown at most 960 px wide), mostly at 375 wide.
- *Ruled out as the cause (no effect on the noise).* Animations, transitions, the text caret and the screenshot `animations` option; fonts
  (Plus Jakarta Sans was loaded in all 120 logged captures); parallel pages; CPU load (up to 100% with six busy processes, the noise did
  not grow); `deviceScaleFactor` and `--force-device-scale-factor=1`; `--disable-gpu` alone; the bundled Chromium (148) instead of Chrome;
  waiting for two frames and 500 ms, waiting for the network, and decoding the images before the screenshot.
- *Flags the suite now uses: `--font-render-hinting=none` and `--disable-gpu`. They are preventive and were not demonstrated to be a fix.*
  Hinting off gave 0 noisy cases in the captures where it was tested (11 captures at 16:10 to 17:05, five of them inside the noisy window),
  `--disable-lcd-text` also gave 0 (11 captures, not adopted), and with `--disable-gpu` the Lightbox thumbnail was identical in 40 of 40
  captures (1 of 40 differed without it, 8 of 40 with GPU rasterization forced). But the sample is small, the baseline itself became quiet right after the noisy window, so the effect
  was never shown against a baseline that was noisy at the same time, and the mechanism is not proven. With both flags on, 5 consecutive
  pairs of `main` against `main` gave 0 px in all 24 cases, but rare noise was still seen afterwards: a text variant of 776 px in
  `modal-1280-light` and a 2-px, 1-level variant in `lightbox-375-light`, in 3 of the 24 captures taken with both flags. Treat the suite as "much less noisy",
  not "deterministic", and use `--control`.

**What "quiet machine" means now.** Nothing measured says a quiet machine is more deterministic: the noise did not grow with CPU load or
with parallel pages, and it changed over time with the load unchanged. Do not rely on it. Rely on the control and on repeating a pair that
shows a difference.

**The threshold.** The default threshold is 500 px: a Dark case at or under it is `noise`; anything above it, any size difference, and any
difference at all in a Light case is `REAL`. These numbers were set from the first measurements, before the noise was understood. The noise
seen later includes Light cases of up to 801 px, so on a noisy moment the rule can report a `REAL` that is only noise; `--control` avoids
that by marking such cases `INCONCLUSIVE`. The smallest real difference seen (the 2.14.0 translated demo strings) was 2,323 px. Use
`--threshold 0` to see every pixel.

Outputs go to `.snapshots/` (listed in `.gitignore`) and are never committed.

## Firefox screenshots do not show `backdrop-filter`

Firefox screenshots, both Playwright's and Firefox's own `--screenshot`, do not include `backdrop-filter`. Measured in Prompt 39 on the
Lightbox (Firefox 150, headed): the Playwright screenshot changed 0 pixels between the real 6px blur and no filter, while an OS capture of
the same window changed 124,773 (Chromium's screenshot: 125,907). The blur is drawn on screen. For Firefox, verify these effects by the
computed value or by an OS capture. The explanation, a capture path that bypasses WebRender (Mozilla bug 1657997, as cited by the
[BrowserStack Percy note](https://www.browserstack.com/docs/percy/common-issue/firefox-backdrop-filter-effects)), is a supported
hypothesis, not proven here.
