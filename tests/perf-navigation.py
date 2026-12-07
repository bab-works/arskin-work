"""Session/history regression with local fixtures. Point ARSKIN_TEST_URL at the branch checkout."""
import os
from playwright.sync_api import sync_playwright
from browser_fixtures import install

URL = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:3874')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    calls=install(context,identity={'admin':False,'deny':['stock']})
    # Legacy cached trial data should neither be restored nor treated as syncable user preferences.
    context.add_init_script("if (!sessionStorage.testSeed) { localStorage['trial:ev']='[{\"name\":\"legacy-fixture\"}]'; sessionStorage.testSeed='1' }")
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(URL+'/#daily')
    page.locator('#report .titlebar').wait_for()
    assert page.evaluate("localStorage.getItem('trial:ev') === null")
    page.locator('.daily-panes [data-pane=timeline]').tap()
    page.locator('.bottomnav [data-view=calendar]').tap()
    page.locator('#viewCalendar').wait_for()
    page.go_back()
    page.locator('#timeline').wait_for()
    assert page.evaluate("location.hash==='#daily'")
    page.go_forward()
    page.locator('#viewCalendar').wait_for()
    assert page.evaluate("location.hash==='#calendar'")
    page.goto(URL+'/#stock')
    page.locator('#clinicHub h1').wait_for()
    assert page.locator('#viewStock').is_hidden()
    assert not any(x.get('action')=='stock' for x in calls)
    # Simulate a credential replacement in another tab without sending any real request.
    sibling=context.new_page()
    sibling.goto(URL)
    sibling.evaluate("localStorage.accessCode='different-fixture';")
    page.wait_for_load_state()
    assert not errors, errors
    browser.close()
    print('PASS: protected direct link, browser history and cached pane, legacy private cache cleanup, cross-tab credential change')
