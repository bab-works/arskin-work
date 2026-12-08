"""Verify calendar self-registration and shared history with a mocked backend, never real Sheets."""
from playwright.sync_api import sync_playwright
from browser_fixtures import install,TODAY
import datetime,os,sys
role=sys.argv[1] if len(sys.argv)>1 else 'staff'
is_mgr=role=='admin'
width=int(sys.argv[2]) if len(sys.argv)>2 else 390
old=(datetime.date.fromisoformat(TODAY)-datetime.timedelta(days=1)).isoformat()
own=dict(id='mine',who='테스트 간호',date=TODAY,kind='오프',src='off',memo='본인 메모')
coworker=dict(who='테스트 상담',date=old,kind='연차')
def feed():
 if role=='old': return {'rows':[]}
 return {'selfRegistration':role!='readonly','managerCancellation':is_mgr,'leaves':[own,coworker,coworker|{'date':TODAY}]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('ARS_CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
 c=b.new_context(viewport={'width':width,'height':900})
 identity=dict(me='테스트 간호',admin=is_mgr,offboard=is_mgr,marketer=False,deny=[],ro=['hospital'] if role=='readonly' else [],selfLeave=role in ['admin','staff'])
 req=install(c,identity=identity,leaves=[own],hospital=feed)
 page=c.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.getenv('ARS_BASE_URL','http://127.0.0.1:3000'),wait_until='networkidle')
 assert not any(x.get('action')=='hospitalLeaves' for x in req),req
 if width<1100: page.locator('#menuBtn').click()
 page.locator('#sidebar [data-view=hospital]').first.click()
 host=page.locator('#hospitalHub')
 if role=='old':
  host.get_by_role('button',name='다시 시도').wait_for()
  assert not host.locator('.ac-add').is_visible()
 else:
  host.locator('.ac-history').wait_for()
  host.locator('.ac-history summary').click()
  assert '테스트 상담' in host.locator('.ac-history').inner_text()
  host.locator('.sc-who [data-who="테스트 상담"]').click()
  assert '테스트 간호' not in host.locator('.ac-history').inner_text()
  assert not host.locator('.ac-list .ac-del').is_visible()
  if role=='readonly': assert not host.locator('.ac-add').is_visible()
  else:
   host.locator('.ac-add').click()
   form=page.locator('.hosp-pop')
   assert form.get_by_text('등록자: 테스트 간호').is_visible()
   assert not form.locator('select, [name=who]').count()
   form.get_by_role('button',name='등록',exact=True).click()
   page.wait_for_function("!document.querySelector('.hosp-pop')")
   for _ in range(30):
    if any(x.get('action')=='leaveAdd' for x in req): break
    page.wait_for_timeout(100)
   add=[x for x in req if x.get('action')=='leaveAdd'];assert len(add)==1 and 'who' not in add[0],add
 assert not errors,errors
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('PASS',role,width,flush=True)
 b.close()
