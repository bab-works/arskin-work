"""Compare two checkouts served locally; all external requests are simulated. Usage: python tests/perf-benchmark.py http://127.0.0.1:3872."""
import asyncio,json,os,sys,time
from datetime import datetime,timedelta,timezone
from statistics import median
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
D=datetime.now(timezone(timedelta(hours=9))).date().isoformat()
ME='전성환'
def row(): return dict(id='m1',date=D,section='변동업무',col='L',status='todo',text='성능 검수용 업무',start='',end='')
async def trial(browser,url,width):
 c=await browser.new_context(viewport={'width':width,'height':850},is_mobile=width<900,has_touch=width<900,reduced_motion='reduce')
 await c.add_init_script("localStorage.accessCode='bench-fixture';")
 calls=[]
 async def fixture(route):
  u=urlparse(route.request.url)
  if u.hostname in ['localhost','127.0.0.1']: return await route.continue_()
  if u.hostname!='script.google.com': return await route.abort()
  b=json.loads(route.request.post_data) if route.request.method=='POST' else {k:v[0] for k,v in parse_qs(u.query).items()}
  a=b.get('action','rows');op=b.get('op','');code=b.get('code'); label=a+(':'+op if op else '')
  t=time.perf_counter()
  await asyncio.sleep({'boot':.38,'trial':.49,'notice':.24,'stock':.21,'rows':.23,'upsert':.28}.get(a,.13))
  def data(req):
   a=req.get('action','rows')
   if a=='boot':return dict(me=ME,admin=False,marketer=True,deny=[],staff=[],tasks=[],tags=[],leaves=[],members=[ME],inventory={'read':True},sv='bench')
   if a=='rows':return {'rows':[row()] if req.get('who', ME)==ME else []}
   if a=='stock':return {'items':[],'mins':{},'month':D[:7]}
   if a=='notice':return {'notices':[{'id':'n','title':'성능 검수 공지','at':D+'T10:00','by':'가상 운영팀','body':'검수 전용'}]}
   if a=='trial':return {'events':[],'intake':[],'sources':[],'sheets':[]}
   if a=='calendar':return {'grid':[]}
   if a=='ping':return {'v':28}
   if a=='multi':return {'results':[data(q) for q in json.loads(req.get('q','[]'))]}
   if a=='content':return {'hongzz':[],'plan':[],'updated':'fixture'}
   return {'items':[],'sent':[],'nudges':[],'acks':[],'rows':[],'ok':True}
  j=data(b) if code=='bench-fixture' else {'error':'unauthorized'}
  try:
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(j),headers={'Access-Control-Allow-Origin':'*'})
   calls.append((label,round((time.perf_counter()-t)*1000)))
  except Exception: pass
 await c.route('**/*',fixture)
 p=await c.new_page();p.set_default_timeout(8000)
 errors=[]; p.on('pageerror',lambda e: errors.append(str(e)))
 async def wait(sel):await p.locator(sel).first.wait_for(state='visible')
 async def raf():await p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 async def open_home():
  t=time.perf_counter();await p.goto(url,wait_until='domcontentloaded')
  await wait('#clinicHub .cl-list li:not(.skel):has-text("성능 검수 공지")')
  await raf()
  return round((time.perf_counter()-t)*1000)
 first=await open_home()
 await asyncio.sleep(max(0, 1.8 - first / 1000))
 cold_calls=len(calls)
 async def view(view,visible,which=None):
  t=time.perf_counter();await p.evaluate("""([view,which])=>{(which?document.querySelector(which):document.querySelector('#sidebar [data-view='+view+']')).click()}""",[view,which])
  await wait(visible);await raf()
  return round((time.perf_counter()-t)*1000)
 d1=await view('daily','#report .titlebar','.bottomnav [data-view=daily]' if width<900 else None)
 await asyncio.sleep(.50)
 await view('clinic','#clinicHub h1','#brandHome')
 d2=await view('daily','#report .titlebar','.bottomnav [data-view=daily]' if width<900 else None)
 await asyncio.sleep(.30)
 notice_before=sum(k=='notice:list' for k,_ in calls)
 await view('notice','#noticeHub','[data-view=notice]')
 await asyncio.sleep(.32)
 await view('clinic','#clinicHub h1','#brandHome')
 notice2=await view('notice','#noticeHub','[data-view=notice]')
 await asyncio.sleep(.32)
 notice_n=sum(k=='notice:list' for k,_ in calls)-notice_before
 await view('daily','#report .titlebar','.bottomnav [data-view=daily]' if width<900 else None)
 t=time.perf_counter()
 await p.locator('#report [data-id=m1] .st').first.click()
 await p.wait_for_function("document.querySelector('#report [data-id=m1] .st')?.classList.contains('st-doing')")
 await raf();optim=round((time.perf_counter()-t)*1000)
 await p.locator('#saveState').filter(has_text='저장됨').wait_for()
 persisted=round((time.perf_counter()-t)*1000)
 rows_ms=[ms for k,ms in calls if k=='rows']
 await view('clinic','#clinicHub h1','#brandHome')
 before=len(calls);revisit=await open_home();await asyncio.sleep(max(0, 1.8 - revisit / 1000));revisit_calls=len(calls)-before
 assert not errors, errors
 await c.close()
 return dict(width=width,first=first,cold_calls=cold_calls,daily_first=d1,daily_cached=d2,notice_cached=notice2,notice_two_visits=notice_n,optimistic=optim,save_confirmed=persisted,rows_api=round(median(rows_ms)) if rows_ms else None,revisit=revisit,revisit_calls=revisit_calls)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
  out=[]
  for width in [390,1440]:
   for i in range(int(os.environ.get("SAMPLES","3"))):
    x=await trial(browser,sys.argv[1],width);print(json.dumps(x),flush=True);out.append(x)
  for width in [390,1440]:
   ss=[x for x in out if x['width']==width]
   print('MEDIAN',json.dumps({k:median([x[k] for x in ss if x[k] is not None]) for k in ss[0] if any(x[k] is not None for x in ss)}))
  await browser.close()
asyncio.run(main())
