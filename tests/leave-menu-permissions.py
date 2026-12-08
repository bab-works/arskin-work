"""Sidebar and locked delegated permission controls, with synthetic account data."""
import os,sys
from playwright.sync_api import sync_playwright
from browser_fixtures import install
scenario=sys.argv[1]
marketing=dict(name='가상 마케터',account='가상 마케터',marketing=True,mode='edit',locked=True)
staff=dict(name='테스트 상담',account='테스트 상담',marketing=False,mode='view',locked=False)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['ARS_CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
 c=b.new_context(viewport={'width':390,'height':830})
 identity=dict(me='가상 관리 직원' if scenario=='settings' else '테스트 상담',admin=False,marketer=False,offboard=False,deny=['hospital'] if scenario=='hidden' else [],ro=[],leavePerms=[marketing,staff] if scenario=='settings' else None)
 calls=install(c,identity=identity,calendar_perms=[marketing,staff])
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(os.environ['ARS_BASE_URL'],wait_until='networkidle')
 page.locator('#menuBtn').click()
 if scenario=='hidden':
  assert not page.locator('#sidebar [data-view=hospital]').first.is_visible()
 else:
  page.locator('#sidebar .gear').click()
  h=page.locator('#settingsHub')
  h.get_by_text('마케팅팀 잠김').wait_for()
  assert h.get_by_role('group',name='가상 마케터 연월차 권한').get_by_role('button',name='편집').is_disabled()
  h.get_by_role('group',name='테스트 상담 연월차 권한').get_by_role('button',name='없음').click()
  h.get_by_role('button',name='권한 저장',exact=True).click()
  page.get_by_role('dialog').get_by_role('button',name='저장',exact=True).click()
  h.get_by_role('group',name='테스트 상담 연월차 권한').get_by_role('button',name='없음').wait_for()
  assert h.get_by_role('group',name='테스트 상담 연월차 권한').get_by_role('button',name='없음').get_attribute('aria-pressed')=='true'
  assert [q['changes'] for q in calls if q.get('action')=='calendarPermissionSave']==[[{'name':'테스트 상담','mode':'none'}]]
  assert not any(q.get('action')=='permsSave' for q in calls)
 assert not errors,errors
 print('PASS',scenario)
 b.close()
