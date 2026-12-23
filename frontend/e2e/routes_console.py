import sys as _s
_s.stdout.reconfigure(encoding="utf-8", errors="replace")
"""Loads every route in a real browser and fails on any console error, uncaught exception, failed request or empty page.

Usage:  python e2e/routes_console.py [base_url] [width]
Needs:  pip install playwright, and Google Chrome (or set CHROME to a Chromium executable).
The data service must be reachable under <base_url>/api (the dev server and `vite preview` forward it).
"""
import os
import sys

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173").rstrip("/")
WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 1280
CHROME = os.environ.get("CHROME", r"C:\Program Files\Google\Chrome\Application\chrome.exe")
ROUTES = ["/", "/search", "/search?q=P38116", "/browse", "/protein/P38116", "/site/P38116/136", "/checker", "/how-to-use",
          "/statistics", "/links", "/contact", "/no-such-page"]
# The tests must not depend on a request that the data service refuses on purpose (404 for an unknown site).
problems = []
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None)
    pg = br.new_context(viewport={"width": WIDTH, "height": 900}).new_page()
    cur = {"r": ""}
    # Web fonts come from Google Fonts; answer them locally so that a network problem of the test machine is not reported as a site fault.
    pg.route("**/fonts.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="text/css", body=""))
    pg.route("**/fonts.gstatic.com/**", lambda route: route.fulfill(status=200, body=""))
    pg.on("console", lambda m: problems.append((cur["r"], "console." + m.type, m.text)) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: problems.append((cur["r"], "exception", str(e))))
    pg.on("requestfailed", lambda r: problems.append((cur["r"], "request failed", r.url)) if "ERR_ABORTED" not in (r.failure or "") else None)
    for r in ROUTES:
        cur["r"] = r
        pg.goto(BASE + r)
        pg.wait_for_timeout(1800)
        if r.startswith("/checker"):
            pg.get_by_text("Load an example").click()
            pg.wait_for_timeout(1500)
            pg.get_by_role("button", name="Check sites").click()
            pg.wait_for_timeout(1500)
        text = pg.inner_text("body")
        if len(text.strip()) < 200 or pg.locator("#root > *").count() == 0:
            problems.append((r, "empty page", text[:80]))
        print(f"{r:24s} ok, {len(text)} characters")
    br.close()
if problems:
    print("\nPROBLEMS")
    for r, k, m in problems:
        print(f"  {r}: {k}: {m[:300]}")
    sys.exit(1)
print("\nno console error, no exception, no failed request on", len(ROUTES), "routes")
