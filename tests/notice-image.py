"""공지 사진 넣기(쓰기·수정) 검수. 가상 데이터만 사용, 실제 서버 쓰기 없음."""
import base64, json, os
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright
from browser_fixtures import PEOPLE, install

base = os.environ.get('ARSKIN_TEST_URL', 'http://127.0.0.1:8148')
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
notices = [dict(id='n1', title='사진 공지', at='2026-12-16 09:00', by=PEOPLE[1]['name'], body='윗줄\n![사진](nimg:old1)\n아랫줄')]
seen = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/opt/pw-browsers/chromium'), args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 1440, 'height': 960})
    install(ctx)
    def fx(route):
        req = route.request
        if urlparse(req.url).hostname != 'script.google.com' or req.method != 'POST': return route.fallback()
        b = json.loads(req.post_data)
        if b.get('action') != 'notice': return route.fallback()
        seen.append(b); op = b.get('op')
        if op == 'imgPut': j = {'id': 'new1'}
        elif op == 'imgGet': j = {'mime': 'image/png', 'data': base64.b64encode(PNG).decode()}
        else:
            if op == 'edit': notices[0].update(title=b['title'], body=b['body'])
            if op == 'add': notices.append(dict(id='n2', title=b['title'], body=b['body'], at='2026-12-16 10:00', by=PEOPLE[1]['name']))
            j = {'notices': notices, 'can': True}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(j), headers={'Access-Control-Allow-Origin': '*'})
    ctx.route('**/*', fx)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/#notice')
    page.locator('.nt-title[data-id=n1]').click()
    img = page.locator('.nt-panel img.nt-img[data-nimg=old1]')
    expect(img).to_have_attribute('src', __import__('re').compile('^blob:'))
    # 수정 폼에서 사진 넣기
    page.locator('[data-edit=n1]').click()
    ta = page.locator('.nt-edit textarea')
    ta.evaluate('t => { t.selectionStart = t.selectionEnd = 2 }')
    page.locator('.nt-edit input[type=file]').set_input_files(files=[{'name': 'a.png', 'mimeType': 'image/png', 'buffer': PNG}])
    expect(ta).to_have_value(__import__('re').compile(r'윗줄\n!\[사진\]\(nimg:new1\)\n'))
    page.locator('.nt-edit button.primary').click()
    expect(page.locator('.nt-panel img[data-nimg=new1]')).to_have_attribute('src', __import__('re').compile('^blob:'))
    # 새 공지 쓰기 + 붙여넣기 대신 파일 버튼
    page.locator('.nt-write').click()
    f = page.locator('.nt-form:not(.nt-edit)')
    f.locator('input[name=title]').fill('새 사진 공지')
    f.locator('input[type=file]').set_input_files(files=[{'name': 'b.png', 'mimeType': 'image/png', 'buffer': PNG}])
    expect(f.locator('textarea')).to_have_value(__import__('re').compile(r'nimg:new1'))
    f.locator('button.primary').click()
    assert any(b.get('op') == 'add' and 'nimg:new1' in b['body'] for b in seen), seen
    assert sum(b.get('op') == 'imgPut' for b in seen) == 2
    page.screenshot(path=os.environ.get('SHOT', '/tmp/notice-image.png'))
    assert not errors, errors
    print('notice-image OK')
    browser.close()
