"""Archive and restore using a fake Apps Script endpoint; never writes live."""
import json
import os
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright
from browser_fixtures import install, TODAY

WIDTH = int(os.environ.get('WIDTH', 1440))
THEME = os.environ.get('THEME', 'light')
BASE = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:8149')
event = {'id': 'fixture-archive', 'title': '[이벤트] 보관 테스트', 'body': '원본 공지와 첨부는 남아 있어요',
         'at': TODAY+' 09:00', 'from': TODAY, 'to': TODAY, 'pin': True, 'event': True, 'country': '한국',
         'by': '전성환'}
other = {**event, 'id':'remain', 'title':'다른 공지', 'event':False}
active, archived, ops = [event,other], [], []
flags = dict(can=True, fail=True, capability=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'], args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
    ctx = browser.new_context(viewport={'width':WIDTH,'height':930}, is_mobile=WIDTH < 600, has_touch=WIDTH < 600, color_scheme=THEME)
    ctx.add_init_script("localStorage.theme = " + json.dumps(THEME))
    install(ctx)
    def handle(route):
        request = route.request
        if urlparse(request.url).hostname != 'script.google.com' or request.method != 'POST':
            return route.fallback()
        data = json.loads(request.post_data)
        if data.get('action') != 'notice':
            return route.fallback()
        op = data.get('op')
        response = {'notices':active, 'can':flags['can']}
        if flags['can'] and flags['capability']:
            response['archived'] = archived
        if op != 'list':
            ops.append((op,data.get('id')))
            if flags['fail']:
                response = {'error':'테스트 저장 실패'}
            elif op == 'archive':
                active.remove(event); archived.append(event)
            elif op == 'restore':
                archived.remove(event); active.insert(0,event)
        route.fulfill(status=200, content_type='application/json', body=json.dumps(response), headers={'Access-Control-Allow-Origin':'*'})
    ctx.route('**/*', handle)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE+'/#notice')
    row = page.locator('.nt-title[data-id=fixture-archive]')
    ev = page.locator('.nte-card[data-nid=fixture-archive]')
    expect(ev).to_be_visible()
    row.click()
    expect(page.locator('[data-del=fixture-archive]')).to_be_visible()
    page.locator('[data-edit=fixture-archive]').click()
    editor = page.locator('.nt-edit')
    editor.locator('textarea').fill('아직 저장하지 않은 초안')
    editor.get_by_role('button', name='보관').click()
    dialog = page.get_by_role('dialog')
    expect(dialog).to_contain_text('저장하지 않은')
    dialog.get_by_role('button',name='취소').click()
    expect(dialog).to_have_count(0)
    assert ops == []
    editor.get_by_role('button',name='보관').click()
    dialog.get_by_role('button',name='보관').click()
    expect(page.get_by_role('alert')).to_contain_text('테스트 저장 실패')
    expect(editor.locator('textarea')).to_have_value('아직 저장하지 않은 초안')
    expect(row).to_be_visible()
    flags['fail'] = False
    editor.get_by_role('button',name='보관').click()
    dialog.get_by_role('button',name='보관').click()
    expect(row).to_have_count(0)
    expect(ev).to_have_count(0)
    box = page.locator('.nt-archive')
    expect(box).to_contain_text('1개')
    expect(box).to_have_attribute('open','')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(BASE+'/?screen=clinic')
    expect(page.locator('[data-nt-open=remain]')).to_be_visible()
    expect(page.locator('[data-nt-open=fixture-archive]')).to_have_count(0)
    page.goto(BASE+'/#notice')
    if not box.evaluate('(e) => e.open'):
        box.locator('summary').first.click()
    box.locator('.nt-archived-entry summary').click()
    expect(box.get_by_text('원본 공지와 첨부는 남아 있어요')).to_be_visible()
    box.get_by_role('button',name='공지 복원').click()
    expect(row).to_be_visible()
    expect(row.get_by_text('고정')).to_be_visible()
    expect(ev).to_be_visible()
    assert ops == [('archive',event['id']),('archive',event['id']),('restore',event['id'])]
    flags['can'] = False
    page.reload()
    expect(row).to_be_visible()
    expect(box).to_have_count(0)
    row.click()
    expect(page.locator('button[data-archive]')).to_have_count(0)
    flags.update(can=True, capability=False)
    page.reload()
    expect(row).to_be_visible()
    expect(box).to_have_count(0)
    assert not errors, errors
    print(f'PASS {WIDTH}px/{THEME}: cancel, failed save preserves draft, archive/home/events, restore, read-only and old server')
    browser.close()
