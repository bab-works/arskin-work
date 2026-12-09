"""Verify NEW removal per notice and login, using only synthetic data."""
import json
import os
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright
from browser_fixtures import PEOPLE, install

width = int(os.environ.get('WIDTH', '1440'))
theme = os.environ.get('THEME', 'light')
mobile = width < 600
data = [
    dict(id='fixture-old', title='예전 공지', at='2026-12-08 11:00', body='예전 내용', pin=True),
    dict(id='fixture-first', title='새 공지 하나', at='2026-12-09 09:00', body='첫 공지 본문'),
    dict(id='fixture-second', title='새 이벤트 둘', at='2026-12-09 10:00', body='두 번째 본문', event=True, always=True),
]
identity = {'me': PEOPLE[0]['name'], 'admin': False, 'deny': []}
base = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:8148')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'], args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
    context = browser.new_context(viewport={'width': width, 'height': 960}, is_mobile=mobile, has_touch=mobile,
                                  color_scheme=theme, reduced_motion='reduce')
    install(context, identity=identity)

    def fixture(route):
        req = route.request
        if urlparse(req.url).hostname != 'script.google.com' or req.method != 'POST':
            return route.fallback()
        b = json.loads(req.post_data)
        if b.get('action') != 'notice' or b.get('op') != 'list':
            return route.fallback()
        notices = [dict(by=identity['me'], **entry) for entry in data]
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'notices': notices, 'can': False}),
                      headers={'Access-Control-Allow-Origin': '*'})
    context.route('**/*', fixture)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/#notice')
    first = page.locator('.nt-title[data-id=fixture-first]')
    second = page.locator('.nt-title[data-id=fixture-second]')
    archived = page.locator('.nt-title[data-id=fixture-old]')
    for notice in (first, second):
        expect(notice.locator('.nt-new')).to_be_visible()
    expect(archived.locator('.nt-new')).to_have_count(0)
    first.focus()
    first.press('Enter')
    expect(first).to_be_focused()
    expect(page.get_by_text('첫 공지 본문')).to_be_visible()
    expect(first.locator('.nt-new')).to_have_count(0)
    expect(second.locator('.nt-new')).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    # Reload persists only the opened item; opening an event from the dashboard uses the same read state.
    page.reload()
    expect(second.locator('.nt-new')).to_be_visible()
    expect(first.locator('.nt-new')).to_have_count(0)
    page.goto(base + '/?screen=clinic')
    page.locator('[data-nt-open=fixture-second]').click()
    expect(page.get_by_role('dialog').get_by_text('두 번째 본문')).to_be_visible()
    page.get_by_role('button', name='닫기').click()
    page.goto(base + '/#notice')
    expect(second).to_be_visible()
    expect(second.locator('.nt-new')).to_have_count(0)

    # Another signed-in account does not inherit this account's read state on the same browser.
    identity['me'] = PEOPLE[1]['name']
    page.evaluate("localStorage.removeItem('c:boot')")
    page.reload()
    expect(first.locator('.nt-new')).to_be_visible()
    expect(second.locator('.nt-new')).to_be_visible()
    assert not errors, errors
    print(f'PASS {width}px {theme}: old/new, keyboard, individual removal, reload, home, separate logins')
    browser.close()
