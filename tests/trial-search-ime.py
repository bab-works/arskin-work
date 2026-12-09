"""Search both trial views with Chromium's IME commands; all API data is synthetic."""
import json
import os
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

from browser_fixtures import TODAY, install

SHEET = {'agency': '예시 대행사', 'id': 'fixture-source', 'title': '가상 원본'}
NAMES = ['가상 이름', '다른 이름']
EVENTS = [dict(agency=SHEET['agency'], sheet=SHEET['id'], tab='검수', r=i + 2,
               date=TODAY, time='', name=name, proc='검수 시술') for i, name in enumerate(NAMES)]
TABLE = dict(tab='검수', tabs=['검수'], url='https://example.com/fixture',
             rows=[['No', '이름', '시술']] + [[str(i + 1), name, '검수 시술'] for i, name in enumerate(NAMES)])

with sync_playwright() as p:
    width = int(os.environ.get('WIDTH', '1440'))
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
                                args=['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote'])
    context = browser.new_context(viewport={'width': width, 'height': 900}, has_touch=width < 800)
    install(context)
    context.add_init_script(f"localStorage.setItem('trial:sheets', {json.dumps(json.dumps([SHEET]))});"
                            f"localStorage.setItem('trial:ev', {json.dumps(json.dumps(EVENTS))});")
    pending_directory = []

    def fulfill(route, result):
        route.fulfill(status=200, content_type='application/json', body=json.dumps(result),
                      headers={'Access-Control-Allow-Origin': '*'})

    def fixture(route):
        request = route.request
        if urlparse(request.url).hostname != 'script.google.com' or request.method != 'POST':
            return route.fallback()
        data = json.loads(request.post_data)
        if data.get('action') != 'trial':
            return route.fallback()
        if data.get('op') == 'list':
            pending_directory.append(route)
        elif data.get('op') == 'events':
            fulfill(route, dict(events=EVENTS, intake=[], sources=[]))
        elif data.get('op') == 'read':
            fulfill(route, TABLE)
        else:
            raise AssertionError('The search regression test must not write data')

    context.route('**/*', fixture)
    page = context.new_page()
    page_errors = []
    page.on('pageerror', lambda error: page_errors.append(str(error)))
    cdp = context.new_cdp_session(page)
    page.goto(os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:8147'))
    if width < 1100:
        page.locator('#menuBtn').click()
    page.locator('#sidebar [data-view=trial]').first.click()

    def check_ime(selector, background_refresh=None):
        rows = page.locator(selector)
        query = page.locator('#trialHub .tr-q')
        expect(rows).to_have_count(2)
        query.focus()
        query.evaluate("(input) => window.imeInput = input")
        cdp.send('Input.imeSetComposition', {'text': 'ㄱ', 'selectionStart': 1, 'selectionEnd': 1})
        expect(query).to_have_value('ㄱ')
        expect(rows).to_have_count(2)
        assert page.evaluate('document.activeElement === window.imeInput && window.imeInput.isConnected')
        if background_refresh:
            background_refresh()
            expect(page.locator('.tr-add-btn')).to_be_visible()
            expect(query).to_have_value('ㄱ')
            expect(rows).to_have_count(2)
            assert page.evaluate('document.activeElement === window.imeInput && window.imeInput.isConnected')
        for text in ['가', '가ㅅ', '가상']:
            cdp.send('Input.imeSetComposition', {'text': text, 'selectionStart': len(text), 'selectionEnd': len(text)})
            expect(query).to_have_value(text)
            expect(rows).to_have_count(2)
        cdp.send('Input.insertText', {'text': '가상'})
        expect(query).to_have_value('가상')
        expect(rows).to_have_count(1)
        expect(rows.first).to_contain_text(NAMES[0])
        assert page.evaluate('document.activeElement === window.imeInput && window.imeInput.isConnected')
        query.press('Home')
        query.press('x')
        expect(query).to_have_value('x가상')
        expect(rows).to_have_count(0)
        assert query.evaluate('(input) => input.selectionStart === 1')
        query.fill('')
        expect(rows).to_have_count(2)

    def finish_directory():
        assert len(pending_directory) == 1
        fulfill(pending_directory.pop(), dict(sheets=[SHEET], admin=True))

    check_ime('.tc-list .tc-card', finish_directory)
    page.get_by_role('button', name='원본 표').click()
    check_ime('.tr-table tbody tr:not(.tr-new)')
    assert not page_errors, page_errors
    print(f'PASS {width}px: trial schedule and source table preserve native Korean IME, cursor, search and clearing')
    browser.close()
