"""Run with a local demo server and Playwright WebKit and Chromium installed."""
import os
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    for engine, device in [(pw.chromium, "Pixel 7"), (pw.webkit, "iPhone 13")]:
        options = {"executable_path": os.getenv("CHROMIUM_PATH")} if engine == pw.chromium else {}
        browser = engine.launch(**options)
        page = browser.new_page(**pw.devices[device])
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.add_init_script("window.print = () => {throw Error('Unexpected print')}")
        page.goto("http://127.0.0.1:8765")

        def tap(action):
            page.locator(f'[data-a="{action}"]:visible').first.tap(timeout=10000)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

        tap("lang0")
        page.evaluate(r"""() => {
          const key = "uet-demo-2";
          const data = JSON.parse(localStorage.getItem(key));
          data.history = [{role:"tutor",text:String.raw`K = $\\frac{1}{2} \\times 4 \\times 25 = 50 \\text{ J}$ `}];
          localStorage.setItem(key, JSON.stringify(data));
        }""")
        page.reload()
        tap("nav4")
        page.locator("#chatlog .mfrac").wait_for()
        assert "×" in page.locator("#chatlog .katex-html").text_content()
        tap("nav0")
        tap("review")
        tap("type")
        assert page.locator(".large-type").count() == 1
        page.locator(".recall summary").tap()
        tap("rate0")
        page.locator(".recall summary").tap()
        tap("rate1")
        page.reload()
        page.get_by_text("All caught up").wait_for()
        tap("lang1")
        tap("pack0")
        assert page.locator(".large-type").count() == 1
        with page.expect_download() as event:
            tap("download")
        with fitz.open(event.value.path(), filetype="pdf") as pdf:
            assert len(pdf) == 1 and pdf[0].get_images()
        tap("nav0")
        assert page.locator('[data-a="review"]').count() == 0
        tap("menu")
        tap("timer")
        tap("reset")
        assert page.locator("#time").inner_text() == "25:00"
        assert not errors, errors
        print(device, engine.name, "touch review, reading preferences, Hindi PDF and timer passed", flush=True)
        browser.close()
