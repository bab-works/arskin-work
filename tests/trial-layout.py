"""Synthetic trial source rows, request interception; no real data or Sheets writes."""
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from browser_fixtures import install,TODAY
out=Path('/tmp/arskin-trial-layout');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1440]:
  c=b.new_context(viewport={'width':width,'height':900},reduced_motion='reduce');install(c)
  state={'date':'','writes':[]}
  base=dict(agency='위아컴즈',sheet='fixture-source',tab='2026',r=8,name='가상 신규',proc='검수 시술',time='',rawTime='',status='',sns='',memo='',cols={'date':2,'name':1,'proc':3})
  def route(r):
   if urlparse(r.request.url).hostname!='script.google.com' or r.request.method!='POST':return r.fallback()
   req=json.loads(r.request.post_data)
   if req.get('action')!='trial':return r.fallback()
   op=req.get('op')
   if op=='list':j={'sheets':[{'agency':'위아컴즈','id':'fixture-source','title':'가상 원본'},{'agency':'메디힌트','id':'fixture-med','title':'가상 미연결'}],'admin':True}
   elif op=='events':
    row={**base,'date':state['date'],'rawDate':state['date']}
    j={'events':[row] if state['date'] else [],'intake':[] if state['date'] else [row],'sources':[{'agency':'위아컴즈','sheet':'fixture-source','status':'ready'},{'agency':'메디힌트','sheet':'fixture-med','status':'unavailable'}]}
   elif op=='cell':
    state['writes'].append(req);state['date']=TODAY;j={'ok':True,'v':TODAY}
   else:return r.fallback()
   r.fulfill(status=200,content_type='application/json',body=json.dumps(j),headers={'Access-Control-Allow-Origin':'*'})
  c.route('**/*',route)
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:3000',wait_until='networkidle')
  if width<1100:page.locator('#menuBtn').click()
  page.locator('#sidebar [data-view=trial]').first.click()
  page.locator('[data-pending]').first.wait_for()
  assert page.locator('.tc-intake-grid').bounding_box()['y']<page.locator('.tc-calbox').bounding_box()['y']
  assert '읽기 실패' in page.locator('.tc-sources').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if width>1000:
   assert page.locator('.tc-scheduled').bounding_box()['x']>page.locator('.tc-calbox').bounding_box()['x']
  page.screenshot(path=str(out/f'before-{width}.png'),full_page=True)
  page.locator('[data-pending]').first.click()
  page.locator('.sp-form [name=date]').fill(TODAY)
  page.locator('.sp-form [type=submit], .sp-form button.primary').click()
  page.locator('[data-pending]').wait_for(state='detached')
  page.locator('.tc-list .tc-name').first.wait_for()
  assert len(state['writes'])==1
  assert state['writes'][0]['cells'][0]['r']==8 and state['writes'][0]['cells'][0]['c']==2
  assert not errors,errors
  print('PASS: pending before calendar, compact layout, source warning, exact source-cell schedule and refresh',width)
  c.close()
 b.close()
