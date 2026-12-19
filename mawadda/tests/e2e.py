"""End-to-end smoke test (needs: pip install playwright && playwright install chromium).
Run:  python3 tests/e2e.py
"""
import subprocess, time, sys, json, os, signal
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(__file__), "..", "www")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "--directory", ROOT],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:8765/index.html"
ok = []
def check(cond, msg):
    ok.append(bool(cond)); print(("PASS " if cond else "FAIL ") + msg)

def S(page, expr): return page.evaluate(f"import('/js/app.js').then(m => {{ const App = m.App; return ({expr}); }})")

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 800}, reduced_motion="reduce", locale="en-US")
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL); page.wait_for_selector(".brand")

        check(page.inner_text(".brand") == "Mawadda", "boots in English with brand")
        check(page.get_attribute("html", "dir") == "ltr", "LTR by default")
        check("Tap Spin" in page.inner_text("#stage"), "picker shows empty state before first spin")

        # --- spin
        pool_n = S(page, "App.manifest.positions.filter(p => p.category !== 'car').length")
        page.click("[data-action=spin]"); page.wait_for_selector(".pickname h2")
        check(page.query_selector("#stage.blurred") is not None, "image is blurred until tapped")
        page.click("#stage"); check(page.query_selector("#stage.blurred") is None, "tap reveals")
        page.click("#stage"); check(page.query_selector("#stage.blurred") is not None, "tap again re-blurs")

        # --- a full round has no repeats
        seen = [S(page, "App.P.currentId")]
        for _ in range(pool_n - 1):
            page.click("[data-action=spin]"); page.wait_for_function("!window.__x || true")
            seen.append(S(page, "App.P.currentId"))
        check(len(seen) == pool_n and len(set(seen)) == pool_n, f"one full round of {pool_n} picks has no repeats")
        check("In a Car" not in " ".join(seen) and not any(s.startswith("car--") for s in seen), "disabled car category never picked")

        # --- back
        before = S(page, "App.P.currentId"); page.click("[data-action=back]")
        check(S(page, "App.P.currentId") == seen[-2] and before == seen[-1], "Back returns to the previous pick")

        # --- favorite persists across reload
        cur = S(page, "App.P.currentId"); page.click(".pickname [data-action=fav]")
        page.reload(); page.wait_for_selector(".brand")
        check(cur in S(page, "App.state.favorites"), "favorite persisted after reload")

        # --- hide current, then restore from library
        page.click("[data-action=spin]"); page.wait_for_selector(".pickname h2")
        hid = S(page, "App.P.currentId"); page.click("[data-action=hide-current]"); page.wait_for_selector(".toast")
        check(hid in S(page, "App.state.hidden") and S(page, "App.P.currentId") != hid, "hide removes it and moves on")
        page.click("[data-view=library]"); page.click("[data-cat=hidden]")
        check(page.locator(".tile").count() == 1, "hidden list shows exactly the hidden item")
        page.click(".tile"); page.click("[data-action=d-hide]"); page.go_back()
        check(page.query_selector(".overlay") is None, "Android back button closes the detail sheet")
        check(hid not in S(page, "App.state.hidden"), "restore works")

        # --- library search + categories
        page.click("[data-cat=all]"); page.fill("#search", "butterfly")
        check(page.locator(".tile").count() == 10, "search 'butterfly' -> 10")
        page.fill("#search", "")
        page.click("[data-cat=fav]"); check(page.locator(".tile").count() == 1, "favorites tab shows 1")

        # --- detail prev/next + animation toggle
        page.click("[data-cat=lotus]"); page.click(".tile >> nth=0")
        n_lotus = S(page, "App.manifest.positions.filter(p => p.category === 'lotus').length")
        for _ in range(n_lotus - 1): page.click("[data-action=d-next]")
        check(page.is_disabled("[data-action=d-next]"), "detail next disabled on last item")
        page.go_back()

        # --- filters (video only)
        page.click("[data-view=picker]"); page.click("[data-action=filters]"); page.click("[data-action=f-video]")
        check(S(page, "App.state.filters.videoOnly"), "video-only filter on")
        page.click(".overlay .btn.primary")
        check("80" in page.inner_text(".hint"), "pool shrinks to the 80 animated positions")
        page.click("[data-action=filters]"); page.click("[data-action=f-video]"); page.click(".overlay .btn.primary")

        # --- settings: enable car category
        page.click("[data-view=settings]")
        page.click("[data-action=toggle-cat][data-id=car]")
        page.click("[data-view=library]"); page.click("[data-cat=car]")
        check(page.locator(".tile").count() == 12, "enabling 'In a Car' in settings makes its 12 items appear")
        page.click("[data-view=settings]"); page.click("[data-action=toggle-cat][data-id=car]")

        # --- Arabic / RTL
        page.click("[data-action=lang][data-lang=ar]")
        check(page.get_attribute("html", "dir") == "rtl" and page.get_attribute("html", "lang") == "ar", "Arabic switches page to RTL")
        check(page.inner_text(".brand") == "مودة", "Arabic brand shown")
        page.screenshot(path="/tmp/settings_ar.png")
        page.click("[data-view=library]"); page.fill("#search", "الفراشة")
        check(page.locator(".tile").count() == 10, "Arabic search 'الفراشة' -> 10")
        check("الفراشة" in page.inner_text(".tile >> nth=0"), "tile names are Arabic")
        page.reload(); page.wait_for_selector(".brand")
        check(page.get_attribute("html", "dir") == "rtl", "language choice persists after reload")

        # --- overflow check on both languages
        for lang in ("ar", "en"):
            page.click(f"[data-view=settings]"); page.click(f"[data-action=lang][data-lang={lang}]")
            for v in ("picker", "library", "settings"):
                page.click(f"[data-view={v}]")
                w = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
                check(w, f"no horizontal overflow: {v}/{lang}")
        check(not errors, f"no console errors {errors[:3]}")
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)

print(f"\n{sum(ok)}/{len(ok)} checks passed")
sys.exit(0 if all(ok) else 1)
