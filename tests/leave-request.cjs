// 연반차 신청·승인 화면 검사(모의 데이터). 실행: python3 -m http.server 4783 & node tests/leave-request.cjs [사진 폴더]
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const out=process.argv[2],TODAY=new Date(Date.now()+9*36e5).toISOString().slice(0,10),at=new Date(Date.now()-36e5).toISOString();
const staff=[['차가영','상담'],['테스트 간호','간호'],['테스트 상담','상담']].map(([name,team])=>({name,team}));
async function open(role,width){
 const mgr=role==='mgr',me=mgr?'차가영':'테스트 간호',sent=[];
 let q=[{id:'Q1',at,who:'테스트 간호',date:TODAY,kind:'연차',memo:'가족 행사',state:'대기',reason:''},{id:'Q2',at,who:'테스트 상담',date:TODAY,kind:'오후 반차',memo:'',state:'대기',reason:''},{id:'Q0',at,who:'테스트 간호',date:TODAY,kind:'오전 반차',memo:'',state:'반려',reason:'인원 부족'}];
 if(!mgr)q=q.filter(x=>x.who===me);
 const leaves=[{id:'L9',who:'차가영',date:TODAY,kind:'오프'}];
 const b=await chromium.launch(),c=await b.newContext({viewport:{width,height:900},deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce',hasTouch:width<800});
 await c.addInitScript(()=>{localStorage.accessCode='fixture'});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(u.hostname!=='script.google.com')return r.abort();
  const p=r.request().method()==='POST'?JSON.parse(r.request().postData()):Object.fromEntries(u.searchParams);let j={rows:[],tasks:[],items:[],leaves:[],notices:[],sent:[],holidays:[],tags:[]};
  if(/^leave(Add|Decide|Withdraw)$/.test(p.action)){sent.push(p);
   if(p.action==='leaveAdd'&&p.kind!=='오프'&&!mgr){j.requested=true;q.unshift({id:'Q3',at,who:me,date:p.date,kind:p.kind,memo:p.memo,state:'대기',reason:''})}
   const x=q.find(y=>y.id===p.id);if(x){x.state=p.action==='leaveWithdraw'?'신청 취소':p.ok?'승인':'반려';x.reason=p.reason||'';if(p.ok)leaves.push({id:'LN',who:x.who,date:x.date,kind:x.kind})}}
  if(p.action==='boot')Object.assign(j,{me,admin:false,marketer:false,offboard:mgr,selfLeave:true,staff,deny:[],ro:[],cards:{},inventory:{}});
  if(p.action==='notifs')j.leaveWait=mgr?q.filter(x=>x.state==='대기').length:0;
  if(p.action==='hospitalLeaves')j={selfRegistration:true,managerCancellation:mgr,registerTargets:mgr?staff.map(s=>s.name):[],roster:staff.map(s=>s.name),rosterMonth:TODAY.slice(0,7),needsApproval:!mgr,approver:mgr,requests:q,leaves};
  r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(j),headers:{'Access-Control-Allow-Origin':'*'}})});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:4783/',{waitUntil:'networkidle'});
 await p.waitForTimeout(300);const badge=()=>p.evaluate(()=>['#sidebar [data-view=hospital] .leave-badge','#menuBtn .bell-n'].map(s=>{const e=document.querySelector(s);return e.hidden||e.classList.contains('hidden')?'':e.textContent}).join());
 assert.equal(await badge(),mgr?'2,2':',');if(out&&mgr){await p.screenshot({path:`${out}/badge-home-${width}.png`});if(width<900){await p.locator('#menuBtn').click();await p.waitForTimeout(500);await p.screenshot({path:`${out}/badge-drawer-${width}.png`});await p.locator('.drawer-close').click();await p.waitForTimeout(400)}}
 await p.evaluate(()=>document.querySelector('#sidebar [data-view=hospital]').click());await p.locator('.lq').waitFor();await p.waitForTimeout(400);
 const fit=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침');
  const bad=await p.evaluate(()=>{const r=[...document.querySelectorAll('.lq button')].map(e=>e.getBoundingClientRect());return r.some((a,i)=>a.height<40||r.some((b,k)=>k>i&&Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)))});assert.ok(!bad,'버튼 겹침·크기')};
 return{b,p,sent,errs,fit,badge,shot:n=>out&&p.screenshot({path:`${out}/${n}-${width}.png`})};
}
(async()=>{for(const w of [1440,390]){
 let t=await open('mgr',w),p=t.p,box=p.locator('.lq');await t.fit();await t.shot('mgr');
 assert.equal(await box.locator('.lq-ok').count(),2);
 await box.locator('li',{hasText:'테스트 간호'}).first().locator('.lq-ok').click();await p.locator('.ask-dlg [data-v="1"]').click();
 await p.locator('.ac-list li',{hasText:'테스트 간호'}).waitFor();
 await box.locator('.lq-no').click();await p.locator('[name=reason]').fill('인원 부족');await t.shot('reject');await p.locator('dialog .primary').click();
 await box.getByText('승인을 기다리는 신청이 없어요').waitFor();assert.equal(await t.badge(),',');
 assert.deepEqual(t.sent.map(({action,id,ok,reason})=>({action,id,ok,reason})),[{action:'leaveDecide',id:'Q1',ok:true,reason:undefined},{action:'leaveDecide',id:'Q2',ok:false,reason:'인원 부족'}]);
 assert.match(await p.locator('.ac-add').textContent(),/연월차·오프 등록/);assert.deepEqual(t.errs,[]);await t.b.close();
 t=await open('staff',w);p=t.p;box=p.locator('.lq');await t.fit();
 assert.equal(await box.locator('.lq-ok,.lq-no').count(),0);assert.ok(await box.getByText('사유: 인원 부족').isVisible());
 await box.locator('.lq-back').click();await p.locator('.ask-dlg [data-v="1"]').click();await box.getByText('신청 취소',{exact:true}).waitFor();
 await p.locator('.ac-add').click();const f=p.locator('.hosp-pop');assert.equal(await f.locator('.primary').textContent(),'신청');await t.shot('staff-form');
 await f.getByText('오프',{exact:true}).click();assert.equal(await f.locator('.primary').textContent(),'등록');await f.getByText('오전 반차').click();await f.locator('.primary').click();
 await box.locator('li',{hasText:'오전 반차'}).filter({hasText:'승인 대기'}).waitFor();await t.shot('staff');
 assert.deepEqual(t.sent.map(x=>x.action),['leaveWithdraw','leaveAdd']);assert.deepEqual(t.errs,[]);await t.b.close();console.log('PASS',w);
}})().catch(e=>{console.error(e);process.exit(1)});
