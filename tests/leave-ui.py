"""Synthetic browser checks for hospital calendar permissions (no real Sheets)."""
from playwright.sync_api import sync_playwright
from browser_fixtures import install,TODAY,PEOPLE
import os,sys
role=sys.argv[1] if len(sys.argv)>1 else 'marketing'
width=int(sys.argv[2]) if len(sys.argv)>2 else 390
me='테스트 마케터' if role in ['marketing','readonly','old'] else '테스트 간호' if role=='staff' else '테스트 관리자'
marketing={'name':'테스트 마케터','team':'마케팅'}
own=dict(who=marketing['name'],date=TODAY,kind='오프')
other=dict(who='테스트 상담',date=TODAY,kind='연차')
editable=role in ['marketing','manager']
former=dict(who='퇴사 검수',date=TODAY,kind='연차')
rows=[former,own|({'id':'my-id'} if role=='marketing' else {}),other|({'id':'coworker-id'} if role=='manager' else {})]
feed={'selfRegistration':editable,'managerCancellation':editable,'registerTargets':[me,'테스트 상담'] if role=='manager' else [],'roster':['테스트 마케터','테스트 상담'],'rosterMonth':TODAY[:7],'leaves':rows}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('ARS_CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'])
 c=b.new_context(viewport={'width':width,'height':900})
 identity=dict(me=me,admin=False,offboard=role=='manager',marketer=role=='marketing',deny=[],ro=['hospital'] if role=='readonly' else [],selfLeave=editable,staff=PEOPLE+[marketing,{'name':'테스트 관리자','team':'상담'}])
 req=install(c,identity=identity,leaves=[own],hospital=feed if role!='old' else {'selfRegistration':True,'managerCancellation':True,'leaves':rows})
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
  assert host.locator('.sc-who').get_by_role('button',name='테스트 상담').is_visible()
  assert not host.locator('.sc-who').get_by_role('button',name='퇴사 검수').count()
  assert host.locator('.ac-list').get_by_text('퇴사 검수').is_visible()
  assert host.locator('.ac-list').get_by_text('테스트 상담').is_visible()
  assert host.locator('.ac-del').count()==(1 if editable else 0)
  if not editable: assert not host.locator('.ac-add').is_visible()
  else:
   host.locator('.ac-add').click()
   form=page.locator('.hosp-pop')
   if role=='manager':
    pick=form.get_by_role('combobox',name='직원')
    assert not pick.get_by_role('option',name=marketing['name']).count()
    pick.select_option('테스트 상담')
   else:
    assert form.get_by_text('등록자: 테스트 마케터').is_visible()
    assert not form.locator('[name=who]').count()
   form.get_by_role('button',name='등록',exact=True).click()
   for _ in range(30):
    if any(x.get('action')=='leaveAdd' for x in req): break
    page.wait_for_timeout(100)
   add=[x for x in req if x.get('action')=='leaveAdd']; assert len(add)==1 and add[0].get('who')==('테스트 상담' if role=='manager' else None),add
 assert not errors,errors
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('PASS',role,width,flush=True)
 b.close()
