"""버튼·완료를 눌러도 스크롤 자리가 그대로인지, 완료 꾹 누르기가 되는지 확인.
ARSKIN_TEST_URL=http://127.0.0.1:3000 python tests/keep-scroll.py"""
import json, os
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

URL = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:3000')
row = lambda i, sec, text, st='todo', col='L': dict(id=i, section=sec, text=text, status=st, date=TODAY, col=col, start='', end='')
MINE = ([row(f'day{i}', '데일리고정', f'데일리 {i}') for i in range(8)] + [row(f'var{i}', '변동업무', f'변동 {i}', 'doing') for i in range(12)]
        + [row(f'wait{i}', '배치예정', f'배치 {i}') for i in range(14)] + [row(f'week{i}', '주간고정', f'주간 {i}') for i in range(8)]
        + [row('proj', '팔로업', '프로젝트', 'doing')] + [row(f'sub{i}', '하위업무', f'하위 {i}', col='proj') for i in range(4)])
SHARED = [row(f'sh{i}', '공통업무', f'분류{i % 3}) 공통 {i}') for i in range(14)]
bad = []


def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: bad.append(what)


def setup(context):
    install(context)

    def route(h):
        q = h.request; u = urlparse(q.url)
        if u.hostname != 'script.google.com': return h.fallback()
        b = json.loads(q.post_data) if q.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
        a = b.get('action')
        if a == 'upsert': j = {'ok': True}
        elif not a or a == 'generate': j = {'rows': SHARED if b.get('who') == '공통' else MINE}
        else: return h.fallback()
        h.fulfill(status=200, content_type='application/json', body=json.dumps(j), headers={'Access-Control-Allow-Origin': '*'})
    context.route('**/*', route)


def run(p, name, **kw):
    b = p.chromium.launch(); c = b.new_context(**kw); setup(c); pg = c.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    mobile = bool(kw.get('is_mobile'))
    pg.goto(URL, wait_until='networkidle')
    pg.locator(('.bottomnav' if mobile else '#sidebar') + ' [data-view=daily]').first.click()
    pg.locator('#report .st[data-rid=wait0]').wait_for(state='attached'); pg.wait_for_timeout(1500)
    status = lambda i: pg.evaluate("i => (document.querySelector(`#report .st[data-rid=\"${i}\"]`)?.className.match(/st-(\\w+)/) || [])[1]", i)

    def still(sel, what, wait=900):
        n = pg.locator(sel).first
        if not n.count(): return check(False, f'{name}: {what} 없음 {sel}')
        n.evaluate("n => n.scrollIntoView({block:'center', behavior:'instant'})"); pg.wait_for_timeout(120)
        y = pg.evaluate('scrollY'); bx = n.bounding_box()
        (pg.touchscreen.tap if mobile else pg.mouse.click)(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2)
        pg.wait_for_timeout(wait); y2 = pg.evaluate('scrollY')
        check(abs(y - y2) <= 2, f'{name}: {what} {y:.0f} -> {y2:.0f}')

    still('#report .st[data-rid=wait9]', '시작 전 -> 진행 중'); still('#report .st[data-rid=var8]', '진행 중 -> 완료')
    still('#report .st[data-rid=week5]', '주간 상태'); still('#report .st[data-rid=week5]', '주간 완료'); still('#report .st[data-rid=week5]', '완료 -> 시작 전')
    still('#report .project-card .pc-toggle, #report .project-card [aria-expanded]', '프로젝트 펼치기'); still('#report .subtask input[type=checkbox]', '하위 업무 완료')
    still('#report .st[data-rid=day5]', '데일리 상태')
    if mobile: pg.locator('.daily-panes [data-pane=shared]').click(); pg.wait_for_timeout(300)
    still('#sharedtasks .st[data-rid=sh9]', '공통 상태'); still('#sharedtasks .st[data-rid=sh9]', '공통 완료')
    if mobile: pg.locator('.daily-panes [data-pane=report]').click(); pg.wait_for_timeout(300)

    def hold(i, ms):
        n = pg.locator(f'#report .st[data-rid={i}]'); n.evaluate("n => n.scrollIntoView({block:'center', behavior:'instant'})"); pg.wait_for_timeout(120)
        y = pg.evaluate('scrollY'); bx = n.bounding_box(); x, yy = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        if mobile:
            cdp = c.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': yy}]}); pg.wait_for_timeout(ms)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else:
            pg.mouse.move(x, yy); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up()
        pg.wait_for_timeout(900); return abs(pg.evaluate('scrollY') - y) <= 2
    pg.evaluate("document.querySelector('#report .add input').focus({preventScroll:true})") # 다른 칸에 초점이 있던 상태에서도
    s = hold('wait3', 1500); check(status('wait3') == 'done' and s, f'{name}: 꾹 누르면 바로 완료 ({status("wait3")}, 제자리 {s})')
    hold('wait4', 150); check(status('wait4') == 'doing', f'{name}: 짧게 누르면 진행 중 ({status("wait4")})')
    hold('wait5', 600); check(status('wait5') != 'done', f'{name}: 중간에 떼면 완료 안 됨 ({status("wait5")})')
    check(not pg.locator('.st-menu').count(), f'{name}: 꾹 눌러도 메뉴 안 뜸')
    check(not errs, f'{name}: 오류 {errs}'); b.close()


with sync_playwright() as p:
    run(p, 'PC', viewport={'width': 1440, 'height': 800})
    run(p, 'mobile', viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True)
raise SystemExit(1 if bad else 0)
