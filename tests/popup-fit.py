"""캘린더 일정 편집창이 어느 칸에서 열어도 화면 안에 다 보이는지, 아래로만 열리던 작은 창이 위로 뒤집히는지 확인.
ARSKIN_TEST_URL=http://127.0.0.1:3000 python tests/popup-fit.py [스크린샷 폴더]"""
import json, os, sys
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

URL = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:3000')
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
row = lambda i, sec, text, **k: dict(dict(id=i, section=sec, text=text, status='', date=TODAY, col='공용', start='09:00', end='11:00'), **k)
SHARED = [row('ev', '일정', 'figo)정기회의')]
MINE = [row('fu', '팔로업', '팔로업 업무', status='doing', col='', start='', end='')]
bad = []


def setup(c):
    install(c)

    def route(h):
        q = h.request; u = urlparse(q.url)
        if u.hostname != 'script.google.com': return h.fallback()
        b = json.loads(q.post_data) if q.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
        a = b.get('action')
        if a and a != 'generate': return h.fallback()
        h.fulfill(status=200, content_type='application/json', body=json.dumps({'rows': SHARED if b.get('who') == '공통' else MINE}), headers={'Access-Control-Allow-Origin': '*'})
    c.route('**/*', route)


def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: bad.append(what)


with sync_playwright() as p:
    b = p.chromium.launch()
    for name, kw in {'pc': dict(viewport=dict(width=1440, height=800)), 'pc-low': dict(viewport=dict(width=1366, height=420)), 'mobile': dict(viewport=dict(width=390, height=700), is_mobile=True, has_touch=True)}.items():
        c = b.new_context(**kw); setup(c); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL, wait_until='networkidle')
        pg.locator(('.bottomnav' if name == 'mobile' else '#sidebar') + ' [data-view=daily]').first.click(); pg.wait_for_timeout(1500)
        if name == 'mobile': pg.locator('.daily-panes [data-pane=shared]').click(); pg.wait_for_timeout(300)
        ev = pg.locator('#sharedcal .sc-ev, #sharedcal .ck-it').filter(has_text='figo').first
        H = kw['viewport']['height']
        for spot in ('위', '아래'):
            # 일정을 화면 맨 위/맨 아래에 두고 연다
            ev.evaluate("(n, end) => { const d = document.documentElement; d.style.paddingBottom = '900px'; const r = n.getBoundingClientRect(); scrollBy({ top: end ? r.bottom - innerHeight + 70 : r.top - 120, behavior: 'instant' }); }", spot == '아래')
            pg.wait_for_timeout(200); ev.evaluate('n => n.click()'); pg.wait_for_timeout(400)
            r = pg.locator('#blockEditor').bounding_box(); check(r and r['y'] >= 0 and r['y'] + r['height'] <= H, f'{name}: 화면 {spot}쪽 일정 편집창 {r}')
            if OUT: pg.screenshot(path=f'{OUT}/{name}-{"top" if spot == "위" else "bottom"}.png')
            for i in ('#beCopy', '#beSave'):
                pg.locator(i).scroll_into_view_if_needed()
                check(pg.evaluate("s => { const n = document.querySelector(s), r = n.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n; }", i), f'{name}: {i} 누를 수 있음')
            pg.evaluate("document.querySelector('#beCancel').click()")
        # 아래로 열리는 작은 창: 자리가 없으면 위로
        up = pg.evaluate("""() => { const pop = document.createElement('div'); pop.style.cssText = 'position:fixed;width:200px;height:150px'; document.body.append(pop);
          const at = y => ({ getBoundingClientRect: () => ({ left: 50, right: 90, top: y, bottom: y + 20 }) }), top = y => { placePop(pop, at(y)); return pop.getBoundingClientRect(); };
          const a = top(100), z = top(innerHeight - 40); pop.remove(); return [a.top, z.bottom, innerHeight - 40]; }""")
        check(up[0] == 126 and up[1] == up[2] - 6, f'{name}: 작은 창 아래/위 뒤집기 {up}'); check(not errs, f'{name}: 오류 없음 {errs}')
        c.close()
    b.close()
sys.exit(1 if bad else 0)
