# SYMBIOTYC

Public company website: [symbiotyc.net](https://symbiotyc.net).

SYMBIOTYC develops web applications, AI-powered SaaS products, automation and software infrastructure. The website is the public home for the company portfolio, release history and product roadmap.

## Local preview

Open `index.html` in a browser. The site uses native HTML, CSS and JavaScript modules; no package installation or build step is required. Serve the repository root over HTTP to load the public JSON data files.

## Public company data

- `data/releases.json` — published product release entries shown in the Release Center.
- `data/roadmap.json` — public roadmap items and their workflow status.
- `assets/site-app.mjs` — safe rendering and search/filter behavior.
- `scripts/publish-release.mjs` — release input validation and feed update logic.

## Publishing a company release

1. Open **Release Center → Create a release** on [symbiotyc.net](https://symbiotyc.net/#releases), or open the [Publish company release workflow](https://github.com/SYMBIOTYC/SITE/actions/workflows/publish-release.yml).
2. Sign in with a GitHub account that has write access to `SYMBIOTYC/SITE`, then choose **Run workflow**.
3. Enter the product name and slug, semantic version, channel, title, summary and release notes. An HTTPS link to the product's own release is optional.
4. GitHub Actions validates the data, rejects duplicate product versions, updates `data/releases.json` and commits the release record to `main`.
5. The same authenticated workflow uploads and deploys the updated Pages artifact. The release appears in the public feed when deployment completes.

The static website does not store GitHub credentials. Publishing is performed by the authenticated GitHub Actions workflow; maintainers need repository write access.

## Updating the roadmap

Edit `data/roadmap.json` and commit the change to `main`. Supported statuses are `IN_PROGRESS`, `IN_REVIEW`, `PLANNED` and `RELEASED`. Roadmap items intentionally do not promise delivery dates unless a date is explicitly added by the company.

## Deployment

Push to `main`. `.github/workflows/pages.yml` runs all Node.js tests and publishes the repository root to GitHub Pages.
