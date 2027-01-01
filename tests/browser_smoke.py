#!/usr/bin/env python3
"""Browser smoke tests for the public SYMBIOTYC website."""

from __future__ import annotations

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("SYMBIOTYC_BASE_URL", "http://127.0.0.1:4173").rstrip("/")
OUTPUT_DIR = Path(os.environ.get("SYMBIOTYC_SCREENSHOT_DIR", "/tmp/symbiotyc-browser-smoke"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def visit(page, route: str):
    response = page.goto(f"{BASE_URL}/{route.lstrip('/')}", wait_until="networkidle")
    if response is None or response.status >= 400:
        status = response.status if response else "no response"
        raise AssertionError(f"{route} returned {status}")
    return response


def expect_featured_projects(page):
    page.wait_for_function(
        "() => document.querySelectorAll('#featured-project-grid > details.project-card').length === 9",
        timeout=15000,
    )
    cards = page.locator("#featured-project-grid > details.project-card")
    assert cards.count() == 9, f"Expected 9 featured projects, got {cards.count()}"
    return cards


def main() -> None:
    runtime_errors: list[str] = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 1000},
            color_scheme="dark",
            device_scale_factor=1,
        )
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda error: runtime_errors.append(str(error)))

        # Homepage: data, project cards, dark theme and five-column desktop layout.
        visit(page, "/index.html")
        cards = expect_featured_projects(page)
        background = page.locator("body").evaluate("(node) => getComputedStyle(node).backgroundColor")
        assert background == "rgb(8, 8, 8)", f"Expected dark body background, got {background}"
        columns = page.locator("#featured-project-grid").evaluate(
            "(node) => getComputedStyle(node).gridTemplateColumns"
        )
        assert len(columns.split()) == 5, f"Expected five desktop columns, got {columns}"
        cards.first.locator("summary").click()
        assert cards.first.get_attribute("open") is not None, "Project details should open"
        page.screenshot(path=str(OUTPUT_DIR / "homepage-desktop.png"), full_page=True)

        # Language selector persists its choice across route changes.
        language = page.locator("#site-language")
        assert language.count() == 1, "Language selector should be present"
        language.select_option("uk")

        # Directory: company filter, search empty state and pagination.
        visit(page, "/projects.html")
        assert page.locator("#site-language").input_value() == "uk", "Locale should persist between pages"
        official_filter = page.locator('[data-portfolio-filter="official"]')
        official_filter.click()
        page.wait_for_function(
            "() => document.querySelector('[data-portfolio-filter=official]')?.getAttribute('aria-pressed') === 'true'"
        )
        result_cards = page.locator("#portfolio-results .project-card")
        page.wait_for_function(
            "() => document.querySelectorAll('#portfolio-results .project-card').length === 10",
            timeout=15000,
        )
        assert result_cards.count() == 10, f"Expected 10 projects per page, got {result_cards.count()}"
        page.locator('[data-portfolio-filter="official"]').click()
        assert result_cards.count() == 10, "Company filter should render the first ten company projects"
        page.screenshot(path=str(OUTPUT_DIR / "projects-desktop.png"), full_page=True)

        search = page.locator("#portfolio-search")
        search.fill("symbiotyc-e2e-no-matching-project")
        page.locator("#portfolio-empty").wait_for(state="visible")
        assert result_cards.count() == 0, "Unmatched search should clear project cards"
        search.fill("")
        page.wait_for_function(
            "() => document.querySelectorAll('#portfolio-results .project-card').length === 10",
            timeout=10000,
        )
        page.locator("#portfolio-pagination button").last.click()
        page.wait_for_function(
            "() => new URL(location.href).searchParams.get('page') === '2'",
            timeout=10000,
        )
        assert result_cards.count() == 10, "Second catalogue page should render ten projects"

        # Product detail and branded noindex 404.
        visit(page, "/products/spine-animator.html")
        assert page.locator("main h1").count() == 1, "Product page should have one main heading"
        visit(page, "/404.html")
        assert page.locator('meta[name="robots"]').get_attribute("content") == "noindex,follow"
        assert page.locator(".not-found-page h1").inner_text().strip() == "That page isn't here."
        page.screenshot(path=str(OUTPUT_DIR / "not-found.png"), full_page=True)

        # Small-screen layout: project grid collapses to one column without overflow.
        page.set_viewport_size({"width": 390, "height": 844})
        visit(page, "/index.html")
        expect_featured_projects(page)
        mobile_columns = page.locator("#featured-project-grid").evaluate(
            "(node) => getComputedStyle(node).gridTemplateColumns"
        )
        assert len(mobile_columns.split()) == 1, f"Expected one mobile column, got {mobile_columns}"
        overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        assert not overflow, "Homepage should not scroll horizontally at 390px"

        if runtime_errors:
            raise AssertionError("Browser JavaScript errors:\n" + "\n".join(runtime_errors))

        print("Browser smoke checks passed: homepage, featured projects, locale persistence,")
        print("company filter, search, pagination, product page, 404 and mobile layout.")
        browser.close()


if __name__ == "__main__":
    main()
