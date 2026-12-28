"""인스타 팝업·미리보기 QA: 우리 글 직접 재생, 영상 주소 없음 → 썸네일+원본, 사진 여러 장, 남의 글·서버 오류 → 삽입 화면. 모든 요청 가로챔."""
import json, mimetypes, os, sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

SITE = Path(__file__).resolve().parent.parent
SVG = b'<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640"><rect width="360" height="640" fill="#46a"/></svg>'
V = 'https://scontent.cdninstagram.com/'
MEDIA = {
    'OURS1': {'found': True, 'items': [{'video': True, 'url': V + 'a.mp4', 'thumb': V + 'a.svg'}]},
    'MUSIC': {'found': True, 'items': [{'video': True, 'url': '', 'thumb': V + 'a.svg'}]},
    'ALBUM': {'found': True, 'items': [{'video': False, 'url': V + 'a.svg', 'thumb': ''}] * 3},
    'OTHER': {'found': False}, 'SLOW': {'found': False}, 'FRESH': {'found': True, 'items': [{'video': False, 'url': V + 'a.svg', 'thumb': ''}]}, 'ERROR': {'error': '토큰 만료'},
}
out = sys.argv[1] if len(sys.argv) > 1 else ''
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None, args=['--no-sandbox'])
    for w, h in [(1440, 1000), (390, 844)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', service_workers='block')
        install(ctx)
        asked = []
        def route(rt):
            u = urlsplit(rt.request.url)
            if u.hostname == '127.0.0.1':
                p = SITE / (u.path.lstrip('/') or 'index.html')
                return rt.fulfill(status=200, path=str(p), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if p.is_file() else rt.fulfill(status=404, body='')
            if u.hostname == 'www.instagram.com': return rt.fulfill(status=200, content_type='text/html', body='<p>EMBED</p>')
            if u.path.endswith('.svg'): return rt.fulfill(status=200, content_type='image/svg+xml', body=SVG)
            if u.path.endswith('.mp4'): return  # 응답 대기 상태로 둠(재생기 표시만 확인)
            q = {k: v[0] for k, v in parse_qs(u.query).items()}
            if q.get('action') == 'igMedia': asked.append(q['media'])
            if q.get('media') == 'SLOW': return  # 답하지 않음
            if q.get('action') == 'igAll': return rt.fulfill(status=200, content_type='application/json', body=json.dumps({'media': {'BULK1': MEDIA['OURS1']['items']}}), headers={'Access-Control-Allow-Origin': '*'})
            if q.get('action') in ('igMedia', 'content'):
                j = MEDIA[q['media']] if q['action'] == 'igMedia' else {'updated': '', 'instagram': {'configured': True, 'accounts': []}, 'hongzz': [], 'plan': [], 'arskin': [[TODAY, '검수 게시물', 'https://www.instagram.com/reel/OURS1/', '1', '1', '1']]}
                return rt.fulfill(status=200, content_type='application/json', body=json.dumps(j), headers={'Access-Control-Allow-Origin': '*'})
            return rt.fallback()
        ctx.route('**/*', route)
        page = ctx.new_page(); page.set_default_timeout(8000); page.goto('http://127.0.0.1:4783/', wait_until='networkidle')
        own = [[TODAY, 'x', f'https://www.instagram.com/reel/{c}/'] for c in ('OURS1', 'MUSIC', 'ALBUM', 'ERROR')]
        page.evaluate("o=>{localStorage['c:content']=JSON.stringify({hongzz:[],plan:[],arskin:o})}", own)
        def pop(code):
            page.evaluate("c=>{const a=document.createElement('a');a.href='https://www.instagram.com/reel/'+c+'/';document.body.append(a);a.click();a.remove()}", code)
            page.locator('.reel-pop').wait_for(); page.locator('.ig-wait').wait_for(state='detached')
            page.wait_for_timeout(250)
            if out: page.screenshot(path=f'{out}-{w}-{code}.png')
            r = page.evaluate("()=>{const q=s=>document.querySelectorAll('.reel-pop '+s).length,b=document.querySelector('.ig-view').getBoundingClientRect();return {video:q('video'),img:q('img'),frame:q('iframe'),note:q('.ig-note a'),h:b.height,over:document.querySelector('.reel-box').scrollHeight-document.querySelector('.reel-box').clientHeight}}")
            page.keyboard.press('Escape'); assert page.locator('.reel-pop').count() == 0
            assert r['h'] > 500 and r['over'] <= 1, r; return r
        r = pop('OURS1'); assert (r['video'], r['frame']) == (1, 0), r
        r = pop('MUSIC'); assert (r['video'], r['img'], r['note'], r['frame']) == (0, 1, 1, 0), r
        r = pop('ALBUM'); assert (r['img'], r['frame']) == (3, 0), r
        r = pop('FRESH'); assert (r['img'], r['frame']) == (1, 0), r  # 목록에 아직 없는 우리 새 글
        n = len(asked); pop('OURS1'); assert len(asked) == n, '받은 주소는 다시 묻지 않아야 함'
        # 다른 계정 글은 서버 답이 없어도 바로 삽입 화면
        page.evaluate("()=>{const a=document.createElement('a');a.href='https://www.instagram.com/reel/SLOW/';document.body.append(a);a.click();a.remove()}")
        assert page.locator('.reel-pop iframe').count() == 1 and page.locator('.ig-wait').count() == 0; page.keyboard.press('Escape')
        for c in ('OTHER', 'ERROR'): r = pop(c); assert (r['frame'], r['video']) == (1, 0), r
        # 미리 받은 묶음 + 마우스 올리기: 서버에 묻지 않고 누른 뒤 0.1초 안에 썸네일이 보인다
        page.wait_for_function("()=>localStorage['c:ig']", timeout=12000); n = len(asked)
        page.evaluate("()=>{const a=document.createElement('a');a.id='bulk';a.href='https://www.instagram.com/reel/BULK1/';a.textContent='링크';a.style.cssText='position:fixed;left:40%;top:40%;z-index:99999;background:#fff';document.body.append(a)}")
        page.locator('#bulk').hover(); page.locator('.reel-warm video').wait_for(state='attached'); page.wait_for_timeout(300)
        assert page.locator('.reel-pop').count() == 0 and page.evaluate("document.querySelector('.reel-warm video').autoplay") is False
        ms, shown = page.evaluate("()=>new Promise(r=>{const a=document.querySelector('#bulk'),t=performance.now();a.click();requestAnimationFrame(()=>requestAnimationFrame(()=>r([performance.now()-t,getComputedStyle(document.querySelector('.reel-pop')).opacity])))})")
        st = (page.locator('.reel-pop video').is_visible(), page.locator('.reel-warm').count(), asked[n:]); assert st == (True, 0, []) and shown == '1', (st, shown); print(w, '팝업 표시', round(ms), 'ms'); assert ms < 100, ms
        page.keyboard.press('Escape'); page.evaluate("document.querySelector('#bulk').remove()")
        # 만료된 주소는 쓰지 않고 새로 받는다
        page.evaluate("()=>{const s=JSON.parse(localStorage['c:ig']);s.m={OURS1:[{video:true,url:'https://scontent.cdninstagram.com/a.mp4?oe=5F000000',thumb:''}]};localStorage['c:ig']=JSON.stringify(s)}"); page.reload(wait_until='networkidle')
        n = len(asked); r = pop('OURS1'); assert len(asked) == n + 1 and r['video'] == 1, r
        # 콘텐츠 스튜디오 상세 미리보기(shadow DOM)도 같은 모듈
        page.evaluate("document.querySelector('#sidebar [data-view=calendar]').click()")
        page.wait_for_function("()=>!document.querySelector('#contentHub').shadowRoot?.querySelector('#v-ana')?.disabled"); page.locator('#contentHub [data-ck-id]').first.click(); page.locator('#contentHub [data-preview]').click()
        page.locator('#contentHub .embed.ig-view video').wait_for()
        # 바깥 화면의 .main 규칙이 안쪽 격자에 새지 않아야 함: 넓은 화면은 캘린더(넓게) 왼쪽 + 상세 오른쪽 같은 줄
        cal, panel = page.locator('#contentHub #calView > *').first.bounding_box(), page.locator('#contentHub #panel').bounding_box()
        if w > 1100: assert cal['width'] > panel['width'] and cal['x'] < panel['x'] and abs(cal['y'] - panel['y']) < 80, (cal, panel)
        assert page.locator('#contentHub .embed.ig-view').bounding_box()['height'] >= 500
        if out: page.locator('#contentHub .embed').scroll_into_view_if_needed(); page.screenshot(path=f'{out}-{w}-hub.png')
        ctx.close()
    browser.close()
print('ig-view OK')
