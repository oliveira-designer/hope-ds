# Hope Design System

**Hope** é a tradução técnica da marca pessoal Renan Moura — product designer com 12 anos de experiência em B2B e B2C. O sistema é flat, editorial e preciso, com influência sutil de animes dos anos 90 como assinatura (nunca como base).

*(From `design-organization/DESIGN.md`, Overview.)*

## Origin

Imported from the portfolio repository at commit `a5074f4d3062d106b99d825a78d28b61c7da69ff` on 2026-12-05.

## Package

`@renanmoura/hope-css` ships `css/tokens.css`, `css/reset.css`, `css/components/`, the generated `css/hope.css` and `js/`.

## Build

```
npm install
npm run css:build      # writes css/hope.css from css/tokens.css, css/reset.css and css/components/*.css
```

`css/hope.css` is generated: edit the sources, then rebuild. `node scripts/build-css.mjs --check` exits 1 when it is out of date.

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
