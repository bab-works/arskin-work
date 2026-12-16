"""릴스 보드 팝업 QA: 미스타전 일간보고 릴스 칸 → 팝업, 단계 넘기면 시트(reelsStep) + 오늘 완료 업무(변동업무 완료 행). 모든 요청 가로챔."""
import datetime, json, mimetypes, os, sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

SITE = Path(__file__).resolve().parent.parent
URL = 'http://127.0.0.1:4783/'
d = lambda n: (datetime.date.fromisoformat(TODAY) - datetime.timedelta(days=n)).isoformat()
PLAN = [
    dict(row=10, title='검수 보유본 오래됨', kind='국내', type='릴스촬영', shot=True, edit=False, at=d(16), ref=''),
    dict(row=11, title='검수 원장님 숙제', kind='국내', type='숙제', shot=False, edit=False, at=d(3), ref=''),
    dict(row=12, title='검수 업로드 대기', kind='국내', type='내부촬영', shot=True, edit=True, at=d(1), ref=''),
    dict(row=13, title='검수 미배치 기획', kind='국내', type='미배치', shot=False, edit=False, at='', ref=''),
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None, args=['--no-sandbox'])
    out = sys.argv[1] if len(sys.argv) > 1 else ''
    for vw in ([(1440, 1000), (390, 844)] if out else [(1440, 1000)]):
        ctx = browser.new_context(viewport={'width': vw[0], 'height': vw[1]}, reduced_motion='reduce', service_workers='block')
        install(ctx)
        calls = []
        def route(rt):
            req, u = rt.request, urlsplit(rt.request.url)
            if u.hostname == '127.0.0.1':
                p = SITE / (u.path.lstrip('/') or 'index.html')
                if not p.is_file(): return rt.fulfill(status=404, body='')
                return rt.fulfill(status=200, path=str(p), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
            if u.hostname != 'script.google.com': return rt.abort()
            b = json.loads(req.post_data) if req.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
            a = b.get('action')
            if a == 'reelsPlan': return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'items': PLAN}), headers={'Access-Control-Allow-Origin': '*'})
            if a in ('reelsStep', 'upsert'):
                calls.append(b); return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'link': ''}), headers={'Access-Control-Allow-Origin': '*'})
            return rt.fallback()
        ctx.route('**/*', route)
        page = ctx.new_page(); page.set_default_timeout(8000)
        page.goto(URL, wait_until='networkidle')
        page.evaluate("document.querySelector('#sidebar [data-view=daily]').click()")
        page.locator('.rb-open').first.click()
        page.locator('.rb').wait_for()
        assert page.locator('.rb-card').count() == 4 and page.locator('.rb-col').count() == 4
        first = page.locator('.rb-col[data-g="2"] .rb-card').first
        assert '검수 보유본 오래됨' in first.inner_text() and 'D+16' in first.inner_text(), first.inner_text()
        assert page.locator('.rb-age.a2').count() >= 1
        if out: page.wait_for_timeout(300); page.screenshot(path=f'{out}-{vw[0]}.png')
        if vw[0] == 1440:
            first.locator('.rb-go').click(); page.wait_for_timeout(1500)
            st = [c for c in calls if c.get('action') == 'reelsStep']
            assert st and st[0]['step'] == '편집' and str(st[0]['row']) == '10', st
            rows = [r for c in calls if c.get('action') == 'upsert' for r in c['rows']]
            assert any(r['section'] == '변동업무' and r['status'] == 'done' and '검수 보유본 오래됨' in r['text'] for r in rows), rows
            assert any(r['section'] == '릴스업무' and r['col'] == 'plan:10' and r['start'] == '촬영,편집' for r in rows), rows
            assert page.locator('.rb-col[data-g="3"] .rb-card', has_text='검수 보유본 오래됨').count() == 1
        ctx.close()
    browser.close()
print('reels-board OK')
