# SYMBIOTYC

Public company website: [symbiotyc.net](https://symbiotyc.net).

SYMBIOTYC develops web applications, AI-powered SaaS products, animation software, automation and cloud infrastructure. The site publishes the company portfolio, product-specific pages, public release history and roadmap.

## Website structure

- `index.html` — company homepage, products, latest release, full release feed and roadmap.
- `products/<slug>.html` — dedicated page for each catalogued product/project.
- `releases.html` — company release history with per-product filtering.
- `documentation/` — public interface and workflow guides adapted from the internal SA-Wiki.
- `data/products.json` — company product catalog and interface metadata.
- `data/releases.json` — published, versioned product releases.
- `data/roadmap.json` — public roadmap workflow states.

The public pages use native HTML, CSS and JavaScript modules. They do not copy private SA source code, user project files, license material or secrets from the engineering wiki.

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

## Updating the roadmap

Edit `data/roadmap.json` and commit the change to `main`. Supported statuses are `IN_PROGRESS`, `IN_REVIEW`, `PLANNED` and `RELEASED`. Roadmap items are directional; no delivery dates are implied unless published explicitly.

## Deployment and tests

Push to `main`. `.github/workflows/pages.yml` runs the complete Node.js test suite and deploys the repository root to GitHub Pages.
