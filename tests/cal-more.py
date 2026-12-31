"""콘텐츠 캘린더 「+N개」: 칸이 아래로 늘어 전부 보이고, 글을 눌러도 펼친 채, 접기로 되돌아옴. 실행: python3 -m http.server 4783 & python3 tests/cal-more.py"""
import json, os, sys
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

out = sys.argv[1] if len(sys.argv) > 1 else ''
rows = [[TODAY, f'검수 게시물 {i}', f'https://www.instagram.com/reel/POST{i}/', '1', '1', '1'] for i in range(11)]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None, args=['--no-sandbox'])
    for w, h in [(1440, 1000), (390, 844)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', service_workers='block')
        install(ctx)
        ctx.route('**/*action=content*', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'},
            body=json.dumps({'updated': '', 'instagram': {'configured': True, 'accounts': []}, 'hongzz': [], 'plan': [], 'arskin': rows})))
        page = ctx.new_page(); page.set_default_timeout(8000); page.goto('http://127.0.0.1:4783/', wait_until='networkidle')
        page.evaluate("document.querySelector('#sidebar [data-view=calendar]').click()")
        if w < 600: page.locator("#contentHub [data-mweek]").click()  # 휴대폰은 주간 목록이 기본
        day = page.locator(f'#contentHub .ck-its[data-ck-date="{TODAY}"]'); items = day.locator('.ck-it:visible'); more = day.locator('.ck-more')
        more.wait_for(); assert items.count() == 4; before = day.bounding_box()['height']
        more.click(); assert items.count() == 11 and more.inner_text() == '접기' and day.bounding_box()['height'] > before + 80
        items.nth(10).click(); assert items.count() == 11  # 상세를 열어도 펼친 채
        week = day.locator('xpath=..').bounding_box(); last = items.nth(10).bounding_box()
        assert last['y'] + last['height'] <= week['y'] + week['height'] + 1, (last, week)  # 다음 주와 겹치지 않음
        if out: day.scroll_into_view_if_needed(); page.screenshot(path=f'{out}-{w}.png')
        more.click(); assert items.count() == 4
        ctx.close()
    browser.close()
print('cal-more OK')
