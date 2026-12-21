"""공용 캘린더 일정 시간이 바뀌면(다른 기기·주기 갱신) 새로고침 없이 타임라인에 반영. 모의 데이터만 사용."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

SITE = Path(__file__).resolve().parent.parent
WHO = '박선희'
shared = {'ev1': dict(id='ev1', section='일정', text='검수 회의', date=TODAY, status='', col='', start='10:00', end='11:00', order='-'),
          'ev2': dict(id='ev2', section='일정', text='검수 종료없음', date=TODAY, status='', col='', start='15:00', end='', order='-')}

def route(rt):
    req, u = rt.request, urlsplit(rt.request.url)
    if u.hostname == '127.0.0.1':
        p = SITE / (u.path.lstrip('/') or 'index.html')
        if not p.is_file(): return rt.fulfill(status=404, body='')
        return rt.fulfill(status=200, path=str(p), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
    if u.hostname != 'script.google.com': return rt.abort()
    body = json.loads(req.post_data) if req.method == 'POST' else {k: v[0] for k, v in parse_qs(u.query).items()}
    if body.get('action'): return rt.fallback()
    rows = list(shared.values()) if body.get('who') == '공통' else [dict(id='t1', section='변동업무', text='검수 업무', date=TODAY, status='doing', col='', start='', end='')] if body.get('who') == WHO else None
    if rows is None: return rt.fallback()
    rt.fulfill(status=200, content_type='application/json', body=json.dumps({'rows': rows}), headers={'Access-Control-Allow-Origin': '*'})

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox', '--single-process', '--disable-gpu'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 1200}, service_workers='block')
    install(ctx, dict(me=WHO, admin=False, marketer=True, staff=[dict(name=WHO, alias='써니', team='마케팅')]))
    ctx.route('**/*', route)
    page = ctx.new_page(); page.set_default_timeout(7500)
    page.goto('http://127.0.0.1:4782/', wait_until='networkidle')
    page.wait_for_timeout(800); page.keyboard.press('Escape')  # 아침 일정 요약 창 닫기
    page.locator('#sidebar [data-view=daily]').first.click()
    blk = page.locator('#timeline .tl-shared', has_text='검수 회의')
    blk.wait_for(); assert '10:00~11:00' in blk.inner_text()
    assert '15:00~16:00' in page.locator('#timeline .tl-shared', has_text='검수 종료없음').inner_text()
    shared['ev1'].update(start='13:00', end='14:30')  # 다른 팀원이 시간 변경
    page.evaluate("dispatchEvent(new Event('focus'))")
    page.wait_for_function("[...document.querySelectorAll('#timeline .tl-shared')].some(e => e.textContent.includes('13:00~14:30'))")
    print('PASS shared → timeline sync')
    b.close()
