"""Run against a local checkout: ARSKIN_TEST_URL=http://127.0.0.1:3000 python tests/daily-mobile.py."""
import json
import os
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install


def row(id_, section, text, status='todo'):
    return dict(id=id_, section=section, text=text, status=status, date=TODAY, col='L', start='', end='')


def install_daily(context):
    install(context)
    shared = [
        row('mobile-shared', '공통업무', '디자인) 모바일 검수용으로 제목이 길어도 메뉴 버튼이 옆에 남는 가상 업무입니다'),
        row('mobile-repeat', '공통반복', '반복) 공유용 가상 업무'),
        row('mobile-done', '공통업무', '완료된 가상 업무', 'done'),
    ]
    writes = []

    def route(handler):
        req = handler.request
        url = urlparse(req.url)
        if url.hostname != 'script.google.com':
            return handler.fallback()
        body = json.loads(req.post_data) if req.method == 'POST' else {k: v[0] for k, v in parse_qs(url.query).items()}
        action = body.get('action')
        if action == 'ping':
            data = {'v': 2}
        elif body.get('who') == '공통' and not action:
            data = {'rows': shared}
        elif body.get('who') == '공통' and action == 'upsert':
            writes.extend(body.get('rows', []))
            data = {'ok': True}
        else:
            return handler.fallback()
        handler.fulfill(status=200, content_type='application/json', body=json.dumps(data), headers={'Access-Control-Allow-Origin': '*'})

    context.route('**/*', route)
    return writes


def open_report(page, mobile):
    page.goto(os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:3000'), wait_until='networkidle')
    page.locator(('.bottomnav' if mobile else '#sidebar') + ' [data-view=daily]').first.click()
    page.locator('#report .titlebar').wait_for(state='attached')


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
    for width in (320, 375, 390, 430, 768, 1440):
        mobile = width <= 900
        context = browser.new_context(viewport={'width': width, 'height': 844}, has_touch=mobile, is_mobile=mobile, reduced_motion='reduce')
        writes = install_daily(context)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        open_report(page, mobile)
        assert page.locator('#report .titlebar').is_visible() == (not mobile)  # 모바일은 위 두 줄에 이미 이름·날짜가 있음
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        if not mobile:
            assert page.locator('#sharedcal').is_visible() and page.locator('#timeline').is_visible()
            assert page.locator('#sharedcal').bounding_box()['y'] < page.locator('#report').bounding_box()['y']
        else:
            # 위쪽 두 줄: 버튼이 서로 겹치지 않고 화면 안에, 누르는 높이 40px 이상
            page.wait_for_timeout(400)
            boxes = page.evaluate("""()=>[...document.querySelectorAll('#menuBtn,.datestrip button,.topbar .actions>button,#peopleM,.daily-panes button')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [e.className,r.left,r.top,r.right,r.bottom]})""")
            for k, a in enumerate(boxes):
                assert a[1] >= 0 and a[3] <= width + 1 and a[4] - a[2] >= 40, (width, a)
                assert not any(a[1] < b[3] - .5 and b[1] < a[3] - .5 and a[2] < b[4] - .5 and b[2] < a[4] - .5 for b in boxes[k + 1:]), (width, a, boxes)
            assert max(b[4] for b in boxes) <= 100, boxes
            # 날짜 이동: 이전 근무일 → 달력에서 오늘로
            assert page.locator('.ds-next').is_disabled() and '오늘' in page.locator('.ds-day').inner_text()
            page.locator('.ds-prev').tap(); page.wait_for_timeout(300)
            assert '오늘' not in page.locator('.ds-day').inner_text() and page.locator('.ds-next').is_enabled()
            page.locator('.ds-day').tap(); page.locator('.range-pop').get_by_text('오늘로').tap(); page.wait_for_timeout(500)
            assert '오늘' in page.locator('.ds-day').inner_text() and not page.locator('.range-pop').count()
            # ⋯ 안에 저장 상태·모드·내 계정
            page.locator('#toolToggle').tap()
            assert page.locator('#toolMenu #saveState').is_visible() and page.locator('#toolMenu #meBtn').is_visible()
            page.locator('#viewDaily').click(position={'x': 5, 'y': 300}, force=True); assert page.locator('#toolMenu').is_hidden()
            assert page.locator('#sharedcal').is_hidden() and page.locator('#timeline').is_hidden()
            assert page.locator('#donePage').is_hidden()
            assert page.locator('.daily-panes [data-pane=report]').get_attribute('aria-pressed') == 'true'
            page.locator('.daily-panes [data-pane=shared]').tap()
            assert page.locator('#report').is_hidden() and page.locator('#sharedcal').is_visible()
            line = page.locator('#sharedtasks [data-id=mobile-shared]')
            line.wait_for()
            status, menu = line.locator('.st').bounding_box(), line.locator('.del').bounding_box()
            assert status['height'] >= 44 and menu['height'] >= 44
            assert abs(status['y'] - menu['y']) <= 2 and menu['x'] > status['x']
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
            if width == 390:
                line.locator('.del').tap()
                assert page.get_by_role('menu', name='업무 메뉴').is_visible()
                page.keyboard.press('Escape')
                line.locator('.st').tap()
                assert line.locator('.st').get_attribute('class') == 'st st-doing'
                page.locator('#sharedtasks [data-st="반복"]').tap()
                page.locator('#sharedtasks [data-id=mobile-repeat]').wait_for()
                page.locator('#sharedtasks [data-st="완료"]').tap()
                page.locator('#sharedtasks [data-id=mobile-done]').wait_for()
                assert page.locator('#sharedtasks .shared-add-submit').is_hidden()
                page.locator('#sharedtasks [data-st="변동"]').tap()
                page.locator('#sharedtasks .cat-in').fill('운영')
                page.locator('#sharedtasks .txt-in').fill('터치 버튼으로 추가하는 가상 업무')
                page.locator('#sharedtasks .shared-add-submit').tap()
                page.get_by_text('터치 버튼으로 추가하는 가상 업무', exact=True).wait_for()
                page.wait_for_timeout(700)
                assert any(r['text'] == '운영) 터치 버튼으로 추가하는 가상 업무' for r in writes)
            page.locator('.daily-panes [data-pane=timeline]').tap()
            assert page.locator('#timeline').is_visible() and page.locator('#donePage').is_visible()
            assert page.locator('#report').is_hidden() and page.locator('#sharedcal').is_hidden()
            page.locator('.daily-panes [data-pane=report]').tap()
            assert page.locator('#report').is_visible() and page.locator('#timeline').is_hidden()
        assert not errors, errors
        context.close()
        print('PASS: daily report layout, navigation and safe fixture interactions', width)
    browser.close()
