#!/usr/bin/env python3
"""Browser smoke tests for the public SYMBIOTYC website."""

from __future__ import annotations

import json
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("SYMBIOTYC_BASE_URL", "http://127.0.0.1:4173").rstrip("/")
PERFORMANCE_ROUTES = (
    "/index.html",
    "/projects.html",
    "/products/symbiotyc-cloud.html",
    "/documentation/sa-system-map.html",
)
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




def audit_visual_accessibility(page, route: str) -> dict:
    """Measure WCAG AA contrast and minimum interactive target dimensions."""
    result = page.evaluate("""() => {
        const parseColor = (value) => {
            const parts = value.match(/[\\d.]+/g);
            if (!parts || parts.length < 3) return null;
            return {r: Number(parts[0]), g: Number(parts[1]), b: Number(parts[2]),
                a: parts.length > 3 ? Number(parts[3]) : 1};
        };
        const composite = (front, back) => {
            const a = front.a;
            return {r: front.r * a + back.r * (1 - a),
                g: front.g * a + back.g * (1 - a),
                b: front.b * a + back.b * (1 - a), a: 1};
        };
        const luminance = (color) => {
            const channel = (value) => {
                const c = value / 255;
                return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
        };
        const contrastRatio = (first, second) => {
            const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
            return (values[0] + 0.05) / (values[1] + 0.05);
        };
        const isVisible = (node) => {
            if (node.closest("[hidden], [aria-hidden='true'], :disabled, [aria-disabled='true']")) return false;
            const style = getComputedStyle(node);
            if (style.display === "none" || style.visibility === "hidden") return false;
            const rect = node.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 &&
                rect.top < innerHeight && rect.left < innerWidth;
        };
        const effectiveBackground = (node) => {
            const chain = [];
            for (let current = node; current; current = current.parentElement) chain.push(current);
            let background = {r: 255, g: 255, b: 255, a: 1};
            for (const current of chain.reverse()) {
                const parsed = parseColor(getComputedStyle(current).backgroundColor);
                if (parsed && parsed.a > 0) background = composite(parsed, background);
            }
            return background;
        };
        const effectiveOpacity = (node) => {
            let opacity = 1;
            for (let current = node; current; current = current.parentElement) {
                opacity *= Number.parseFloat(getComputedStyle(current).opacity || "1");
            }
            return opacity;
        };
        const contrastFailures = [];
        for (const node of document.querySelectorAll("body *")) {
            if (!isVisible(node) || node.closest("script,style,noscript,svg,option")) continue;
            const text = Array.from(node.childNodes)
                .filter((child) => child.nodeType === Node.TEXT_NODE)
                .map((child) => child.nodeValue || "").join(" ").replace(/\\s+/g, " ").trim();
            if (!/[\\p{L}\\p{N}]/u.test(text)) continue;
            const style = getComputedStyle(node);
            const foreground = parseColor(style.color);
            if (!foreground) continue;
            foreground.a *= effectiveOpacity(node);
            const background = effectiveBackground(node);
            const ratio = contrastRatio(composite(foreground, background), background);
            const fontSize = Number.parseFloat(style.fontSize) || 0;
            const isLarge = fontSize >= 24 ||
                (fontSize >= 18.66 && Number.parseInt(style.fontWeight, 10) >= 700);
            const minimum = isLarge ? 3 : 4.5;
            if (ratio + 0.01 < minimum) contrastFailures.push({
                text: text.slice(0, 72), ratio: Number(ratio.toFixed(2)), minimum,
                selector: node.tagName.toLowerCase() + (node.id ? "#" + node.id : "") +
                    (typeof node.className === "string" && node.className ? "." + node.className.trim().split(" ").join(".") : ""),
                color: style.color,
                effectiveBackground: "rgb(" + Math.round(background.r) + ", " +
                    Math.round(background.g) + ", " + Math.round(background.b) + ")",
                fontSize: style.fontSize, weight: style.fontWeight
            });
        }
        const minimumTargetSize = 24;
        const smallTargets = Array.from(document.querySelectorAll(
            "button, input:not([type='hidden']), select, textarea, [role='button'], [role='tab']"
        )).filter(isVisible).map((node) => {
            const rect = node.getBoundingClientRect();
            return {tag: node.tagName,
                text: (node.innerText || node.getAttribute("aria-label") || node.value || "").trim().slice(0, 60),
                width: Number(rect.width.toFixed(1)), height: Number(rect.height.toFixed(1))};
        }).filter((target) => target.width < minimumTargetSize || target.height < minimumTargetSize);
        return {contrastRatio: true, contrastFailures: contrastFailures.slice(0, 20),
            minimumTargetSize, smallTargets};
    }""")
    assert not result["contrastFailures"], (
        f"{route} has text below WCAG AA contrast: {result['contrastFailures']}"
    )
    assert not result["smallTargets"], (
        f"{route} has interactive targets smaller than {result['minimumTargetSize']}px: {result['smallTargets']}"
    )
    return result


def audit_page_performance(browser, route: str) -> dict:
    """Measure paint, layout, transfer and browser Event Timing on a clean mobile load."""
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        color_scheme="dark",
        device_scale_factor=1,
    )
    page = context.new_page()
    page.set_default_timeout(12000)
    page.add_init_script(r"""(() => {
        const state = {
            largestContentfulPaintMs: null,
            largestContentfulPaintElement: null,
            cumulativeLayoutShift: 0,
            eventTimingDurations: [],
            longTaskDurations: []
        };
        Object.defineProperty(window, "__symbiotycPerformance", { value: state });
        const observe = (type, callback, options = {}) => {
            if (!("PerformanceObserver" in window)) return;
            try {
                const observer = new PerformanceObserver((list) => callback(list.getEntries()));
                observer.observe({ type, buffered: true, ...options });
            } catch {
                // Unsupported entry types remain explicitly unavailable.
            }
        };
        observe("largest-contentful-paint", (entries) => {
            for (const entry of entries) {
                state.largestContentfulPaintMs = entry.startTime;
                state.largestContentfulPaintElement = entry.element?.tagName?.toLowerCase() || null;
            }
        });
        observe("layout-shift", (entries) => {
            for (const entry of entries) {
                if (!entry.hadRecentInput) state.cumulativeLayoutShift += entry.value;
            }
        });
        observe("event", (entries) => {
            for (const entry of entries) {
                if (entry.interactionId > 0) state.eventTimingDurations.push(entry.duration);
            }
        }, { durationThreshold: 16 });
        observe("longtask", (entries) => {
            for (const entry of entries) state.longTaskDurations.push(entry.duration);
        });
    })();""")

    response = page.goto(f"{BASE_URL}{route}?lang=en", wait_until="networkidle")
    assert response is not None and response.status == 200, (
        f"Performance route {route} must return HTTP 200"
    )
    if route == "/index.html":
        page.wait_for_function(
            "() => document.querySelectorAll('#featured-project-grid details.project-card').length === 9"
        )
    elif route == "/projects.html":
        page.wait_for_function(
            "() => document.querySelectorAll('#portfolio-results .project-card').length >= 10"
        )
    else:
        page.locator("main h1").wait_for(state="visible")

    page.wait_for_timeout(150)
    toggle = page.locator("header .mobile-nav-toggle")
    if toggle.count() and toggle.is_visible():
        toggle.click()
        page.keyboard.press("Escape")
        page.wait_for_timeout(100)

    report = page.evaluate(r"""() => {
        const state = window.__symbiotycPerformance || {};
        const navigation = performance.getEntriesByType("navigation")[0];
        const paint = performance.getEntriesByName("first-contentful-paint")[0];
        const resources = performance.getEntriesByType("resource").flatMap((entry) => {
            try {
                const url = new URL(entry.name, location.href);
                if (url.origin !== location.origin) return [];
                return [{
                    path: url.pathname,
                    initiatorType: entry.initiatorType,
                    bytes: Number(entry.transferSize || entry.encodedBodySize || 0)
                }];
            } catch {
                return [];
            }
        });
        const sum = (entries) => entries.reduce((total, entry) => total + entry.bytes, 0);
        const scripts = resources.filter((entry) =>
            /\.(?:m?js)$/i.test(entry.path) || entry.initiatorType === "script");
        const stylesheets = resources.filter((entry) =>
            /\.css$/i.test(entry.path) || entry.initiatorType === "css");
        const images = resources.filter((entry) =>
            /\.(?:svg|png|jpe?g|webp|avif)$/i.test(entry.path) || entry.initiatorType === "img");
        const navigationTransferBytes = Number(
            navigation?.transferSize || navigation?.encodedBodySize || 0
        );
        const resourceTransferBytes = sum(resources);
        const firstContentfulPaintMs = paint ? Number(paint.startTime.toFixed(1)) : null;
        const largestContentfulPaintMs = Number.isFinite(state.largestContentfulPaintMs)
            ? Number(state.largestContentfulPaintMs.toFixed(1)) : null;
        const eventTimingMaxMs = state.eventTimingDurations?.length
            ? Number(Math.max(...state.eventTimingDurations).toFixed(1)) : null;
        const translationRequests = resources
            .filter((entry) => /\/data\/translations\/[^/]+\.json$/i.test(entry.path))
            .map((entry) => entry.path);
        return {
            navigationTransferBytes,
            resourceTransferBytes,
            totalTransferBytes: navigationTransferBytes + resourceTransferBytes,
            transferBudgetBytes: navigationTransferBytes + resourceTransferBytes,
            scriptTransferBytes: sum(scripts),
            stylesheetTransferBytes: sum(stylesheets),
            imageTransferBytes: sum(images),
            firstContentfulPaintMs,
            largestContentfulPaintMs,
            largestContentfulPaintElement: state.largestContentfulPaintElement || null,
            cumulativeLayoutShift: Number((state.cumulativeLayoutShift || 0).toFixed(4)),
            eventTimingMaxMs,
            syntheticInteractionMaxMs: eventTimingMaxMs,
            longTaskCount: state.longTaskDurations?.length || 0,
            longTaskTotalMs: Number((state.longTaskDurations || []).reduce((a, b) => a + b, 0).toFixed(1)),
            resourceCount: resources.length + (navigation ? 1 : 0),
            translationRequests,
            largestResources: [...resources].sort((a, b) => b.bytes - a.bytes).slice(0, 8)
        };
    }""")
    report["route"] = route
    report["largestContentfulPaintStatus"] = (
        "unavailable" if report["largestContentfulPaintMs"] is None else
        "good" if report["largestContentfulPaintMs"] <= 2500 else
        "needs-improvement" if report["largestContentfulPaintMs"] <= 4000 else "poor"
    )
    report["cumulativeLayoutShiftStatus"] = (
        "good" if report["cumulativeLayoutShift"] <= 0.1 else
        "needs-improvement" if report["cumulativeLayoutShift"] <= 0.25 else "poor"
    )
    budgets = {
        "totalTransferBytes": 350_000,
        "scriptTransferBytes": 100_000,
        "stylesheetTransferBytes": 70_000,
        "imageTransferBytes": 80_000,
    }
    for metric, maximum in budgets.items():
        assert report[metric] <= maximum, (
            f"{route} exceeds {metric} budget: {report[metric]} > {maximum}; "
            f"largest resources: {report['largestResources']}"
        )
    assert not report["translationRequests"], (
        f"{route} English first load must not request a translation dictionary: "
        f"{report['translationRequests']}"
    )
    context.close()
    return report




def audit_all_public_pages(page, runtime_errors: list[str]) -> None:
    """Open every public HTML route and verify keyboard access, design and local links."""
    base = urlsplit(BASE_URL)
    html_pages = sorted(
        path for path in Path(".").rglob("*.html")
        if not any(part.startswith(".") or part == "node_modules" for part in path.parts)
    )
    assert len(html_pages) >= 28, f"Expected the complete public site, found {len(html_pages)} HTML pages"

    local_html_links: set[str] = set()
    local_html_fragments: set[tuple[str, str]] = set()
    local_assets: set[str] = set()
    anchor_ids_by_path: dict[str, set[str]] = {}
    for file_path in html_pages:
        route = "/" + file_path.as_posix()
        response = page.goto(f"{BASE_URL}{route}", wait_until="load")
        assert response is not None and response.status == 200, (
            f"{route} must return HTTP 200, got {response.status if response else 'no response'}"
        )
        page.wait_for_function(
            "() => document.querySelector('.skip-link') && document.querySelector('#site-language')",
            timeout=12000,
        )
        assert page.title().strip(), f"{route} must have a document title"
        assert page.locator("h1").count() >= 1, f"{route} must have a primary heading"
        assert page.locator('link[rel="stylesheet"][href*="company-theme.css"]').count() == 1, (
            f"{route} must load the shared company theme"
        )
        page.evaluate("document.activeElement?.blur()")
        page.keyboard.press("Tab")
        skip_state = page.evaluate("""() => ({
            focused: document.activeElement?.classList.contains("skip-link"),
            top: document.activeElement?.classList.contains("skip-link")
                ? getComputedStyle(document.activeElement).top : null,
            outline: document.activeElement?.classList.contains("skip-link")
                ? getComputedStyle(document.activeElement).outlineStyle : null
        })""")
        assert skip_state == {"focused": True, "top": "12px", "outline": "solid"}, (
            f"{route} must reveal the skip link as the first keyboard stop: {skip_state}"
        )
        page.keyboard.press("Enter")
        assert page.evaluate("document.activeElement?.tagName === 'MAIN' && document.activeElement.tabIndex === -1"), (
            f"{route} skip link must move keyboard focus into main"
        )
        anchor_ids = set(page.locator("[id]").evaluate_all("(nodes) => nodes.map(node => node.id)"))
        anchor_ids.update(page.locator("a[name]").evaluate_all("(nodes) => nodes.map(node => node.name)"))
        anchor_ids_by_path[route] = anchor_ids


        navigation = page.evaluate("""() => {
            const main = document.querySelector("main");
            const skipLinks = [...document.querySelectorAll("body > .skip-link")];
            const navs = [...document.querySelectorAll("nav")].map((node) => ({
                label: node.getAttribute("aria-label") ||
                    (node.getAttribute("aria-labelledby") &&
                    document.getElementById(node.getAttribute("aria-labelledby"))?.textContent.trim())
            }));
            return {
                mainId: main?.id,
                mainTabIndex: main?.getAttribute("tabindex"),
                skipCount: skipLinks.length,
                skipTarget: skipLinks[0]?.getAttribute("href"),
                navs
            };
        }""")
        assert navigation["mainId"], f"{route} must identify its main content landmark"
        assert navigation["mainTabIndex"] == "-1", f"{route} main landmark must accept programmatic focus"
        assert navigation["skipCount"] == 1, f"{route} must have one skip link"
        assert navigation["skipTarget"] == f"#{navigation['mainId']}", f"{route} skip link must target main content"
        assert all(item["label"] for item in navigation["navs"]), f"{route} has an unnamed navigation landmark: {navigation['navs']}"

        colors = page.locator("body").evaluate(
            "(node) => ({background: getComputedStyle(node).backgroundColor, color: getComputedStyle(node).color})"
        )
        assert colors["background"] == "rgb(8, 8, 8)", (
            f"{route} must render on the black company background, got {colors['background']}"
        )

        section_headings = page.locator("main .section h2, main .section h3")
        for color in section_headings.evaluate_all(
            "(nodes) => nodes.map(node => getComputedStyle(node).color)"
        ):
            assert color in ("rgb(244, 244, 242)", "rgb(245, 245, 243)", "rgb(247, 247, 245)"), (
                f"{route} has a low-contrast section heading: {color}"
            )

        for selector in (".tabs", ".tabsbar", ".interface", ".doc-flow-step"):
            surfaces = page.locator(selector)
            if surfaces.count():
                backgrounds = surfaces.evaluate_all(
                    "(nodes) => nodes.map(node => getComputedStyle(node).backgroundColor)"
                )
                assert all(color not in ("rgb(255, 255, 255)", "rgb(250, 250, 248)") for color in backgrounds), (
                    f"{route} has a light surface in {selector}: {backgrounds}"
                )

        accessibility = page.evaluate("""() => {
            const textOf = (node) => (node.innerText || node.textContent || "")
                .replace(/\\s+/g, " ").trim();
            const isVisible = (node) => {
                const style = getComputedStyle(node);
                return node.getClientRects().length > 0 &&
                    style.display !== "none" && style.visibility !== "hidden" &&
                    !node.closest("[hidden], [aria-hidden='true']");
            };
            const referencedName = (node) => {
                const ids = (node.getAttribute("aria-labelledby") || "")
                    .split(/\\s+/).filter(Boolean);
                return ids.map((id) => document.getElementById(id))
                    .filter(Boolean).map(textOf).join(" ").trim();
            };
            const accessibleName = (node) => {
                const labels = node.labels
                    ? Array.from(node.labels).map(textOf).join(" ").trim()
                    : "";
                const imageAlt = Array.from(node.querySelectorAll("img[alt]"))
                    .map((image) => image.getAttribute("alt") || "")
                    .filter(Boolean).join(" ").trim();
                const svgTitle = Array.from(node.querySelectorAll("svg title"))
                    .map(textOf).filter(Boolean).join(" ").trim();
                const value = node instanceof HTMLInputElement &&
                    ["button", "submit", "reset"].includes(node.type)
                    ? (node.value || node.type) : "";
                return [
                    node.getAttribute("aria-label") || "",
                    referencedName(node),
                    labels,
                    imageAlt,
                    svgTitle,
                    textOf(node),
                    value,
                    node.getAttribute("title") || ""
                ].find((candidate) => candidate.trim()) || "";
            };
            const ids = Array.from(document.querySelectorAll("[id]"))
                .map((node) => node.id);
            const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
            const controls = Array.from(document.querySelectorAll(
                "a[href], button, input:not([type='hidden']), select, textarea, " +
                "[role='button'], [role='link'], [role='tab'], summary"
            )).filter(isVisible);
            const unnamed = controls.filter((node) => !accessibleName(node))
                .map((node) => node.outerHTML.slice(0, 200));
            const missingImageAlt = Array.from(document.images)
                .filter((image) => !image.hasAttribute("alt"))
                .map((image) => image.currentSrc || image.src);
            const blankLinksWithoutNoopener = Array.from(
                document.querySelectorAll("a[target='_blank']")
            ).filter((link) => !/(^|\\s)noopener(\\s|$)/i.test(link.rel))
                .map((link) => link.href);
            const positiveTabindex = Array.from(document.querySelectorAll("[tabindex]"))
                .filter((node) => Number(node.getAttribute("tabindex")) > 0)
                .map((node) => node.outerHTML.slice(0, 200));
            const missingLanguage = !document.documentElement.getAttribute("lang");
            const mainLandmarks = document.querySelectorAll("main").length;
            return {
                missingImageAlt,
                unnamedControls: unnamed,
                duplicateIds: [...new Set(duplicates)],
                blankLinksWithoutNoopener,
                positiveTabindex,
                missingLanguage,
                mainLandmarks: mainLandmarks === 1 ? [] : [mainLandmarks]
            };
        }""")
        for check, failures in accessibility.items():
            assert not failures, f"{route} accessibility audit failed for {check}: {failures}"
        visual_audit = audit_visual_accessibility(page, route)
        responsiveViewports = (320, 390, 650, 768)
        mobileOverflow = []


        for href in page.locator("a[href]").evaluate_all("(nodes) => nodes.map(node => node.href)"):
            target = urlsplit(href)
            if target.netloc and target.netloc != base.netloc:
                continue
            if target.path.lower().endswith(".html"):
                local_html_links.add(target.path)
            if target.fragment and (not target.netloc or target.netloc == base.netloc):
                target_path = target.path or route
                if target_path.endswith("/"):
                    target_path += "index.html"
                local_html_fragments.add((target_path, unquote(target.fragment)))

        asset_urls = page.evaluate("""() => Array.from(document.querySelectorAll(
            "img[src], script[src], source[src], video[poster], " +
            "link[rel='stylesheet'], link[rel='icon'], link[rel='apple-touch-icon'], link[rel='manifest']"
        )).map((node) => node.src || node.href || node.poster).filter(Boolean)""")
        for asset_url in asset_urls:
            target = urlsplit(asset_url)
            if target.scheme not in ("http", "https"):
                continue
            if target.netloc and target.netloc != base.netloc:
                continue
            local_assets.add(asset_url)


        if file_path.as_posix() == "documentation/sa-system-map.html":
            page.screenshot(path=str(OUTPUT_DIR / "documentation-system-map.png"), full_page=True)
        elif file_path.as_posix() == "products/symbiotyc-cloud.html":
            page.screenshot(path=str(OUTPUT_DIR / "product-symbiotyc-cloud.png"), full_page=True)

        # Test narrow mobile and tablet layouts on every public route.
        responsiveViewports = (320, 390, 650, 768)
        mobileOverflow = []
        for width in responsiveViewports:
            page.set_viewport_size({"width": width, "height": 844})
            page.wait_for_timeout(80)
            layout = page.evaluate("""() => ({
                viewport: window.innerWidth,
                document: document.documentElement.scrollWidth,
                body: document.body.scrollWidth,
                header: document.querySelector("header")?.scrollWidth || 0,
                main: document.querySelector("main")?.scrollWidth || 0,
                overflowingElements: Array.from(document.body.querySelectorAll("*")).map((node) => {
                    const rect = node.getBoundingClientRect();
                    return {
                        tag: node.tagName.toLowerCase(),
                        id: node.id,
                        className: typeof node.className === "string" ? node.className : "",
                        left: Number(rect.left.toFixed(1)),
                        right: Number(rect.right.toFixed(1)),
                        width: Number(rect.width.toFixed(1)),
                        scrollWidth: node.scrollWidth,
                        clientWidth: node.clientWidth,
                        text: (node.innerText || "").trim().slice(0, 70)
                    };
                }).filter((node) => node.right > innerWidth + 1 || node.left < -1 ||
                    (node.scrollWidth > node.clientWidth + 1 && node.width > 0))
                    .sort((a, b) => b.right - a.right).slice(0, 16)
            })""")
            if layout["document"] > width or layout["body"] > width:
                mobileOverflow.append({"width": width, "layout": layout})
        assert not mobileOverflow, f"{route} has horizontal overflow: {mobileOverflow}"
        page.set_viewport_size({"width": 1440, "height": 1000})

    broken_links: list[str] = []
    for target in sorted(local_html_links):
        response = page.request.get(f"{base.scheme}://{base.netloc}{target}", timeout=10000)
        if response.status != 200:
            broken_links.append(f"{target} -> HTTP {response.status}")

    assert not broken_links, "Broken internal HTML links:\\n" + "\\n".join(broken_links)

    broken_assets: list[str] = []
    for target in sorted(local_assets):
        response = page.request.get(target, timeout=10000)
        if response.status != 200:
            broken_assets.append(f"{target} -> HTTP {response.status}")

    assert not broken_assets, "Broken local assets:\\n" + "\\n".join(broken_assets)

    broken_fragments: list[str] = []
    for target_path, fragment in sorted(local_html_fragments):
        if fragment not in anchor_ids_by_path.get(target_path, set()):
            broken_fragments.append(f"{target_path}#{fragment}")

    assert not broken_fragments, "Broken internal anchor links:\\n" + "\\n".join(broken_fragments)
    print(
        f"Audited {len(html_pages)} HTML pages, {len(local_html_links)} internal HTML links "
        f"and {len(local_assets)} local assets."
    )


def expect_mobile_navigation(page, route: str, click_first_link: bool = False) -> None:
    """Verify the mobile menu can open, close with Escape and return focus."""
    page.set_viewport_size({"width": 390, "height": 844})
    visit(page, route)
    toggle = page.locator("header .mobile-nav-toggle")
    navigation = page.locator("header nav.nav")
    assert toggle.count() == 1, f"{route} must expose one mobile navigation toggle"
    assert toggle.is_visible(), f"{route} mobile navigation toggle must be visible"
    assert navigation.count() == 1, f"{route} must expose its primary navigation"
    assert not navigation.is_visible(), f"{route} mobile navigation starts collapsed"
    assert toggle.get_attribute("aria-expanded") == "false"

    toggle.click()
    assert toggle.get_attribute("aria-expanded") == "true", f"{route} menu should report expanded"
    assert navigation.is_visible(), f"{route} menu should reveal its navigation links"
    assert navigation.locator("a:visible").count() >= 3, f"{route} menu must preserve all navigation routes"

    page.keyboard.press("Escape")
    assert toggle.get_attribute("aria-expanded") == "false", f"{route} Escape should collapse the menu"
    assert not navigation.is_visible(), f"{route} Escape should hide the menu"
    assert page.evaluate("document.activeElement?.matches('.mobile-nav-toggle')"), (
        f"{route} Escape should return focus to the menu toggle"
    )

    toggle.click()
    if click_first_link:
        navigation.locator("a:visible").first.click()
        page.wait_for_timeout(80)
        assert not page.locator("body").evaluate("(node) => node.classList.contains('mobile-nav-open')"), (
            f"{route} selecting a route should close the mobile menu"
        )
    else:
        page.keyboard.press("Escape")
        assert toggle.get_attribute("aria-expanded") == "false"


def expect_browser_session_admission(page) -> None:
    """Exercise the Cloud Runners UI with a mocked, fail-closed Broker response."""
    requests = []
    post_attempt = 0
    allowed_origin = BASE_URL

    def broker_mock(route):
        request = route.request
        method = request.method
        headers = {
            "access-control-allow-origin": allowed_origin,
            "access-control-allow-credentials": "true",
            "access-control-allow-methods": "GET, POST, OPTIONS",
            "access-control-allow-headers": "content-type",
            "vary": "Origin",
            "content-type": "application/json",
        }
        if method == "OPTIONS":
            route.fulfill(status=204, headers=headers, body="")
            return
        if method == "GET":
            requests.append({"method": method})
            route.fulfill(status=200, headers=headers, body=json.dumps({"ok": True, "authenticated": True}))
            return
        if method == "POST":
            nonlocal post_attempt
            payload = json.loads(request.post_data or "{}")
            requests.append({"method": method, "body": payload})
            post_attempt += 1
            if post_attempt == 1:
                session = {
                    "id": "b8d24a5d-1f91-4a5b-9a1b-c4ed9fdb68de",
                    "status": "queued",
                    "createdAt": "2027-01-02T08:45:00.000Z",
                    "expiresAt": "2027-01-02T09:15:00.000Z",
                    "startedAt": None,
                    "stoppedAt": None,
                    "workflowRunId": None,
                    "lastHeartbeatAt": None,
                }
                route.fulfill(status=201, headers=headers, body=json.dumps({
                    "ok": True, "session": session, "reused": False,
                }))
                return
            route.fulfill(status=503, headers=headers, body=json.dumps({"ok": False, "error": "session_creation_disabled"}))
            return
        route.fulfill(status=405, headers=headers, body=json.dumps({"ok": False, "error": "method_not_allowed"}))

    page.route("https://api.symbiotyc.net/v1/browser-sessions", broker_mock)
    try:
        visit(page, "/products/cloud-runners.html")
        language = page.locator("#site-language")
        assert language.count() == 1, "Cloud Runners should include the language selector"
        if language.input_value() != "en":
            language.select_option("en")
            page.wait_for_function("() => document.documentElement.lang === 'en'")

        login = page.locator("#browser-session-login")
        assert login.get_attribute("href") == "https://api.symbiotyc.net/v1/browser-sessions"
        assert login.get_attribute("target") == "_blank"
        assert login.get_attribute("rel") == "noopener noreferrer"
        create = page.locator("#browser-session-create")
        assert create.is_disabled(), "Session creation must stay disabled until Access is verified"
        assert not page.locator("#browser-session-result").is_visible(), "No session result should exist initially"

        page.locator("#browser-session-verify").click()
        page.wait_for_function("""() => document.querySelector('#browser-session-status')?.textContent.includes('Access verified.')""")
        assert not create.is_disabled(), "A verified Access identity should unlock the request control"

        page.locator("#browser-session-ttl").select_option("1800")
        create.click()
        page.wait_for_function("""() => document.querySelector('#browser-session-status')?.textContent.includes('Session request accepted.')""")
        result = page.locator("#browser-session-result")
        assert result.is_visible(), "A valid Worker session record should render its expiry"
        assert page.locator("#browser-session-expires").get_attribute("datetime") == "2027-01-02T09:15:00.000Z"

        create.click()
        page.wait_for_function("""() => document.querySelector('#browser-session-status')?.textContent.includes('Session creation is still disabled.')""")
        assert create.is_disabled(), "A 503 admission gate must close the create action"
        assert not result.is_visible(), "A 503 must never render a created session"
        assert [item["method"] for item in requests] == ["GET", "POST", "POST"]
        for item in requests[1:]:
            payload = item["body"]
            assert payload["ttlSeconds"] == 1800, f"Selected TTL was not submitted: {payload}"
            assert len(payload["idempotencyKey"]) == 36, f"Missing UUID idempotency key: {payload}"
        page.screenshot(path=str(OUTPUT_DIR / "cloud-runners-session-admission.png"), full_page=True)
    finally:
        page.unroute("https://api.symbiotyc.net/v1/browser-sessions", broker_mock)


def main() -> None:
    runtime_errors: list[str] = []

    with sync_playwright() as playwright:
        launch_options = {"headless": True}
        browser_executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE", "").strip()
        if browser_executable:
            executable_path = Path(browser_executable).expanduser()
            if not executable_path.is_file():
                raise FileNotFoundError(f"PLAYWRIGHT_CHROMIUM_EXECUTABLE does not exist: {executable_path}")
            launch_options["executable_path"] = str(executable_path)
        browser = playwright.chromium.launch(**launch_options)
        performance_pages = [
            audit_page_performance(browser, route) for route in PERFORMANCE_ROUTES
        ]
        performance_report = {
            "measurement": "Local Chromium mobile lab; not CrUX field data.",
            "fieldCruxAvailable": False,
            "viewport": {"width": 390, "height": 844},
            "coreWebVitalsGoodThresholds": {
                "largestContentfulPaintMs": 2500,
                "interactionToNextPaintMs": 200,
                "cumulativeLayoutShift": 0.1
            },
            "note": "Event Timing is collected from automated browser interactions. It is not field INP or a CrUX p75 result.",
            "performance_pages": performance_pages,
            "passedTransferBudgets": True,
            "allEnglishLoadsSkippedTranslationRequests": all(
                not item["translationRequests"] for item in performance_pages
            )
        }
        (OUTPUT_DIR / "performance-report.json").write_text(
            json.dumps(performance_report, indent=2, ensure_ascii=False) + chr(10),
            encoding="utf-8"
        )
        print(
            "Performance lab passed: "
            + str(len(performance_pages))
            + " mobile routes; "
            + str(sum(item["totalTransferBytes"] for item in performance_pages))
            + " total transferred bytes."
        )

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
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement?.classList.contains('skip-link')"), (
            "The first keyboard stop should be the skip-to-content link"
        )
        assert page.locator(".skip-link").evaluate("(node) => getComputedStyle(node).top") == "12px", (
            "The skip link should become visible when focused"
        )
        page.keyboard.press("Enter")
        assert page.evaluate("document.activeElement?.id === 'main-content'"), (
            "Activating the skip link should move focus to the main landmark"
        )
        cards = expect_featured_projects(page)
        background = page.locator("body").evaluate("(node) => getComputedStyle(node).backgroundColor")
        assert background == "rgb(8, 8, 8)", f"Expected dark body background, got {background}"
        columns = page.locator("#featured-project-grid").evaluate(
            "(node) => getComputedStyle(node).gridTemplateColumns"
        )
        assert len(columns.split()) == 5, f"Expected five desktop columns, got {columns}"
        hero_image = page.locator(".hero-artwork")
        image_state = hero_image.evaluate(
            "(image) => ({complete: image.complete, width: image.naturalWidth, height: image.naturalHeight})"
        )
        assert image_state["complete"] and image_state["width"] > 0 and image_state["height"] > 0, (
            f"Homepage hero illustration did not load: {image_state}"
        )
        overlay_background = page.locator(".hero-art-panel").evaluate(
            "(panel) => getComputedStyle(panel, '::after').backgroundColor"
        )
        assert overlay_background == "rgba(0, 0, 0, 0)", (
            f"Hero frame overlay must remain transparent, got {overlay_background}"
        )
        page.evaluate("window.scrollTo(0, 0)")
        page.screenshot(path=str(OUTPUT_DIR / "homepage-desktop.png"), full_page=True)

        page.keyboard.press("Tab")
        focus_state = page.evaluate("""() => ({
            visible: document.activeElement.matches(":focus-visible"),
            outline: getComputedStyle(document.activeElement).outlineStyle,
            target: document.activeElement.tagName
        })""")
        assert focus_state["visible"] and focus_state["outline"] != "none", (
            f"Keyboard focus indicator must be visible: {focus_state}"
        )

        cards.first.locator("summary").click()
        assert cards.first.get_attribute("open") is not None, "Project details should open"

        # Language selector persists its choice across route changes.
        language = page.locator("#site-language")
        assert language.count() == 1, "Language selector should be present"
        language.select_option("uk")
        page.wait_for_function("""() =>
            document.documentElement.lang === "uk" &&
            document.querySelector(".skip-link")?.textContent.trim() === "Перейти до основного вмісту" &&
            document.querySelector("nav[aria-label='Головне меню']")
        """)
        assert page.locator(".skip-link").inner_text() == "Перейти до основного вмісту", (
            "Skip navigation must be translated with the selected locale"
        )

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
        not_found_language = page.locator("#site-language")
        assert not_found_language.count() == 1, "404 page should include the language selector"
        page.wait_for_function(
            "() => document.documentElement.lang === 'uk' && document.querySelector('.not-found-page h1')?.textContent.trim() === 'Цієї сторінки немає.'"
        )
        not_found_language.select_option("en")
        page.wait_for_function(
            "() => document.documentElement.lang === 'en' && document.querySelector('.not-found-page h1')?.textContent.trim() === \"That page isn't here.\""
        )
        not_found_language.select_option("ru")
        page.wait_for_function(
            "() => document.documentElement.lang === 'ru' && document.querySelector('.not-found-page h1')?.textContent.trim() === 'Такой страницы здесь нет.'"
        )
        page.screenshot(path=str(OUTPUT_DIR / "not-found.png"), full_page=True)

        # Audit every product, documentation and company page before deployment.
        audit_all_public_pages(page, runtime_errors)

        # Cloud Runners auth and admission flow uses a mocked Broker; no live session is requested.
        expect_browser_session_admission(page)

        # Representative product and documentation pages must also fit mobile screens.
        page.set_viewport_size({"width": 390, "height": 844})
        for route in ("/products/symbiotyc-cloud.html", "/documentation/sa-system-map.html"):
            visit(page, route)
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, f"{route} should not scroll horizontally at 390px"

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

        expect_mobile_navigation(page, "/index.html", click_first_link=True)
        expect_mobile_navigation(page, "/products/spine-animator.html")
        expect_mobile_navigation(page, "/documentation/sa-system-map.html")
        expect_mobile_navigation(page, "/404.html")

        if runtime_errors:
            raise AssertionError("Browser JavaScript errors:\n" + "\n".join(runtime_errors))

        print("Browser smoke checks passed: homepage, featured projects, locale persistence,")
        print("company filter, search, pagination, product page, 404 and mobile layout.")
        browser.close()


if __name__ == "__main__":
    main()
