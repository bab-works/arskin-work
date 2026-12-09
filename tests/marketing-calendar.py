"""Browser regression with synthetic calendar and staff data only."""
import json
import os
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright
from browser_fixtures import TODAY, PEOPLE, install

width = int(os.environ.get('WIDTH', '1440'))
theme = os.environ.get('THEME', 'light')
mobile = width < 600
identity = PEOPLE[0]['name']
colleague = PEOPLE[1]['name']
shared_rows = [
    dict(id='fixture-meeting', date=TODAY, section='일정', col=colleague, status='', text='담당 지정 검수 회의', start='09:00', end='10:00', order='w'),
    dict(id='fixture-public', date=TODAY, section='일정', col='공용', status='', text='모두에게 보이는 회의', start='', end='', order=''),
]
official = [{'who': colleague, 'date': TODAY, 'kind': '오전 반차'}]
writes = []
failed = [True]
official_reads = []
held_official = []
hold_next_official = [False]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'], args=['--no-sandbox', '--no-zygote', '--single-process', '--disable-dev-shm-usage'])
    ctx = browser.new_context(viewport={'width': width, 'height': 920}, has_touch=mobile, is_mobile=mobile, color_scheme=theme, reduced_motion='reduce')
    install(ctx, identity={'me': identity, 'admin': False, 'deny': ['hospital'], 'ro': ['director'], 'marketer': True})

    def routes(route):
        u = urlparse(route.request.url)
        if u.hostname != 'script.google.com':
            return route.fallback()
        post = route.request.method == 'POST'
        b = json.loads(route.request.post_data) if post else {k: v[0] for k, v in parse_qs(u.query).items()}
        if not b.get('action') and b.get('who') == '공통':
            data = {'rows': shared_rows}
        elif b.get('action') == 'marketingLeaves':
            official_reads.append(b)
            data = {'leaves': list(official)}
            if hold_next_official[0]:
                hold_next_official[0] = False
                held_official.append((route, data))
                return
        elif post and b.get('action') == 'upsert' and b.get('who') == '공통':
            writes.append(b)
            if failed[0]:
                failed[0] = False
                data = {'error': '가상 서버 오류'}
            else:
                for r in b['rows']:
                    shared_rows[:] = [v for v in shared_rows if v['id'] != r['id']] + [r]
                data = {'ok': True}
        else:
            return route.fallback()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data), headers={'Access-Control-Allow-Origin': '*'})
    ctx.route('**/*', routes)
    page = ctx.new_page()
    page.set_default_timeout(5500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:8142'))
    page.locator(('.bottomnav' if mobile else '#sidebar') + ' [data-view=daily]').first.click()
    if mobile:
        page.locator('.daily-panes [data-pane=shared]').click()
    cal = page.locator('#sharedcal')
    expect(cal.get_by_text('담당 지정 검수 회의', exact=True)).to_be_visible()
    expect(cal.get_by_text('모두에게 보이는 회의', exact=True)).to_be_visible()
    expect(cal.locator('.sc-leave[title*="연월차 캘린더"]')).to_have_count(1)
    cal.locator(f'.sc-who [data-who="{identity}"]').click()
    expect(cal.get_by_text('담당 지정 검수 회의', exact=True)).to_have_count(0)
    expect(cal.get_by_text('모두에게 보이는 회의', exact=True)).to_be_visible()
    cal.locator('.sc-who [data-who=""]').click()
    cal.get_by_text('담당 지정 검수 회의', exact=True).click()
    expect(page.locator('#beCopyTo option[value="원장님"]')).to_be_disabled()
    page.locator('#beTitle').fill('수정한 가상 회의')
    page.locator('#beSave').click()
    expect(page.locator('#beError')).to_contain_text('가상 서버 오류')
    expect(page.locator('#beTitle')).to_have_value('수정한 가상 회의')
    expect(cal.get_by_text('담당 지정 검수 회의', exact=True)).to_be_visible()
    page.locator('#beSave').click()
    expect(page.locator('#blockEditor')).to_be_hidden()
    expect(cal.get_by_text('수정한 가상 회의', exact=True)).to_be_visible()
    assert writes[0]['rows'][0]['id'] == writes[1]['rows'][0]['id']
    cal.get_by_role('checkbox', name='수정한 가상 회의 완료').check()
    expect(cal.get_by_role('checkbox', name='수정한 가상 회의 완료')).to_be_checked()
    assert len(writes[2]['rows']) == 2 and writes[2]['rows'][0]['status'] == 'done'
    assert writes[2]['rows'][1]['origin'] == 'fixture-meeting'
    cal.get_by_text('수정한 가상 회의', exact=True).click()
    page.locator('#beCopyDate').fill(TODAY)
    page.locator('#beCopyTo').select_option('공통')
    page.locator('#beCopy').click()
    expect(page.locator('#blockEditor')).to_be_hidden()
    assert writes[3]['who'] == '공통' and writes[3]['rows'][0]['col'] == '공용'

    cal.get_by_role('button', name='마케팅 휴가 등록').click()
    cal.locator('button[data-leave=pm]').click()
    cal.locator(f'.sc-day[data-date="{TODAY}"] .sc-date').click()
    manual = cal.locator('.sc-leave[title="마케팅 공유 휴가"]')
    expect(manual).to_have_count(1)
    assert writes[4]['rows'][0]['order'] == 'mkl:pm' and writes[4]['rows'][0]['col'] == identity

    # Hold the old snapshot, then signal a change while that month is already loading.
    reads_before = len(official_reads)
    hold_next_official[0] = True
    page.evaluate("window.dispatchEvent(new Event('leavechange'))")
    for _ in range(40):
        if held_official:
            break
        page.wait_for_timeout(50)
    assert held_official, 'expected an in-flight read'
    official.append({'who': identity, 'date': TODAY, 'kind': '오후반차'})
    page.evaluate("for (const key of ['leavechange', 'offchange', 'leavechange']) window.dispatchEvent(new Event(key))")
    old_route, old_data = held_official.pop()
    old_route.fulfill(status=200, content_type='application/json', body=json.dumps(old_data),
                      headers={'Access-Control-Allow-Origin': '*'})

    expect(manual).to_have_count(0)
    expect(cal.locator('.sc-leave[title*="연월차 캘린더"]')).to_have_count(2)
    assert len(official_reads) == reads_before + 2, 'must coalesce changes into exactly one new read'
    assert any(r.get('order') == 'mkl:pm' for r in shared_rows)  # no deletes on replacement
    cal.locator('[data-mode=month]').click()
    expect(cal.locator('.sc-ck')).to_be_visible()
    assert not errors, errors
    print(f'PASS: assigned/public visibility, error retry, repeat, copy, independent leave and official replacement ({width}px {theme})')
    browser.close()
