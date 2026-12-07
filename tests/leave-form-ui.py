"""Local synthetic form + print document tests, no real API writes."""
from playwright.sync_api import sync_playwright
from browser_fixtures import install
from pathlib import Path
out=Path('/tmp/arskin-leave-form');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1440]:
  c=b.new_context(viewport={'width':width,'height':900},reduced_motion='reduce')
  requests=install(c,identity=dict(me='테스트 간호',admin=False,offboard=False,marketer=False,deny=[],ro=[]))
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:3000',wait_until='networkidle')
  if width<1100:page.locator('#menuBtn').click()
  page.locator('#sidebar [data-view=hospital]').first.click()
  page.locator('.lv-form-open').click()
  dlg=page.locator('.leave-form-dialog');assert dlg.is_visible()
  assert dlg.locator('[name=name]').input_value()=='테스트 간호'
  assert page.locator('#hospitalHub .ac-add').count()==0 # form isn't leave registration
  dlg.locator('[name=name]').fill('인쇄 테스트')
  dlg.locator('[name=position]').fill('사원')
  dlg.locator('[name=start]').fill('2026-12-10')
  dlg.locator('[name=end]').fill('2026-12-11')
  assert dlg.locator('[name=days]').input_value()=='2'
  dlg.locator('[name=kind]').select_option('오전 반차')
  assert dlg.locator('[name=days]').input_value()=='1'
  dlg.locator('[name=reason]').fill('<script>나쁜 코드</script> 개인 사정')
  page.wait_for_function("document.querySelector('.leave-form-dialog iframe').contentDocument.body.textContent.includes('개인 사정')")
  frame=page.frames[1];assert frame.locator('script').count()==0
  assert '인쇄 테스트' in frame.locator('body').inner_text()
  assert '2026. 12. 10 ~ 2026. 12. 11' in frame.locator('body').inner_text()
  # Date constraints stop print before invoking browser print.
  dlg.locator('[name=end]').fill('2026-12-09')
  assert not dlg.locator('form').evaluate('(f)=>f.checkValidity()')
  dlg.locator('[name=end]').fill('2026-12-11')
  page.wait_for_function("!document.querySelector('.lf-inputs [type=submit]').disabled")
  frame.evaluate('() => { window.printCalled=0; window.print=()=>{window.printCalled++}; }')
  dlg.locator('[type=submit]').click()
  assert frame.evaluate('window.printCalled')==1, {'invalid':dlg.locator(':invalid').evaluate_all('(els)=>els.map(e=>[e.name,e.validationMessage,e.value])'),'error':dlg.locator('.lf-error').inner_text(),'frames':len(page.frames),'printed':frame.evaluate('window.printCalled')}
  assert not [r for r in requests if r.get('action') in ['leaveAdd','leaveDelete','staffSave']]
  assert dlg.evaluate('(e)=>e.scrollWidth<=e.clientWidth')
  page.screenshot(path=str(out/f'form-{width}.png'),full_page=True)
  if width==1440:
   html=frame.content();printpage=c.new_page();printpage.set_content(html);printpage.emulate_media(media='print')
   printpage.pdf(path=str(out/'leave-form.pdf'),format='A4',prefer_css_page_size=True,print_background=True)
   printpage.screenshot(path=str(out/'print.png'),full_page=True)
  dlg.locator('.lf-close').click();assert dlg.count()==0
  assert page.locator('.lv-form-open').evaluate('(e)=>e===document.activeElement')
  page.locator('.lv-form-open').click();page.keyboard.press('Escape');assert page.locator('.leave-form-dialog').count()==0
  assert not errors,errors
  print('PASS: form entry, dates, preview escaping, print invocation, no API writes, close/focus',width)
  c.close()
 b.close()
