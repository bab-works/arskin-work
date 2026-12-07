from playwright.sync_api import sync_playwright
from browser_fixtures import install,TODAY
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mgr in [False,True]:
  c=b.new_context(viewport={'width':390,'height':900},reduced_motion='reduce')
  staff=[dict(name='테스트 간호',team='간호',pos='팀장',hired='2020-01-01'),dict(name='테스트 상담',team='상담',pos='사원',hired='2020-01-01'),dict(name='입사일 없음',team='피부')]
  leaves=[dict(id='1',who='테스트 간호',date=TODAY,kind='연차'),dict(id='2',who='테스트 간호',date=TODAY,kind='오전 반차'),dict(id='3',who='테스트 간호',date=TODAY,kind='오프'),dict(id='4',who='테스트 간호',date='2026-12-31',kind='연차'),dict(id='5',who='테스트 간호',date='2025-12-31',kind='연차')]
  install(c,identity=dict(me='테스트 간호',admin=mgr,offboard=mgr,marketer=False,staff=staff),leaves=leaves)
  page=c.new_page();page.goto('http://127.0.0.1:3000',wait_until='networkidle')
  page.locator('#menuBtn').click();page.locator('#sidebar [data-view=hospital]').first.click()
  page.locator('.lv-form-open').click();d=page.locator('.leave-form-dialog')
  def values():return [d.locator('[name='+k+']').input_value() for k in ['total','used','left']]
  assert values()==['17','1.5','15.5'],values()
  assert d.locator('[name=position]').input_value()=='팀장'
  if mgr:
   d.locator('[name=name]').fill('테스트 상담');assert values()==['17','0','17'];assert d.locator('[name=position]').input_value()=='사원'
   d.locator('[name=name]').fill('입사일 없음');assert values()==['','','']
  d.locator('[name=name]').fill('명단에 없는 이름');assert values()==['','','']
  d.locator('[name=name]').fill('테스트 간호');assert values()==['17','1.5','15.5']
  page.wait_for_function("document.querySelector('.leave-form-dialog iframe').contentDocument.body.textContent.includes('총 17 개 중 1.5 개 사용')")
  print('PASS: balance defaults, name switch, missing identity/hire, zero, half, off/future/previous period exclusion',mgr)
  c.close()
 b.close()
