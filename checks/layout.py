"""Responsive stress test. Run against a demo server in a clean browser context."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH"),
        ignore_default_args=["--hide-scrollbars"],
    )
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto("http://127.0.0.1:8765")
    page.wait_for_selector("h1")

    def click(action):
        scope = page.locator("dialog") if page.locator("dialog[open]").count() else page
        scope.locator(f'[data-a="{action}"]:visible').first.click()

    def nav(index):
        if width <= 960 and height <= 500:
            click("menu")
        click(f"nav{index}")

    def check(view):
        issues = page.evaluate("""() => {
          const issues = [];
          for (const el of document.querySelectorAll(
            'html,main,aside,dialog,button,header,.panel,.row,.tabs,.quick,.bars,.heroform,.tools,.document p,#chatlog p,#chat'
          )) {
            if (!el.clientWidth) continue;
            const key = el.dataset.a || el.className || el.tagName;
            if (el.scrollWidth > el.clientWidth + 2) issues.push(key + ' overflow');
            if (el.matches('.focus button,#chat button,.dock button,.quick button,aside button,.welcome button')) {
              for (const node of el.childNodes) {
                if (node.nodeType !== 3 || !node.textContent.trim()) continue;
                const range = document.createRange();
                range.selectNodeContents(node);
                if (range.getClientRects().length > 1) issues.push(key + ' wraps');
              }
            }
          }
          return issues;
        }""")
        assert not issues, (width, view, issues)

    click("lang0")
    page.evaluate("""() => {
      const key = 'uet-demo-2', data = JSON.parse(localStorage.getItem(key));
      const pack = data.packs[0];
      pack.title = 'MechanicsNotes'.repeat(9);
      pack.sections[0].topic = pack.title;
      pack.sections[0].detail += ' $' + 'x'.repeat(150) + '$';
      pack.quiz[0].options[0] = 'Example'.repeat(30);
      data.tasks.forEach(t => {t.topic = pack.title; t.minutes = 120});
      data.profile.exam = pack.title;
      data.scores = [{title:pack.title,date:pack.date,score:2,total:4,missed:[pack.title]}];
      data.history = [{role:'tutor',text:pack.sections[0].detail}];
      localStorage.setItem(key, JSON.stringify(data));
    }""")
    page.reload()
    page.wait_for_selector("h1")
    page.evaluate("document.fonts.ready")

    for width, height in [(320,630), (375,740), (393,800), (430,932), (740,390),
                          (768,1024), (960,540), (961,720), (1024,640),
                          (1152,810), (1440,880), (1920,980)]:
        page.set_viewport_size(dict(width=width, height=height))
        check("home")
        click("pdf")
        check("upload")
        click("video")
        click("login")
        check("login")
        if page.locator("#email").count():
            click("signup")
            check("signup")
            click("login")
            click("magic")
            check("email link")
        click("close")
        if width <= 960:
            click("menu")
            check("drawer")
            assert page.evaluate("getComputedStyle(document.documentElement).overflowY === 'hidden'")
            page.keyboard.press("Escape")
            assert not page.locator("aside").is_visible()
            click("menu")
        click("settings")
        check("settings")
        page.locator("#profile button").scroll_into_view_if_needed()
        assert page.evaluate("""() => document.querySelector('#profile button')
             .getBoundingClientRect().bottom <= document.querySelector('dialog').getBoundingClientRect().bottom + 1""")
        click("close")
        click("quick1")
        check("picker")
        click("close")
        for index in [2, 3, 4, 1]:
            nav(index)
            if index == 4:
                page.wait_for_selector("#chatlog .katex")
            check(f"page {index}")
        click("pack0")
        for index in range(5):
            click(f"tab{index}")
            if index == 0:
                page.wait_for_selector(".document .katex")
            if index == 3:
                page.locator("summary").click()
            check(f"reader tab {index}")
        click("answer1")
        click("answer0")
        check("results")
        nav(0)
        print(width, "passed", flush=True)
    assert not errors, errors
    browser.close()
