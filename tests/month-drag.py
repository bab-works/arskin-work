"""월간 공용 캘린더 끌어 옮기기 QA. 고정(반복) 일정은 이번 회차만 옮기고 다음 회차는 원래 날짜 기준. 모든 요청 가로챔."""
import datetime, json, mimetypes, os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

SITE = Path(__file__).resolve().parent.parent
URL = 'http://127.0.0.1:4783/'
WHO = '박선희'
t = datetime.date.fromisoformat(TODAY)
MON = (t - datetime.timedelta(days=t.weekday())).isoformat()
WED = (t - datetime.timedelta(days=t.weekday() - 2)).isoformat()
NEXT = (t - datetime.timedelta(days=t.weekday() - 7)).isoformat()


def fixture(context, db):
    install(context, dict(me=WHO, admin=False, marketer=True, staff=[dict(name=WHO, alias='써니', team='마케팅')]))
    calls = []

    def route(rt):
        req, u = rt.request, urlsplit(rt.request.url)
        if u.hostname == '127.0.0.1':
            p = SITE / (u.path.lstrip('/') or 'index.html')
            if not p.is_file():
                return rt.fulfill(status=404, body='')
            return rt.fulfill(status=200, path=str(p), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
        if u.hostname != 'script.google.com':
            return rt.abort()
        body = json.loads(req.post_data) if req.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
        a = body.get('action')
        if body.get('who') == '공통' and a in ('upsert', 'delete', None):
            if a == 'upsert':
                calls.append(body)
                for row in body['rows']:
                    db[row['id']] = {**db.get(row['id'], {}), **{k: v for k, v in row.items() if v != '' or k in ('status',)}}
            elif a == 'delete':
                calls.append(body)
            res = {'ok': True} if a else {'rows': list(db.values())}
            return rt.fulfill(status=200, content_type='application/json', body=json.dumps(res), headers={'Access-Control-Allow-Origin': '*'})
        return rt.fallback()
    context.route('**/*', route)
    return calls


def open_cal(page, mode):
    page.add_init_script(f"localStorage.sharedMode='{mode}';localStorage.calWho='';localStorage.sharedCollapsed='0';")
    page.goto(URL, wait_until='networkidle')
    page.locator('#sidebar [data-view=daily]').first.click()
    page.locator('#sharedcal').wait_for()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/opt/pw-browsers/chromium') if os.path.exists('/opt/pw-browsers/chromium') else None, args=['--no-sandbox'])
    db = {
        'qa-rep': dict(id='qa-rep', date=MON, section='일정', col='공용', status='', text='검수 고정회의', start='10:00', end='11:00', order='w'),
        'qa-one': dict(id='qa-one', date=MON, section='일정', col='공용', status='', text='검수 단발일정', start='13:00', end='14:00', order=''),
    }
    ctx = browser.new_context(viewport={'width': 1440, 'height': 1300}, reduced_motion='reduce', service_workers='block')
    calls = fixture(ctx, db)
    page = ctx.new_page(); page.set_default_timeout(8000)
    open_cal(page, 'month')

    def drag(text, to):
        src = page.locator('#sharedcal .ck-it', has_text=text).first; src.wait_for()
        b = src.bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
        tgt = page.locator(f'#sharedcal .ck-day[data-ck-date="{to}"]').bounding_box()
        page.mouse.move(x, y); page.mouse.down(); page.mouse.move(x + 10, y, steps=2)
        page.mouse.move(tgt['x'] + tgt['width'] / 2, tgt['y'] + tgt['height'] - 6, steps=6)
        assert page.locator(f'#sharedcal .ck-day.drop-on[data-ck-date="{to}"]').count() == 1
        page.mouse.up(); page.wait_for_timeout(1500)

    drag('검수 고정회의', WED)
    assert db['qa-rep']['date'] == WED, db['qa-rep']
    assert 'b:' + MON in db['qa-rep']['order'] and 'w' in db['qa-rep']['order'].split(), db['qa-rep']
    assert page.locator('#blockEditor:not(.hidden)').count() == 0, '끈 뒤 편집창이 열리면 안 됨'
    assert page.evaluate("localStorage.sharedMode") == 'month', '끈 뒤 주간 이동하면 안 됨'
    drag('검수 단발일정', WED)
    assert db['qa-one']['date'] == WED and 'b:' not in (db['qa-one'].get('order') or ''), db['qa-one']
    # 짧게 누르면 편집창
    page.locator('#sharedcal .ck-it', has_text='검수 단발일정').first.click()
    page.locator('#blockEditor:not(.hidden)').wait_for(); page.locator('#beCancel').click()

    # 주간에서 옮긴 고정 일정 완료 → 다음 회차는 원래 월요일+7
    page2 = ctx.new_page(); page2.set_default_timeout(8000)
    open_cal(page2, 'week')
    cb = page2.locator(f'#sharedcal .sc-day[data-date="{WED}"] .sc-ev-wrap', has_text='검수 고정회의').locator('input')
    cb.check(); page2.wait_for_timeout(1500)
    nxt = [r for r in db.values() if r.get('origin') == 'qa-rep' and r['id'] != 'qa-rep']
    assert len(nxt) == 1 and nxt[0]['date'] == NEXT and 'b:' not in (nxt[0].get('order') or ''), nxt
    browser.close()
print('month-drag OK', MON, WED, NEXT)
