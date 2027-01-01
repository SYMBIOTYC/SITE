# SYMBIOTYC

Public company website: [symbiotyc.net](https://symbiotyc.net).

SYMBIOTYC develops web applications, AI-powered SaaS products, animation software, automation and cloud infrastructure. The site publishes the company portfolio, product-specific pages, public release history and roadmap.

## Website structure

- `index.html` — concise dark company homepage with nine featured projects in a full-bleed five-column grid, compact releases and roadmap.
- `products/<slug>.html` — dedicated page for each catalogued product/project.
- `projects.html` — full-width visual grid of all 82 repositories, unique project artwork generated from each repository identity, search and ownership filters, expandable full descriptions, and pagination at 10 projects per page. The company filter shows 35 SYMBIOTYC and SpineAnimator repositories.
- `releases.html` — company release history with per-product filtering.
- `documentation/` — product guides plus public summaries of the SA System Map, architecture, project lifecycle, infrastructure and integration status adapted from the private SA-Wiki.
- `data/translations.json` — reviewed translation source; `data/translations/<locale>.json` — per-language runtime dictionaries loaded only when a non-English locale is selected. English loads no translation file. `assets/i18n.mjs` handles browser-language detection, a persistent language selector and an accessible mobile menu.
- `assets/logo-symbiotyc-black.webp` / `assets/logo-symbiotyc-white.webp` — supplied transparent company marks for light and dark surfaces.
- `assets/hero-art.svg`, `assets/creative-art.svg`, `assets/ai-art.svg`, `assets/cloud-art.svg` — original responsive editorial artwork. `assets/projects-data.mjs` creates distinct SVG project cover art from each inventory entry without shipping 82 separate image files; `assets/project-cards.mjs` renders accessible expandable cards.
- `assets/company-theme.css` — shared responsive dark visual system, five-column desktop project grids and compact mobile layouts.
- `data/projects.json` — dated project and repository inventory sourced from Ecosystem-Registry.
- `data/products.json` — company product catalog and interface metadata.
- `data/releases.json` — published, versioned product releases.
- `data/roadmap.json` — public roadmap workflow states.
- `robots.txt` and `sitemap.xml` — crawler policy and canonical indexable routes; `404.html` is a branded, localized, `noindex` recovery page.

The public pages use native HTML, CSS and JavaScript modules, with no frontend framework or third-party runtime dependency. The homepage keeps static copy below 200 words and shows only nine featured projects; full descriptions are disclosed when a project card is opened. The project directory shows ten items per page. The language selector supports English, Ukrainian, Russian, French and Simplified Chinese, remembers the user's choice and detects a supported browser language on first visit. The associated-project group is shown separately and is not represented as company-owned. The public pages do not copy private SA source code, user project files, license material or secrets from the engineering wiki.

## Local preview

Serve the repository root over HTTP, for example:

```sh
python -m http.server 8080
```

Then open `http://localhost:8080`. No package installation or build step is required.

## Publishing a company release

1. Open the [Release Center](https://symbiotyc.net/releases.html).
2. A maintainer with write access opens **Publish a release**.
3. In GitHub Actions, choose a product slug from the official catalog, enter a semantic version, stable/beta channel, title, summary and release notes.
4. The workflow validates the data, verifies that the product exists in `data/products.json`, rejects duplicate product versions and commits the entry to `data/releases.json`.
5. The same authenticated workflow deploys the updated GitHub Pages artifact. The new release appears in the company feed and the selected product's release history after deployment.

The static website never stores a GitHub token. The protected workflow requires authenticated GitHub repository write access. A fully website-native OAuth publishing form requires a separately deployed authenticated backend; the current static site does not pretend to provide one.

## Project inventory

The directory is based on the dated 2026-12-31 snapshot in [SYMBIOTYC/Ecosystem-Registry](https://github.com/SYMBIOTYC/Ecosystem-Registry/blob/main/docs/github-repositories-inventory.md). It includes 11 SYMBIOTYC repositories, 24 SpineAnimator repositories, 45 personal-owner repositories and 2 related-workspace repositories. Personal and related-workspace entries are separated and are not treated as proof of company ownership. Repository existence and GitHub visibility are not proof that a product is deployed or production-ready.

## Updating the roadmap

Edit `data/roadmap.json` and commit the change to `main`. Supported statuses are `IN_PROGRESS`, `IN_REVIEW`, `PLANNED` and `RELEASED`. Roadmap items are directional; no delivery dates are implied unless published explicitly.

## Deployment and tests

Push to `main). `.github/workflows/pages.yml` runs both the Node.js regression suite and the Chromium Playwright browser suite before publishing to GitHub Pages.

The deployment gate checks:
- All public HTML routes load with the shared dark theme and have a primary heading.
- Local HTML links resolve successfully.
- The homepage renders nine featured projects in the five-column desktop layout, with the hero artwork loaded.
- Project filtering, search, pagination and language persistence work.
- Product and documentation pages, the noindex 404 page, mobile layouts and browser runtime errors are checked.
- Browser screenshots and `performance-report.json` are uploaded as the `symbiotyc-browser-smoke` Actions artifact (seven-day retention).\n- The mobile Chromium lab records FCP, LCP, CLS, Event Timing, document/resource transfer sizes and largest resources on four routes. Lab values are not field CrUX p75 data.

Run the checks locally:

```sh
node --test tests/*.test.mjs
python -m pip install -r requirements-browser.txt
python -m playwright install chromium
python -m http.server 4173
```

In a second terminal, run `python tests/browser_smoke.py`. The browser test defaults to `http://127.0.0.1:4173`; set `SYMBIOTYC_BASE_URL` to use a different local server.

## Agent skills

Six curated skills from [anthropics/skills](https://github.com/anthropics/skills), revision `719bc4d770751e89b8937629f83a2f87bcdef070`, are stored in `.claude/skills/`:

- `frontend-design` — visual direction, typography, responsive layout and critique.
- `webapp-testing` — browser verification with Playwright.
- `algorithmic-art` — original generative artwork.
- `brand-guidelines` — consistent brand application.
- `theme-factory` — reusable theme tokens.
- `web-artifacts-builder` — complete web artifact workflows.

See `AGENTS.md` for repository-specific usage and constraints. Each skill directory retains its own license notice. Skills are agent instructions, not website runtime dependencies.
