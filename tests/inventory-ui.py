"""Local browser smoke: python3 tests/inventory-ui.py (serve repository on port 3000)."""
import json
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    for role in ['nurse', 'admin', 'other']:
        context = browser.new_context(viewport={'width': 1280, 'height': 900})
        context.add_init_script("localStorage.accessCode='local-fixture';")
        errors, saves = [], []
        state = {'fail': False, 'incoming': 1000}

        def data():
            return {'fileId': 'fixture-month', 'period': '2026년 12월', 'tabs': ['간호_소모품', '피부_소모품'],
                    'tab': '간호_소모품', 'canEdit': role == 'nurse', 'warning': '',
                    'rows': [{'row': 6, 'values': ['테스트 품목', '개', '20', str(state['incoming']), '3', '1,017'],
                              'quantities': [state['incoming'], 3], 'formulas': [False] * 5 + [True],
                              'editable': [True, True], 'version': 'fixture-version'}]}

        def route(r):
            u = urlparse(r.request.url)
            if u.hostname in ['localhost', '127.0.0.1']:
                return r.continue_()
            if u.hostname != 'script.google.com':
                return r.abort()
            body = json.loads(r.request.post_data) if r.request.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
            action = body.get('action')
            result = {'rows': [], 'leaves': [], 'items': [], 'tags': [], 'notices': [], 'events': [], 'tasks': [], 'nudges': [], 'notifs': []}
            if action == 'boot':
                result.update(me='테스트 직원', admin=False, marketer=False, offboard=role == 'admin',
                              inventory={'read': role != 'other', 'edit': role == 'nurse'},
                              holidays=[], staff=[{'name': '테스트 직원', 'team': '간호' if role == 'nurse' else '상담'}],
                              deny=['calendar', 'daily', 'director', 'team', 'team:check', 'revenue', 'trial', 'calls'])
            elif action == 'inventory':
                if body.get('op') == 'save':
                    saves.append(body)
                    if state['fail']:
                        result = {'error': '다른 사람이 먼저 수정했습니다. 새로고침 후 확인해 주세요'}
                    else:
                        state['incoming'] = body['changes'].get('incoming', state['incoming'])
                        result = data()
                else:
                    result = data()
                    result['tab'] = body.get('tab') or result['tab']
            r.fulfill(status=200, content_type='application/json', body=json.dumps(result), headers={'Access-Control-Allow-Origin': '*'})

        context.route('**/*', route)
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto('http://127.0.0.1:3000/', wait_until='networkidle')
        nav = page.locator('.nav [data-view="inventory"]')
        if role == 'other':
            assert not nav.is_visible()
        else:
            nav.click()
            page.get_by_role('columnheader', name='현재고', exact=True).wait_for()
            if role == 'admin':
                assert page.locator('.inv-save').count() == 0
                assert page.locator('.inv-table input').count() == 0
            else:
                incoming = page.get_by_role('spinbutton', name='테스트 품목 입고')
                assert incoming.input_value() == '1000'
                incoming.fill('1001')
                page.get_by_role('button', name='저장', exact=True).click()
                page.wait_for_function("document.querySelector('.inv-save') && !document.querySelector('.inv-save').disabled")
                assert saves[-1]['changes'] == {'incoming': 1001}
                state['fail'] = True
                incoming.fill('1002')
                page.get_by_role('button', name='저장', exact=True).click()
                page.get_by_text('다른 사람이 먼저 수정했습니다. 새로고침 후 확인해 주세요', exact=True).wait_for()
                assert incoming.input_value() == '1002'
                assert incoming.is_enabled()
                page.get_by_role('searchbox', name='재고 품목 검색').fill('없는품목')
                assert not page.locator('.inv-table tbody tr').first.is_visible()
                page.get_by_role('searchbox', name='재고 품목 검색').fill('테스트')
                assert page.locator('.inv-table tbody tr').first.is_visible()
            page.set_viewport_size({'width': 390, 'height': 844})
            page.locator('.sidebar').wait_for(state='hidden')
            assert page.locator('.inv-scroll').is_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile page overflow'
            if role == 'nurse':
                page.screenshot(path='/tmp/arskin-inventory-mobile.png', full_page=True)
        assert not errors, errors
        print('PASS:', role, 'navigation, permissions, browser exceptions; input/save/conflict/mobile when applicable')
        context.close()
    browser.close()
