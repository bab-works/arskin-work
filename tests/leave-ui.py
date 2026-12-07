"""Synthetic identity tests; intercept all external calls, never writes real Sheets."""
from playwright.sync_api import sync_playwright
from browser_fixtures import install,TODAY
from pathlib import Path
out=Path('/tmp/arskin-leave-review');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mgr in [False,True]:
  for width in [390,1440]:
   c=b.new_context(viewport={'width':width,'height':900})
   identity=None if mgr else dict(me='테스트 간호',admin=False,marketer=False,offboard=False,deny=[],ro=[])
   ls=[dict(id='own',who='테스트 간호',date=TODAY,kind='오프',src='off',memo='오프표'),dict(id='other',who='테스트 상담',date=TODAY,kind='연차')]
   install(c,identity=identity,leaves=ls)
   page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto('http://127.0.0.1:3000',wait_until='networkidle')
   page.locator('#menuBtn').click() if width<1100 else None
   page.locator('#sidebar [data-view=hospital]').first.click()
   page.locator('#hospitalHub .hosp-cal').wait_for()
   page.wait_for_function("!document.documentElement.classList.contains('drawer-open')")
   page.wait_for_timeout(350)
   host=page.locator('#hospitalHub')
   assert not errors,errors
   if mgr:
    assert host.locator('.ac-add').is_visible()
    assert host.locator('.lv-form').count()==1
    assert host.locator('.lv-lists').count()==1
    assert host.locator('.lv-log').count()==1
    host.locator('.ac-add').click()
    assert page.locator('.hosp-pop').get_by_text('오프',exact=True).count()==1
    page.locator('.hosp-pop [data-x]').click()
   else:
    assert '테스트 상담' not in host.inner_text()
    for selector in ['.ac-add','.lv-form','.lv-staff','.lv-lists','.lv-log','.ac-del']:
     assert host.locator(selector).count()==0,selector
    assert '오프' in host.inner_text()
    assert host.locator('.lv-total').inner_text()=='0'
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.screenshot(path=str(out/f'{"admin" if mgr else "staff"}-{width}.png'),full_page=True)
   print('PASS', 'admin' if mgr else 'staff',width)
   c.close()
 b.close()
