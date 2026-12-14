"""Regression QA. Chromium + Playwright; intercept every request; no production credentials/data."""
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

SITE = Path(__file__).resolve().parent.parent
URL = 'http://127.0.0.1:4782/'
SOURCE = '검수 변동업무 A'
PARENT = '검수 변동업무 B'
WHO = '박선희'


def fixture(context):
    install(context, dict(me=WHO, admin=False, marketer=True, staff=[dict(name=WHO, alias='써니', team='마케팅')]))
    db, calls, flags = {}, [], {'fail': False}

    def task(i, section, text, start='', end=''):
        db[i] = dict(id=i, section=section, text=text, date=TODAY, status='doing', col='', start=start, end=end)

    task('qa-a', '변동업무', SOURCE)
    task('qa-b', '변동업무', PARENT)
    for i in range(5):
        task(f'overlap-{i}', '타임라인', f'검수 겹침 {i}', '14:00', '15:00')

    def route(rt):
        req, u = rt.request, urlsplit(rt.request.url)
        if u.hostname == '127.0.0.1':
            p = SITE / (u.path.lstrip('/') or 'index.html')
            if not p.is_file():
                return rt.fulfill(status=404, body='')
            return rt.fulfill(status=200, path=str(p), content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
        if u.hostname != 'script.google.com':
            return rt.abort()
        body = json.loads(req.post_data) if req.method == 'POST' else {k:v[0] for k,v in parse_qs(u.query).items()}
        action = body.get('action')
        if action in ('upsert','delete'):
            calls.append(body)
            if flags['fail']:
                flags['fail'] = False
                result = {'error': 'QA mock write failure'}
            else:
                if action == 'upsert':
                    for row in body.get('rows', []):
                        if body.get('who') == WHO:
                            db[row['id']] = row
                else:
                    for key in body.get('ids', []):
                        db.pop(key.rsplit('|',1)[-1], None)
                result = {'ok': True}
        elif not action and body.get('who') == WHO:
            result = {'rows': list(db.values())}
        else:
            return rt.fallback()
        return rt.fulfill(status=200, content_type='application/json', body=json.dumps(result), headers={'Access-Control-Allow-Origin':'*'})

    context.route('**/*', route)
    return db, calls, flags


def report(page, mobile):
    page.goto(URL, wait_until='networkidle')
    page.locator(('.bottomnav' if mobile else '#sidebar') + ' [data-view=daily]').first.click()
    if mobile:
        page.locator('.daily-panes [data-pane=timeline]').tap()
    page.locator('#tlAdd').wait_for()


def saved(page):
    page.wait_for_function("document.querySelector('#saveState').textContent.includes('저장됨')")


def drag_start(page):
    src = page.locator('#report [data-id="qa-a"] .drag')
    src.scroll_into_view_if_needed()
    box = src.bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 8, y)


def hover_parent(page):
    t = page.locator('#report [data-id="qa-b"]').bounding_box()
    page.mouse.move(t['x'] + t['width']*.55, t['y'] + t['height']/2)
    page.locator('.nest-target').wait_for()


def timeline_place(page, y):
    box = page.locator('#timeline .tl-grid').bounding_box()
    page.mouse.move(box['x'] + box['width']*.65, box['y'] + y)
    page.locator('#timeline .tl-drop').wait_for()


def related(db):
    return [x for x in db.values() if x['section']=='타임라인' and x.get('origin')=='tl-qa-a']


with sync_playwright() as pw:
    for width in (1440,390):
        mobile = width < 500
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox','--single-process','--disable-gpu'])
        context = browser.new_context(viewport={'width':width,'height':1250 if not mobile else 900}, has_touch=mobile, is_mobile=mobile, reduced_motion='reduce', service_workers='block')
        db, calls, flags = fixture(context)
        page = context.new_page()
        page.set_default_timeout(7500)
        report(page,mobile)
        overlap = page.locator('#timeline .tl-block:not(.ghost)').evaluate_all("(els)=>els.filter(e=>e.textContent.includes('검수 겹침')).map(e=>({x:e.offsetLeft,w:e.offsetWidth})).sort((a,b)=>a.x-b.x)")
        assert len(overlap)==5 and all(a['x']+a['w']<=b['x'] for a,b in zip(overlap,overlap[1:])), overlap
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        if mobile:
            assert page.locator('.tl-scroll').evaluate('e=>e.scrollWidth>e.clientWidth'), 'mobile should scroll inside timeline'
        if not mobile:
            drag_start(page); hover_parent(page); timeline_place(page,100)
            assert page.locator('.nest-target').count()==0
            page.mouse.up(); saved(page)
            assert db['qa-a']['section']=='변동업무' and len(related(db))==1
            existing_id = related(db)[0]['id']; initial_start = related(db)[0]['start']

            flags['fail'] = True
            drag_start(page); timeline_place(page,205); page.mouse.up()
            page.get_by_text('저장 실패 1건 · 다시 저장',exact=True).wait_for()
            assert related(db)[0]['id']==existing_id and related(db)[0]['start']==initial_start
            assert all(q['action']!='delete' for q in calls), calls
            page.locator('#saveState').click(); saved(page)
            assert len(related(db))==1 and related(db)[0]['id']==existing_id and related(db)[0]['start']!=initial_start
            n=len(calls)
            drag_start(page); timeline_place(page,205); page.mouse.up()
            assert page.get_by_text('이미 이 시간에 있어요',exact=True).is_visible() and len(calls)==n

            drag_start(page); timeline_place(page,250); page.keyboard.press('Escape')
            assert not page.locator('.drag-ghost, .tl-drop, .drop-ph, .nest-target').count()
            page.mouse.up()
            assert len(calls)==n
            drag_start(page); timeline_place(page,270)
            page.evaluate("dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:1,pointerType:'mouse'}))")
            assert not page.locator('.drag-ghost, .tl-drop, .drop-ph, .nest-target').count()
            page.mouse.up()
            assert len(calls)==n
            # An intentional release on the highlighted parent must still nest.
            drag_start(page); hover_parent(page)
            t=page.locator('.nest-target').bounding_box()
            page.mouse.move(t['x']+t['width']*.55,t['y']+t['height']/2); page.mouse.up()
            page.locator('#report .subtask[data-id=qa-a]').wait_for(); saved(page)
            assert db['qa-a']['section']=='하위업무' and db['qa-a']['col']=='qa-b'
        page.locator('#tlAdd').click()
        page.locator('#beTitle').fill('검수 수동 블록')
        page.locator('#beStart').fill('12:00'); page.locator('#beEnd').fill('11:00')
        page.locator('#beSave').click()
        page.get_by_text('종료 시각이 시작보다 뒤여야 합니다',exact=True).wait_for()
        page.locator('#beEnd').fill('13:00'); page.locator('#beSave').click(); saved(page)
        assert any(x['text']=='검수 수동 블록' for x in db.values())
        print('PASS',width,'px',flush=True)
        browser.close()
