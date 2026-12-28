"""릴스 보드 QA(일간보고서 · 원장님 워크시트 위쪽의 접는 보드): 접기·펼치기, 단계 넘기면 시트(reelsStep) + 오늘 완료 업무(변동업무 완료 행). 모든 요청 가로챔."""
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
    dict(row=12, title='검수 마케터 직접', kind='', type='내부촬영', shot=False, edit=False, at=d(1), ref=''),
    dict(row=13, title='검수 미배치 기획', kind='국내', type='미배치', shot=False, edit=False, at='', ref=''),
    dict(row=14, title='검수 국외 릴스', kind='영어', type='릴스촬영', shot=False, edit=False, at=d(2), ref=''),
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
            if a in ('reelsStep', 'upsert', 'planRename', 'reelsType', 'reelsAdd', 'reelsReject', 'reelsDelete'):
                calls.append(b); return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'link': '', 'row': 99}), headers={'Access-Control-Allow-Origin': '*'})
            return rt.fallback()
        ctx.route('**/*', route)
        page = ctx.new_page(); page.set_default_timeout(8000)
        page.goto(URL, wait_until='networkidle')
        page.evaluate("document.querySelector('#sidebar [data-view=daily]').click()")
        page.locator('.rb-toggle').wait_for()
        # 처음엔 접힘(요약 한 줄), 펼치면 기억
        assert page.locator('.rb-fold').bounding_box()['height'] < 1 and '촬영본 보유 1' in page.locator('.rb-sum').inner_text().replace('\n', ' ')
        assert not page.locator('#sec-릴스업무').count(), '릴스 업무 칸은 보드로 대체'
        page.locator('.rb-toggle').click(); page.wait_for_timeout(100)
        assert page.locator('.rb-toggle').get_attribute('aria-expanded') == 'true' and page.locator('.rb-fold').bounding_box()['height'] > 150
        assert page.evaluate("localStorage.reelsBoardOpen") == '1'
        if vw[0] == 1440: assert page.locator('.rb').bounding_box()['y'] < page.locator('#sharedcal').bounding_box()['y']
        assert page.locator('.rb-card').count() == 5 and page.locator('.rb-col').count() == 5
        assert [t.split('\n')[0].rstrip('0123456789') for t in page.locator('.rb-col h3').all_inner_texts()] == ['미배치', '숙제', '내부촬영', '촬영본 보유', '업로드']
        lane = lambda g, k: page.locator(f'.rb-lane[data-g="{g}"][data-kind="{k}"]')
        assert lane(1, '국내').locator('.rb-card').count() == 1 and lane(1, '영어').locator('.rb-card').count() == 0
        assert '검수 마케터 직접' in lane(2, '국내').inner_text() and '검수 국외 릴스' in lane(2, '영어').inner_text(), '타겟팅이 비면 국내'
        first = page.locator('.rb-col[data-g="3"] .rb-card').first
        assert '검수 보유본 오래됨' in first.inner_text() and 'D+16' in first.inner_text(), first.inner_text()
        assert page.locator('.rb-card.a2').count() >= 1
        if out: page.wait_for_timeout(300); page.screenshot(path=f'{out}-{vw[0]}.png')
        if vw[0] == 1440:
            def drag(title, target, check=None):
                b = page.locator('.rb-card', has_text=title).bounding_box(); t = target.bounding_box()
                page.mouse.move(b['x'] + 30, b['y'] + b['height'] / 2); page.mouse.down(); page.mouse.move(b['x'] + 60, b['y'] + 20, steps=3)
                page.mouse.move(t['x'] + t['width'] / 2, t['y'] + t['height'] - 20, steps=8)
                if check: check()
                page.mouse.up(); page.wait_for_timeout(1500)
            col = lambda g: page.locator(f'.rb-col[data-g="{g}"]')
            acts = lambda a: [c for c in calls if c.get('action') == a]
            # 보유 → 업로드: 편집 + 업로드
            def over():
                assert page.locator('.rb-col.drop[data-g="4"]').count() == 1
                # 끄는 동안 보드가 반투명해지면 뒤 화면이 겹쳐 보인다(공통 .dragging 규칙과 이름 충돌 재발 방지)
                assert page.evaluate("getComputedStyle(document.querySelector('.rb')).opacity") == '1', '끄는 동안 보드가 반투명함'
                if out: page.screenshot(path=f'{out}-drag.png')
            drag('검수 보유본 오래됨', col(4), over)
            assert [(c['step'], c['on'], str(c['row'])) for c in acts('reelsStep')] == [('편집', True, '10'), ('업로드', True, '10')], calls
            rows = [r for c in acts('upsert') for r in c['rows']]
            assert any(r['section'] == '변동업무' and r['status'] == 'done' and '검수 보유본 오래됨' in r['text'] for r in rows), rows
            assert any(r['section'] == '릴스업무' and r['col'] == 'plan:10' and r['start'] == '촬영,편집' for r in rows), rows
            assert col(4).locator('.rb-card', has_text='검수 보유본 오래됨').count() == 1
            # 되돌리기: 업로드 → 보유
            calls.clear(); drag('검수 보유본 오래됨', col(3))
            assert [(c['step'], c['on']) for c in acts('reelsStep')] == [('업로드', False), ('편집', False)] and not acts('reelsType'), calls
            # 국내 → 국외: 타겟팅만 바뀌고 방식은 그대로. 제자리에 놓으면 아무것도 저장하지 않는다
            calls.clear(); drag('검수 국외 릴스', lane(2, '영어')); assert not calls, calls
            drag('검수 국외 릴스', lane(2, '국내')); assert [(c['type'], c['kind']) for c in acts('reelsType')] == [('릴스촬영', '국내')] and not acts('reelsStep'), calls
            assert lane(2, '국내').locator('.rb-card', has_text='검수 국외 릴스').count() == 1
            # 미배치 → 숙제 국외 → 내부촬영 국내 → 미배치
            calls.clear(); drag('검수 미배치 기획', lane(1, '영어')); drag('검수 미배치 기획', lane(2, '국내')); drag('검수 미배치 기획', col(0))
            assert [(c['type'], c.get('kind')) for c in acts('reelsType')] == [('숙제', '영어'), ('내부촬영', '국내'), ('미배치', None)] and not acts('reelsStep'), calls
            # 제목 고치기
            page.locator('.rb-card .rb-t', has_text='검수 마케터 직접').click(); page.keyboard.press('End'); page.keyboard.type(' 수정'); page.keyboard.press('Enter'); page.wait_for_timeout(800)
            rn = [c for c in calls if c.get('action') == 'planRename']
            assert rn and rn[-1]['title'] == '검수 마케터 직접 수정' and str(rn[-1]['row']) == '12', rn
            # 링크 팝업은 보드 위에
            page.locator('.rb-card', has_text='검수 보유본 오래됨').locator('.rb-ln').click(); page.locator('.reel-pop').wait_for()
            if out: page.screenshot(path=f'{out}-pop.png')
            page.keyboard.press('Escape'); page.wait_for_timeout(300)
            # 추가(Enter) → 영상 기획 + 내부촬영 카드
            page.locator('.rb-add').fill('검수 새 릴스'); page.keyboard.press('Enter'); page.wait_for_timeout(500)
            assert [c for c in calls if c.get('action') == 'reelsAdd'][-1]['title'] == '검수 새 릴스'
            assert lane(2, '국내').locator('.rb-card', has_text='검수 새 릴스').count() == 1 and page.locator('.rb-add').input_value() == ''
            # 쓰는 중에 화면을 다시 그려도 글자가 남는다
            page.locator('.rb-add').fill('쓰는 중'); page.evaluate("document.querySelector('#btnCollapse').click()"); page.wait_for_timeout(200)
            assert page.locator('.rb-add').input_value() == '쓰는 중'; page.locator('.rb-add').fill('')
            # ⋯ 기각 · 삭제(확인 창)
            for name, act in (('기각', 'reelsReject'), ('삭제', 'reelsDelete')):
                title = '검수 새 릴스' if name == '기각' else '검수 미배치 기획'
                page.locator('.rb-card', has_text=title).locator('.rb-more-btn').click(); page.locator('.rb-menu').get_by_text(name).click()
                page.locator('.ask-dlg [data-v="1"]').click(); page.wait_for_timeout(500)
                assert [c for c in calls if c.get('action') == act] and not page.locator('.rb-card', has_text=title).count(), name
            # 원장님 워크시트: 같은 보드. 원장님 시트에는 아무것도 쓰지 않고 릴스 담당자 시트의 릴스업무 행만 고친다
            page.evaluate("document.querySelector('#sidebar [data-view=director]').click()"); page.wait_for_timeout(1000)
            assert page.locator('.rb').is_visible() and page.locator('.rb-col').count() == 5
            calls.clear(); drag('검수 원장님 숙제', col(3))
            ups = [(c['who'], r['section'], r.get('start')) for c in calls if c.get('action') == 'upsert' for r in c['rows']]
            assert ('전성환', '릴스업무', '촬영') in ups and not any(w == '원장님' and s in ('릴스업무', '변동업무') for w, s, _ in ups), ups
            # 다른 마케터 보고서에는 보드가 없다
            page.evaluate("document.querySelector('#sidebar [data-view=daily]').click()"); page.wait_for_timeout(500)
            page.locator('#subnav button', has_not_text='미스타전').first.click(); page.wait_for_timeout(600)
            assert page.locator('.rb').is_hidden()
        ctx.close()
    browser.close()
print('reels-board OK')
