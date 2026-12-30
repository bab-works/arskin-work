// 오프표를 고치면 연월차 캘린더(달력·사람별 카드·월별 표)가 새로고침 없이 바뀌는지(모의 데이터). 실행: python3 -m http.server 4783 & node tests/offsheet-reflect.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const TODAY=new Date(Date.now()+9*36e5).toISOString().slice(0,10),me='테스트 관리',who='테스트 간호';
(async()=>{
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});let leaves=[];
 await c.addInitScript(()=>{localStorage.accessCode='fixture';const hs=[];Object.defineProperty(window,'rtOn',{get:()=>f=>hs.push(f),set(){}});window.fireRt=a=>hs.forEach(f=>f({a}))});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(u.hostname!=='script.google.com')return r.abort();
  const p=r.request().method()==='POST'?JSON.parse(r.request().postData()):Object.fromEntries(u.searchParams);let j={rows:[],tasks:[],items:[],leaves:[],notices:[],sent:[],holidays:[],tags:[]};
  const staff=[me,who].map(name=>({name,team:'간호'}));
  if(p.action==='boot')Object.assign(j,{me,admin:false,offboard:true,selfLeave:true,staff,deny:[],ro:[],cards:{},inventory:{},leaves});
  if(p.action==='leaves')j.leaves=leaves;
  if(p.action==='hospitalLeaves')j={selfRegistration:true,managerCancellation:true,registerTargets:[],roster:[me,who],rosterMonth:TODAY.slice(0,7),requests:[],leaves};
  r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(j),headers:{'Access-Control-Allow-Origin':'*'}})});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:4783/',{waitUntil:'networkidle'});
 const go=v=>p.evaluate(v=>document.querySelector(`#sidebar [data-view=${v}]`).click(),v);
 const total=n=>p.waitForFunction(([w,n])=>[...document.querySelectorAll('.lv-table tbody tr')].some(t=>t.querySelector('th').textContent===w&&t.querySelector('.lv-total').textContent===n),[who,n],{timeout:5000});
 await go('hospital');await total('0');
 leaves=[{id:'X1',who,date:TODAY,kind:'연차',src:'off'}];await p.evaluate(()=>window.fireRt('xsheet:offsheet'));await total('1'); // 다른 사람이 오프표를 고침
 await go('home');leaves=[{id:'X1',who,date:TODAY,kind:'반차',src:'off'}];await p.evaluate(()=>dispatchEvent(new Event('offchange')));await go('hospital');await total('0.5'); // 내가 고치고 캘린더로 이동
 await p.locator('.ac-list li',{hasText:who}).filter({hasText:'반차'}).waitFor();
 assert.deepEqual(errs,[]);await b.close();console.log('PASS');
})().catch(e=>{console.error(e);process.exit(1)});
