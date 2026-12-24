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
    dict(row=10, title='검수 보유본 오래됨', kind='국내', type='릴스촬영', shot=True, edit=False, at=d(16), ref='https://www.instagram.com/reel/ABC123/'),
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
            if a in ('reelsStep', 'upsert', 'planRename', 'reelsType'):
                calls.append(b); return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'link': ''}), headers={'Access-Control-Allow-Origin': '*'})
            return rt.fallback()
        ctx.route('**/*', route)
        page = ctx.new_page(); page.set_default_timeout(8000)
        page.goto(URL, wait_until='networkidle')
        page.evaluate("document.querySelector('#sidebar [data-view=daily]').click()")
        page.locator('.rb-open').first.click()
        page.locator('.rb').wait_for()
        assert page.locator('.rb-card').count() == 4 and page.locator('.rb-col').count() == 5
        first = page.locator('.rb-col[data-g="2"] .rb-card').first
        assert '검수 보유본 오래됨' in first.inner_text() and 'D+16' in first.inner_text(), first.inner_text()
        assert page.locator('.rb-card.a2').count() >= 1
        if out: page.wait_for_timeout(300); page.screenshot(path=f'{out}-{vw[0]}.png')
        if vw[0] == 1440:
            # 끌어 옮기기: 보유 → 업로드 대기
            b = first.bounding_box(); t = page.locator('.rb-col[data-g="3"]').bounding_box()
            page.mouse.move(b['x'] + b['width'] - 20, b['y'] + b['height'] / 2); page.mouse.down()
            page.mouse.move(b['x'] + b['width'], b['y'] + 20, steps=3)
            page.mouse.move(t['x'] + t['width'] / 2, t['y'] + 120, steps=8)
            assert page.locator('.rb-col.drop[data-g="3"]').count() == 1
            # 끄는 동안 보드가 반투명해지면 뒤 화면이 겹쳐 보인다(공통 .dragging 규칙과 이름 충돌 재발 방지)
            assert page.evaluate("getComputedStyle(document.querySelector('.rb-wrap')).opacity") == '1', '끄는 동안 보드가 반투명함'
            if out: page.screenshot(path=f'{out}-drag.png')
            page.mouse.up(); page.wait_for_timeout(1500)
            st = [c for c in calls if c.get('action') == 'reelsStep']
            assert st and st[0]['step'] == '편집' and st[0]['on'] is True and str(st[0]['row']) == '10', st
            rows = [r for c in calls if c.get('action') == 'upsert' for r in c['rows']]
            assert any(r['section'] == '변동업무' and r['status'] == 'done' and '검수 보유본 오래됨' in r['text'] for r in rows), rows
            assert any(r['section'] == '릴스업무' and r['col'] == 'plan:10' and r['start'] == '촬영,편집' for r in rows), rows
            assert page.locator('.rb-col[data-g="3"] .rb-card', has_text='검수 보유본 오래됨').count() == 1
            # 되돌리기: 업로드 대기 → 촬영본 보유
            c = page.locator('.rb-col[data-g="3"] .rb-card', has_text='검수 보유본 오래됨'); b = c.bounding_box(); t = page.locator('.rb-col[data-g="2"]').bounding_box()
            page.mouse.move(b['x'] + b['width'] - 20, b['y'] + b['height'] / 2); page.mouse.down(); page.mouse.move(t['x'] + t['width'] / 2, t['y'] + 200, steps=8); page.mouse.up(); page.wait_for_timeout(1200)
            st = [c for c in calls if c.get('action') == 'reelsStep']
            assert st[-1]['step'] == '편집' and st[-1]['on'] is False, st
            # 제목 고치기
            page.locator('.rb-card .rb-t', has_text='검수 업로드 대기').click(); page.keyboard.press('End'); page.keyboard.type(' 수정'); page.keyboard.press('Enter'); page.wait_for_timeout(800)
            rn = [c for c in calls if c.get('action') == 'planRename']
            assert rn and rn[-1]['title'] == '검수 업로드 대기 수정' and str(rn[-1]['row']) == '12', rn
            # 링크 팝업은 보드 위에
            page.locator('.rb-card', has_text='검수 보유본 오래됨').locator('.rb-ln').click(); page.locator('.reel-pop').wait_for()
            z = page.evaluate("[getComputedStyle(document.querySelector('.reel-pop')).zIndex, getComputedStyle(document.querySelector('.rb-wrap')).zIndex]")
            assert int(z[0]) > int(z[1]), z
            if out: page.screenshot(path=f'{out}-pop.png')
            page.keyboard.press('Escape'); page.wait_for_timeout(300)
            assert page.locator('.rb').count() == 1, '링크 팝업 닫을 때 보드는 남아야 함'
        ctx.close()
    browser.close()
print('reels-board OK')
