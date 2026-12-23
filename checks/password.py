"""Use a mock Supabase URL and simulated accounts only. See README for build commands."""
import os
import time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width":375,"height":810},reduced_motion="reduce")
    page.set_default_timeout(7000)
    account = {"id":"student","email":"student@example.org","user_metadata":{}}
    calls = []
    errors = []
    page.on("pageerror",lambda err:errors.append(str(err)))

    def respond(route):
        path = urlparse(route.request.url).path.rsplit("/",1)[-1]
        calls.append(path)
        if path in ("otp", "signup") and calls.count(path)==1:
            return route.fulfill(status=500,json={"code":"unexpected_failure","message":"SMTP error sending confirmation email"})
        if path == "settings":
            return route.fulfill(json={"external":{"google":False}})
        if path == "token":
            if route.request.post_data_json["password"] != "synthetic test only":
                return route.fulfill(status=400,headers={"x-supabase-api-version":"2024-01-01","access-control-expose-headers":"x-supabase-api-version"},json={"error_code":"invalid_credentials","code":"invalid_credentials","message":"Invalid login credentials"})
            return route.fulfill(json={"user":account,"access_token":"mock","refresh_token":"mock","expires_in":3600,"expires_at":int(time.time())+3600,"token_type":"bearer"})
        if path == "workspaces":
            return route.fulfill(json=[])
        if path == "otp":
            assert route.request.post_data_json["create_user"] is False
        return route.fulfill(json=account)

    page.route("https://example.supabase.co/**",respond)
    page.goto("http://127.0.0.1:8765")
    def click(action):
        page.locator(('dialog ' if page.locator('dialog[open]').count() else '')+'[data-a="'+action+'"]').first.click()
    def field(name,text):
        page.locator('dialog [name="'+name+'"]').fill(text)
    def submit():
        page.locator("dialog form button").click()
    click("login")
    field("email",account["email"])
    toggle = page.get_by_label("Show password",exact=True)
    toggle.check()
    assert page.locator('dialog [name="password"]').get_attribute('type')=="text"
    toggle.uncheck()
    assert page.locator('dialog [name="password"]').get_attribute('type')=="password"
    field("password","wrong")
    submit()
    page.get_by_text("Check your email and password.",exact=False).wait_for()
    click("signup")
    field("password","synthetic test only")
    field("confirm","synthetic mismatch")
    submit()
    page.get_by_text("The passwords do not match.").wait_for()
    assert "signup" not in calls
    field("confirm","synthetic test only")
    submit()
    page.get_by_role("alert").filter(has_text="We couldn’t send your email.").wait_for()
    assert not page.get_by_text("Check your inbox").is_visible()
    submit()
    page.get_by_text("Check your inbox").wait_for()
    click("login")
    click("magic")
    field("email",account["email"])
    submit()
    page.get_by_role("alert").filter(has_text="We couldn’t send your email.").wait_for()
    assert not page.get_by_text("Check your inbox").is_visible()
    submit()
    page.get_by_text("Check your inbox").wait_for()
    click("login")
    field("email",account["email"])
    field("password","synthetic test only")
    submit()
    page.get_by_text("Personal study plan").wait_for()
    click("close")
    click("menu")
    click("password")
    field("password","another synthetic value")
    field("confirm","another synthetic value")
    submit()
    page.get_by_text("Password saved.",exact=False).wait_for()
    # A signed-in user returning from the recovery redirect sees the password
    # form even if they haven't created their study plan yet.
    page.goto("http://127.0.0.1:8765/?test=recovery#type=recovery")
    page.locator("form#password").wait_for()
    assert not page.locator("form#profile").is_visible()
    assert not errors,errors
    assert calls.count("token")==2 and all(p in calls for p in ["signup","otp","user","workspaces"]),calls
    page.unroute_all(behavior="wait")
    browser.close()
    print("Password login, invalid login, sign-up, mismatch, magic link and password update passed")
