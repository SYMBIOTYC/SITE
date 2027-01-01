from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = "http://127.0.0.1:4173"
ARTIFACTS = Path("artifacts/browser-smoke")
ARTIFACTS.mkdir(parents=True, exist_ok=True)

page_errors = []

def watch_page(page):
    page.on("pageerror", lambda error: page_errors.append(str(error)))


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    watch_page(page)

    # Homepage: expected featured count and desktop five-column grid.
    response = page.goto(BASE_URL + "/index.html", wait_until="load")
    assert response and response.status == 200, "homepage must return HTTP 200"
    featured = page.locator("#featured-project-grid .project-card")
    featured.first.wait_for(state="visible", timeout=15000)
    assert featured.count() == 9, f"expected 9 featured projects, got {featured.count()}"

    columns = page.locator("#featured-project-grid").evaluate(
        "(element) => getComputedStyle(element).gridTemplateColumns"
    )
    assert len(columns.split()) == 5, f"desktop project grid must have five columns: {columns}"

    background = page.locator("body").evaluate(
        "(element) => getComputedStyle(element).backgroundColor"
    )
    assert background == "rgb(8, 8, 8)", f"homepage should use the dark theme, got {background}"

    page.screenshot(path=str(ARTIFACTS / "homepage-desktop.png"), full_page=True)

    # Locale selector must change visible navigation labels without JS errors.
    language = page.locator("#site-language")
    language.wait_for(state="visible", timeout=10000)
    language.select_option("uk")
    assert "Проєкти" in page.locator("header .nav").inner_text()
    language.select_option("en")
    assert "Projects" in page.locator("header .nav").inner_text()

    # Project directory: ten items per page, searchable and filterable.
    response = page.goto(BASE_URL + "/projects.html", wait_until="load")
    assert response and response.status == 200, "project directory must return HTTP 200"
    cards = page.locator("#portfolio-results .project-card")
    cards.first.wait_for(state="visible", timeout=15000)
    assert cards.count() == 10, f"directory should show 10 projects per page, got {cards.count()}"
    assert page.locator("#portfolio-pagination button").count() >= 3, "directory pagination must be visible"

    page.screenshot(path=str(ARTIFACTS / "projects-desktop.png"), full_page=True)

    search = page.locator("#portfolio-search")
    search.fill("Worker-Registry")
    assert page.locator("#portfolio-results .project-card").count() == 1
    search.fill("")
    page.locator('[data-portfolio-filter="official"]').click()
    assert page.locator("#portfolio-results .project-card").count() == 10

    # Narrow viewport: featured cards collapse to a single mobile column.
    page.set_viewport_size({"width": 375, "height": 812})
    response = page.goto(BASE_URL + "/index.html", wait_until="load")
    assert response and response.status == 200
    page.locator("#featured-project-grid .project-card").first.wait_for(state="visible", timeout=15000)
    mobile_columns = page.locator("#featured-project-grid").evaluate(
        "(element) => getComputedStyle(element).gridTemplateColumns"
    )
    assert len(mobile_columns.split()) == 1, f"mobile grid should have one column: {mobile_columns}"
    page.screenshot(path=str(ARTIFACTS / "homepage-mobile.png"), full_page=True)

    # Branded 404 page must be reachable and explicitly excluded from indexing.
    response = page.goto(BASE_URL + "/404.html", wait_until="load")
    assert response and response.status == 200, "custom 404 document must be served"
    assert "That page isn't here." in page.locator("h1").inner_text()
    assert page.locator('meta[name="robots"]').get_attribute("content") == "noindex,follow"
    assert page.locator('a[href="./projects.html"]').count() >= 1
    assert page.locator('a[href="./documentation/index.html"]').count() >= 1
    page.screenshot(path=str(ARTIFACTS / "404-mobile.png"), full_page=True)

    browser.close()

assert not page_errors, "browser page errors: " + " | ".join(page_errors)
print("Browser smoke checks passed: homepage, 9 featured cards, five-column desktop grid, locale, 10-item catalogue, search, company filter, mobile layout and 404.")
