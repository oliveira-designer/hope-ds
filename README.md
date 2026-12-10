# Hope Design System

**Hope** é a tradução técnica da marca pessoal Renan Moura, product designer com 12 anos de experiência em B2B e B2C. O sistema é flat, editorial e preciso, com influência sutil de animes dos anos 90 como assinatura (nunca como base).

*(From `design-organization/DESIGN.md`, Overview.)*

## Origin

Imported from the portfolio repository at commit `a5074f4d3062d106b99d825a78d28b61c7da69ff` on 2026-12-05.

## Package

`@renanmoura/hope-css` ships `dist/` (the built files consumers load), `css/tokens.css`, `css/reset.css`, `css/components/`, the generated `css/hope.css` and `js/`. `main` and `style` point to `dist/hope.css`; `jsdelivr` and `unpkg` point to `dist/hope.min.css`. The JavaScript is plain browser scripts, not modules: load it with a `<script>` tag, do not `require` it.

## Using Hope in a project (CDN, pinned to a tag)

A project does not keep a copy of Hope. It loads `dist/` from jsDelivr, which serves this GitHub repository, pinned to a git tag. Nothing to build: it works as static files, for example on Vercel.

`npm run snippet` prints this block with the integrity (SRI) values filled in; use that output, not the sketch below, which has no `integrity`.

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/oliveira-designer/hope-ds@v2.28.0/dist/hope.min.css">
<!-- at the end of <body>, only if the page uses an interactive component -->
<script src="https://cdn.jsdelivr.net/gh/oliveira-designer/hope-ds@v2.28.0/dist/hope.min.js"></script>
```

URL pattern: `https://cdn.jsdelivr.net/gh/oliveira-designer/hope-ds@<tag>/dist/<file>`.

**Rules for consumers**
- Always pin an exact tag (`@v2.28.0`). Never a branch (`@main`), never `@latest`, never a range (`@2`). A project moves to a new Hope version by changing the tag, after reading `design-organization/CHANGELOG.md`.
- A published tag is never moved or deleted. A wrong release is fixed with a new version.
- The site layer of a project (for example the portfolio's `css/site/*`) stays in that project and loads after Hope.

**Tools for projects that consume Hope** (they run from this repository, against a project folder; Node built-ins only)

| Command | What it does |
|---|---|
| `npm run snippet` | Prints, with no network, the HTML a new project pastes: fonts, preconnect, the Hope CSS and JS, pinned to `v<package.json version>` with SRI computed from the local `dist/`. |
| `npm run pin -- vX.Y.Z --project <path>` | Rewrites the tag and the SRI hash in every page of the project that already loads Hope from the CDN. Writes nothing if the CDN does not answer HTTP 200 for the three files. Idempotent. |
| `npm run pin:check -- --project <path>` | No writes. Fails if the pages use more than one tag or an integrity value is not the hash of the file the CDN serves. |
| `npm run audit -- --from vA.B.C --to vX.Y.Z --project <path>` | Lists the classes the project uses that were removed or renamed (exit code 1), whose rules changed, or that exist only in the new tag. It compares class presence and rule content, **not rendered appearance**, and it cannot see class names built at run time: preview the pages. |

**First-time adoption of a project**
1. In this repository, on the tag you want to adopt, run `npm run snippet`.
2. Paste the head block into the `<head>` of every page (Hope's CSS before the project's own CSS) and the script block before `</body>` on the pages that use an interactive component. Uncomment the Lightbox line only where it is wanted.
3. Add the project's own CSS after Hope's.
4. Preview over HTTP and check the browser console for blocked resources or SRI errors.

**Updating a project to a new Hope tag**
1. Hope publishes the tag (a published tag is never moved).
2. `npm run pin -- vX.Y.Z --project <path>`; it lists the files it changed. It only edits pages that already load Hope from the CDN and never touches a `docs/` folder.
3. Review the diff in the project: only the tag and the `integrity` values change.
4. `npm run pin:check -- --project <path>` must pass.
5. When the jump is MINOR or MAJOR, run `npm run audit -- --from <old tag> --to <new tag> --project <path>` and read the CHANGELOG. Exit code 1 means a class the project uses was removed or renamed.
6. Preview the pages over HTTP (the audit does not check appearance), then merge.

**What is in `dist/`**

| File | What it is |
|---|---|
| `hope.css`, `hope.min.css` | Tokens, reset and every Core component. No site layer. |
| `hope.js`, `hope.min.js` | The behaviour scripts in one file, in dependency order (Accordion, Bottom Sheet, Menu, Modal, Multiselect, Popover, Tabs, Tag, Tooltip, with `HopePosition` and `HopeOverlay`). Not the Lightbox. |
| `js/<name>.js`, `js/<name>.min.js` | The same scripts one by one. The Lightbox is only here: it builds its dialog on load and targets `.case-section img`, so a page loads `js/lightbox.min.js` after `hope.min.js` when it wants it. |
| `logos/*.svg` | The images the Logo component markup points to. The CSS does not reference them. |
| `manifest.json` | Name, version and, for every file, its size, SHA-256 (hex) and `integrity` (sha384 in base64, the value for the SRI attribute). |

The CSS has no relative `url()`: its only `url()` values are two `data:` URIs, so it works from any address. There are no font or icon files: icons are inline SVG in the markup, and the font comes from Google Fonts as above.

**Releasing a version** (only the owner commits, tags and pushes)
1. Write the CHANGELOG entry by hand, with the heading `## vX.Y.Z` (the script refuses to run without it).
2. `npm run release -- X.Y.Z --dry-run` shows what would change and writes nothing. Then `npm run release -- X.Y.Z`: it bumps the version in `package.json`, `package-lock.json`, the header of `css/tokens.css`, `DESIGN.md` and the examples in this README, runs `css:build`, `dist:build` and `npm run check`, lists the files that really changed and prints the git commands. It runs no git command. X.Y.Z must be greater than the current version and its tag must not exist.
3. Commit (with `dist/`) and merge to `main`.
4. On `main`, before tagging: `npm run release:check -- vX.Y.Z`. It must pass (tag name equals `v` plus the `package.json` version, `dist/manifest.json` has the same version, `dist:check` passes, the CHANGELOG has the entry, every version place agrees).
5. Tag that commit `vX.Y.Z` and push the tag: `git push origin vX.Y.Z`.

A published tag is never moved or deleted: it becomes a permanent CDN URL. If a tag turns out wrong, the fix is a new version. (`v2.27.1` was tagged on files that still said 2.27.0, so it serves banners and a manifest that say 2.27.0: that is why `release:check` exists.)

**CI** (GitHub Actions, read-only, no secrets): `ci.yml` runs on every pull request and every push to `main`: `css:build --check`, `docs:check`, `dist:check`, the CHANGELOG heading check and `design:lint`. `release-check.yml` runs `npm run release:check` on a pushed tag `v*`; it never publishes anything. See `scripts/README.md`.

`npm install github:oliveira-designer/hope-ds#vX.Y.Z` also works, because `dist/` is committed.

## Build

```
npm install
npm run css:build      # writes css/hope.css from css/tokens.css, css/reset.css and css/components/*.css
npm run dist:build     # writes dist/ (CSS and JS, minified copies, logos, manifest.json) from the sources
npm run check          # css:build --check, docs:check, dist:check and design:lint, in this order
```

`css/hope.css` and `dist/` are generated: edit the sources, then rebuild. `node scripts/build-css.mjs --check` and `npm run dist:check` exit 1 when they are out of date.

## Docs

The docs site is static HTML in `docs/`. It links `../css/hope.css`, `../js/` and `../logos/`, so serve the repository root, not `docs/`:

```
python -m http.server 8765
# then open http://localhost:8765/docs/index.html
```

Regenerate and check the pages:

```
npm run docs:tokens        # docs/tokens.html, docs/index.html, docs/data/tokens.json (uses Playwright)
npm run docs:components    # docs/components/*.html from docs/data/*.json
npm run docs:review        # docs/components/review.html
npm run docs:check         # checks the docs against the CSS
```

If Playwright has no browser yet: `npx playwright install chromium`. The other scripts are described in `scripts/README.md`.
