"""Exercise the actual download link, independent of Chromium's print API."""
import os
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width in [360, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 800},
                                is_mobile=width < 600, has_touch=width < 600,
                                reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("window.print=()=>{throw Error('Unexpected print dialog')}")
        page.goto("http://127.0.0.1:8765")
        def click(action):
            button = page.locator(f'[data-a="{action}"]:visible').first
            if width < 600:
                button.tap()
            else:
                button.click()

        def download():
            with page.expect_download() as event:
                click("download")
            assert event.value.suggested_filename.endswith(".pdf")
            doc = fitz.open(event.value.path(), filetype="pdf")
            for sheet in doc:
                assert len(sheet.get_images()) == 1
                artwork = sheet.get_image_info()[0]["bbox"]
                assert artwork[0] >= 27 and artwork[2] <= 569
                assert artwork[1] >= 31 and artwork[3] <= 802
                assert abs(sheet.rect.width - 595) < 1
                assert "UNIQUE EXAM TRICKS" in sheet.get_text()
                pix = sheet.get_pixmap(clip=fitz.Rect(0, 0, 595, 810))
                assert pix.color_topusage()[0] < 0.999
            return len(doc)

        click("lang1" if width < 600 else "lang0")
        click("nav1")
        page.fill("#find", "zzzz")
        assert page.locator(".entry").count() == 0
        page.fill("#find", "कूलॉम" if width < 600 else "coulomb")
        click("pack0")
        click("star0")
        page.reload()
        click("pack0")
        click("saved")
        assert page.locator(".document article").count() == 1
        assert download() == 1
        click("saved")
        for i in range(5):
            click(f"tab{i}")
            download()
        click("answer0")
        click("answer0")
        click("retry")
        assert "1" in page.locator(".document").inner_text()
        click("answer1")
        assert "1/1" in page.locator(".document").inner_text()
        download()
        page.evaluate(r"""() => {
          const key="uet-demo-2", d=JSON.parse(localStorage.getItem(key));
          const pack=d.packs[0];
          pack.sections=Array.from({length:12},(_,i)=>({...pack.sections[i%2],detail:pack.sections[i%2].detail.slice(0,215)}));
          localStorage.setItem(key,JSON.stringify(d));
        }""")
        page.reload()
        click("pack0")
        count=download()
        print(width,"12 topics",count,"pages")
        assert 1 <= count <= 2, count
        page.evaluate(r"""() => {
          const key="uet-demo-2", d=JSON.parse(localStorage.getItem(key));
          const s=d.packs[0].sections[0];
          s.detail = ('$$x=\\frac{a}{b}$$\n'+s.detail+'\n').repeat(18);
          localStorage.setItem(key,JSON.stringify(d));
        }""")
        page.reload()
        click("pack0")
        page.wait_for_selector(".document .katex")
        assert download() >= 3
        assert not errors, errors
        page.close()
        print(width, "download, library, bookmarks and retry passed")

