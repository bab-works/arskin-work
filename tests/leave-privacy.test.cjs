const {test}=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function load(){
 const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),c);
 c.staffList_=()=>[{name:'직원A',alias:'별칭A'},{name:'직원B'}];
 c.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};c.leaveReqSheet_=()=>null;
 return c;
}
test('서버 조회는 일반 직원 본인·별칭만, 관리자는 전체',()=>{
 const c=load();c.leaveList_=()=>[{who:'직원A',kind:'연차'},{who:'별칭A',kind:'오프'},{who:'직원B',kind:'연차'}];
 assert.equal(c.leaveVisible_('별칭A').length,2);assert.ok(c.leaveVisible_('별칭A').every(l=>l.who==='직원A'));
 assert.equal(c.leaveVisible_(c.ADMIN).length,3);
});
function perms(c,props={}){ // 가짜 스크립트 속성 + 팀이 있는 명단
 const store={ACCESS_CODES:JSON.stringify({a:'직원A',b:'직원B',m:'마케터A',v:'차가영',z:c.ADMIN}),...props};
 c.PropertiesService={getScriptProperties:()=>({getProperty:k=>k in store?store[k]:null,setProperty:(k,v)=>{store[k]=v}})};
 c.staffList_=()=>[{name:'직원A',alias:'별칭A',team:'간호'},{name:'직원B',team:'상담'},{name:'마케터A',team:'마케팅'},{name:'차가영',team:'상담'}];
 c.CANON_=null;c.denyFor_.staff=null;c.stockEligible_=()=>false;return store;
}
test('등록은 본인만, 실장은 마케팅 외 직원도, 보기 전용은 거부',()=>{
 const c=load();perms(c,{PERMS_RO:JSON.stringify({직원B:['hospital']})});const rows=[];
 c.leaveSheet_=()=>({appendRow:r=>rows.push(r)});c.leaveLog_=()=>{};c.leaveVisible_=()=>[];c.offWrite_=()=>'ok';
 const add=(me,who)=>c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who,kind:'오프'},me);
 add('직원A');assert.equal(rows[0][2],'직원A');
 assert.throws(()=>add('직원A','직원B'),/본인/);assert.throws(()=>add('직원B'),/권한/);assert.throws(()=>add(c.ADMIN,'직원A'),/본인/);
 add('차가영','직원A');assert.equal(rows[1][2],'직원A');assert.throws(()=>add('차가영','마케터A'),/본인/);
 assert.throws(()=>c.leaveLogList_('직원A'),/관리자/);
});
test('취소 범위: 본인, 연월차 관리자는 전체, 실장은 마케팅 외',()=>{
 const c=load();perms(c);
 assert.equal(c.leaveCanCancel_('직원A','별칭A'),true);assert.equal(c.leaveCanCancel_('직원A','직원B'),false);
 assert.equal(c.leaveCanCancel_(c.ADMIN,'마케터A'),true);assert.equal(c.leaveCanCancel_('차가영','직원B'),true);assert.equal(c.leaveCanCancel_('차가영','마케터A'),false);
});
test('전 직원 일정은 메모를 숨기고 취소 가능한 일정에만 id, 없음 권한은 차단',()=>{
 const c=load();perms(c,{PERMS:JSON.stringify({직원B:['hospital']})});c.offRoster_=()=>({month:'2026-12',names:['직원A']});
 c.leaveList_=()=>[{id:'L1',date:'2026-12-10',who:'별칭A',kind:'연차',memo:'내 메모',by:'x'},{id:'L2',date:'2026-12-11',who:'차가영',kind:'오프',memo:'비공개',by:'x'}];
 const f=JSON.parse(JSON.stringify(c.hospitalLeaves_('직원A',false)));
 assert.deepEqual(f.leaves,[{date:'2026-12-10',who:'직원A',kind:'연차',id:'L1',memo:'내 메모'},{date:'2026-12-11',who:'차가영',kind:'오프'}]);
 assert.equal(f.selfRegistration,true);assert.deepEqual(f.registerTargets,[]);assert.equal(f.rosterMonth,'2026-12');
 assert.throws(()=>c.hospitalLeaves_('직원B',false),/권한/);assert.throws(()=>c.hospitalLeaves_('',false),/권한/);
 assert.equal(c.hospitalLeaves_(c.ADMIN,true).selfRegistration,false);
 assert.equal(c.hospitalLeaves_(c.ADMIN,false).leaves[1].id,'L2');
});
test('연월차 권한 저장: 다른 메뉴 권한은 그대로, 실장은 잠긴 계정을 못 바꾸고 하나라도 틀리면 저장 안 함',()=>{
 const c=load(),store=perms(c,{PERMS:JSON.stringify({직원A:['calendar','hospital']}),PERMS_RO:JSON.stringify({직원A:['trial']})});
 const mode=(l,n)=>l.find(r=>r.name===n).mode;
 assert.equal(mode(c.leavePermsSave_([{name:'직원A',mode:'view'}],c.ADMIN),'직원A'),'view');
 assert.deepEqual(JSON.parse(store.PERMS).직원A,['calendar']);assert.deepEqual(JSON.parse(store.PERMS_RO).직원A,['trial','hospital']);
 assert.equal(mode(c.leavePermsSave_([{name:'직원A',mode:'none'}],'차가영'),'직원A'),'none');
 const before=JSON.stringify(store);
 assert.throws(()=>c.leavePermsSave_([{name:'직원A',mode:'edit'},{name:'마케터A',mode:'none'}],'차가영'),/관리자만/);
 assert.throws(()=>c.leavePermsSave_([{name:'차가영',mode:'none'}],'차가영'),/관리자만/);
 assert.throws(()=>c.leavePermsSave_([{name:'없는사람',mode:'edit'}],c.ADMIN),/계정/);
 assert.throws(()=>c.leavePermsSave_([{name:'직원A',mode:'x'}],c.ADMIN),/권한 값/);
 assert.throws(()=>c.leavePermsSave_([{name:'직원A',mode:'edit'}],'직원B'),/없는 계정/);
 assert.equal(JSON.stringify(store),before);
});
test('화면이 보내는 action 은 모두 서버가 안다(편집기에서만 고쳐 배포 때 사라지는 일 방지)',()=>{
 const gs=fs.readFileSync('apps-script/Code.gs','utf8');
 const used=new Set(fs.readdirSync('.').filter(f=>f.endsWith('.js')).flatMap(f=>[...fs.readFileSync(f,'utf8').matchAll(/\baction: ?'([A-Za-z]+)'/g)].map(m=>m[1])));
 const miss=[...used].filter(a=>!gs.includes(`'${a}'`)&&!new RegExp(`\\b${a}: ?`).test(gs));
 assert.deepEqual(miss,[]);assert.ok(used.has('calendarPermissionSave'));
});
test('OFF·오프·휴무만 오프로 인식하고 연차 사용량은 0',()=>{
 const c=load();for(const v of ['OFF','off','오프','휴무'])assert.equal(c.offCalendarKind_(v),'오프');
 assert.equal(c.offCalendarKind_('오후 반차'),'오후 반차');assert.equal(c.offCalendarKind_('근무'),'');
 const row=Array(33).fill('');row[0]='직원A';row[2]='OFF';row[3]='연차';row[4]='오전 반차';
 const header=['2026.12월','',...Array.from({length:31},(_,i)=>String(i+1))];
 assert.equal(c.offUsed_([header,row],['직원A'],'2026-12-01'),1.5);
});
test('캘린더 저장은 오프표 성공 시 메모 연결 행만 남기고 충돌은 거부',()=>{
 const c=load();perms(c);let writes=0,logs=0;c.leaveSheet_=()=>({appendRow(){writes++}});c.leaveLog_=()=>logs++;c.leaveVisible_=()=>[];
 c.offWrite_=()=> 'ok';c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},'직원A');
 assert.equal(writes,1);assert.equal(logs,1);
 c.offWrite_=()=> 'busy:근무';assert.throws(()=>c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},'직원A'),/등록하지/);assert.equal(writes,1);
 c.offWrite_=()=> 'norow';c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},'직원A');assert.equal(writes,2);
});
test('오프표 쓰기는 OFF/반차 구분을 보존하고 수식과 다른 근무 표시는 보호',()=>{
 const c=load();let val='',formula='',saved=null;
 c.xsId_=()=> 'sheet';c.namesOf_=()=>['직원A'];
 c.offScan_=(v,y,fn)=>fn({name:'직원A',date:'2026-12-10',val,rr:1,c:2});
 c.offTally_=()=>{};c.CacheService={getScriptCache:()=>({remove(){}})};
 const cell={getFormula:()=>formula,setValue:x=>saved=x,getA1Notation:()=> 'C2'};
 const sh={getLastRow:()=>2,getLastColumn:()=>3,getRange:(...a)=>a.length===4?{getDisplayValues:()=>[[],[]]}:cell};
 const ss={getSheetByName:()=>sh};
 c.SpreadsheetApp={openById:()=>ss};
 c.offWrite_('직원A','2026-12-10','오프',c.ADMIN);assert.equal(saved,'OFF');
 saved=null;val='근무';assert.match(c.offWrite_('직원A','2026-12-10','오프',c.ADMIN),/^busy:/);assert.equal(saved,null);
 val='';formula='=SUM(A1)';assert.equal(c.offWrite_('직원A','2026-12-10','오프',c.ADMIN),'busy:수식');
});

test('연동 메모는 보존하되 오프표 삭제·종류 수정 후 옛 일정이 되살아나지 않는다',()=>{
 const c=load();
 c.leaveSheet_=()=>({getLastRow:()=>2,getRange:()=>({getDisplayValues:()=>[['L1','2026-12-10','직원A','오프','메모','관리자','','off']]})});
 c.offLeaves_=()=>[{id:'X1',date:'2026-12-10',who:'직원A',kind:'오프',src:'off',memo:'오프표'}];
 assert.equal(c.leaveList_()[0].memo,'메모');
 c.offLeaves_=()=>[];assert.equal(c.leaveList_().length,0);
 c.offLeaves_=()=>[{id:'X1',date:'2026-12-10',who:'직원A',kind:'연차',src:'off',memo:'오프표'}];
 assert.equal(c.leaveList_()[0].kind,'연차');assert.equal(c.leaveList_()[0].memo,'오프표');
});

test('성명·짧은 이름은 유일할 때만 같은 직원으로 조회',()=>{
 const c=load();c.staffList_=()=>[{name:'다솜'},{name:'민수'},{name:'김민수'}];
 assert.equal(c.leaveWho_('문다솜'),'다솜');
 assert.equal(c.leaveWho_('김민수'),'김민수');
 assert.equal(c.leaveWho_('박민수'),'민수');
 c.staffList_=()=>[{name:'민수'},{name:'박민수'}];c.CANON_=null;
 assert.equal(c.leaveWho_('박민수'),'박민수');
});

function reqs(c){ // 신청 탭·알림·오프표를 흉내 낸 가짜
 perms(c);const rows=[],saved=[],bells=[],logs=[],st={off:'ok'};
 c.leaveReqSheet_=()=>({getLastRow:()=>rows.length+1,appendRow:r=>rows.push(r),getRange:(r,col,n,w)=>({getDisplayValues:()=>rows.map(x=>x.map(String)),setValues:v=>v[0].forEach((x,i)=>{rows[r-2][col-1+i]=x})})});
 c.leaveSheet_=()=>({appendRow:r=>saved.push(r)});c.notifSheet_=()=>({appendRow:r=>bells.push(r)});c.todayKst_=()=>'2026-12-01';
 c.leaveLog_=a=>logs.push(a);c.leaveVisible_=()=>[];c.leaveList_=()=>st.list||[];c.offWrite_=()=>{st.wrote=(st.wrote||0)+1;return st.off};
 return {rows,saved,bells,logs,st,ask:(me,kind='연차',date='2026-12-10')=>c.leaveEdit_({action:'leaveAdd',date,kind},me),act:(me,o)=>c.leaveReqEdit_({action:'leaveDecide',id:rows[0][0],...o},me)};
}
test('연차·반차는 신청만 남고 오프표·캘린더에 안 들어간다. 실장·원장님·오프는 바로 등록',()=>{
 const c=load(),t=reqs(c);t.ask('별칭A');assert.equal(c.LEAVE_ASKED_,true);
 assert.equal(t.st.wrote,undefined);assert.equal(t.saved.length,0);assert.deepEqual([t.rows[0][2],t.rows[0][6],t.rows[0][7]],['직원A','별칭A','대기']);
 assert.deepEqual(t.bells.map(b=>b[2]),['차가영']);assert.throws(()=>t.ask('직원A','오전 반차'),/기다리고/);
 t.ask('마케터A');t.ask(c.ADMIN);assert.equal(t.saved.length,0);assert.equal(t.rows.length,3);
 t.ask('차가영');t.ask(c.DIRECTOR);t.ask('직원B','오프');assert.equal(t.saved.length,3);assert.equal(t.rows.length,3);assert.equal(c.LEAVE_ASKED_,false);
 t.st.list=[{who:'직원B',date:'2026-12-10',kind:'오프'}];assert.throws(()=>t.ask('직원B'),/이미 「오프」/);
});
test('메뉴 뱃지: 대기 건수는 승인자(별칭 계정 포함)에게만, 처리하면 줄어든다',()=>{
 const c=load(),t=reqs(c),staff=c.staffList_();c.staffList_=()=>staff.map(s=>s.name==='차가영'?{...s,alias:'골져스차'}:s);c.CANON_=null;
 assert.equal(c.leaveWaitCount_('차가영'),0);t.ask('직원A');t.ask('직원B');
 assert.equal(c.leaveWaitCount_('차가영'),2);assert.equal(c.leaveWaitCount_('골져스차'),2);
 for(const me of [c.ADMIN,c.DIRECTOR,'직원A','마케터A',''])assert.equal(c.leaveWaitCount_(me),0);
 t.act('차가영',{ok:true});assert.equal(c.leaveWaitCount_('차가영'),1);
});
test('승인은 차가영 실장님만, 승인하면 한 번만 저장되고 신청 계정에 알림',()=>{
 const c=load(),t=reqs(c);t.ask('별칭A');
 for(const me of [c.ADMIN,c.DIRECTOR,'직원A','직원B',''])assert.throws(()=>t.act(me,{ok:true}),/실장님만/);
 assert.throws(()=>t.act('차가영',{}),/확인/);assert.equal(t.saved.length,0);
 t.act('차가영',{ok:true});assert.deepEqual([...t.saved[0]].slice(1,4),['2026-12-10','직원A','연차']);assert.equal(t.rows[0][7],'승인');assert.equal(t.bells[1][2],'별칭A');
 assert.throws(()=>t.act('차가영',{ok:true}),/이미 처리/);assert.throws(()=>t.act('차가영',{ok:false}),/이미 처리/);assert.equal(t.saved.length,1);
});
test('오프표 칸이 차 있으면 승인이 멈추고 대기로 남는다',()=>{
 const c=load(),t=reqs(c);t.ask('직원A');t.st.off='busy:근무';
 assert.throws(()=>t.act('차가영',{ok:true}),/승인하지/);assert.equal(t.rows[0][7],'대기');assert.equal(t.saved.length,0);
});
test('반려·신청 취소는 저장하지 않고, 남의 신청은 취소도 조회도 못 한다',()=>{
 const c=load(),t=reqs(c);t.ask('직원A');t.ask('직원B');
 assert.throws(()=>t.act('직원B',{action:'leaveWithdraw'}),/본인/);
 assert.equal(c.leaveReqVisible_('차가영').length,2);assert.deepEqual(Array.from(c.leaveReqVisible_('직원B'),q=>q.who),['직원B']);assert.equal(c.leaveReqVisible_(c.DIRECTOR).length,0);
 t.act('차가영',{ok:false,reason:'인원 부족'});assert.equal(c.leaveReqVisible_('직원A')[0].reason,'인원 부족');
 c.leaveReqEdit_({action:'leaveWithdraw',id:t.rows[1][0]},'직원B');assert.equal(t.rows[1][7],'신청 취소');assert.equal(t.st.wrote,undefined);assert.equal(t.saved.length,0);
});
test('이월 연차: 저장·검증, 이월을 안 보낸 화면은 기존 값 유지',()=>{
 const c=load();let rows=[['차가영','상담','','','2025-04-07','','실장','11','2026-04-07'],['직원B','상담','','','2025-04-07','','','','']];
 c.PropertiesService={getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})};
 c.staffSheet_=()=>({getLastRow:()=>rows.length+1,getRange:()=>({getDisplayValues:()=>rows,clearContent(){},setValues:v=>{rows=v}})});
 vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8').match(/^function staffList_\(\).*$/m)[0],c);
 const [a,b]=c.staffSave_([{name:'차가영',team:'상담',hired:'2025-04-07'},{name:'직원B',carry:'3.5',carryFrom:'2026-04-07'}]);
 assert.deepEqual([a.carry,a.carryFrom,a.pos,b.carry],['11','2026-04-07','실장','3.5']);
 const r=c.staffSave_([{name:'차가영',carry:'',carryFrom:''},{name:'직원B',carry:'-2',carryFrom:'2026-04-07'}]);
 assert.deepEqual(Array.from(r,x=>x.carry),['','']);
});

test('오프표 「Half」와 오전·오후 반차는 같은 일정, 오전과 오후끼리는 다르다',()=>{
 const c=load();
 assert.ok(c.offSameKind_('오후 반차','반차'));assert.ok(c.offSameKind_('반차','오전 반차'));assert.ok(!c.offSameKind_('오전 반차','오후 반차'));assert.ok(!c.offSameKind_('연차','반차'));
 c.leaveSheet_=()=>({getLastRow:()=>2,getRange:()=>({getDisplayValues:()=>[['L1','2026-12-10','직원A','오후 반차','메모','직원A','','off']]})});
 c.offLeaves_=()=>[{id:'X1',date:'2026-12-10',who:'직원A',kind:'반차',src:'off',memo:'오프표'}];
 const l=c.leaveList_();assert.equal(l.length,1);assert.equal(l[0].kind,'오후 반차');assert.equal(l[0].memo,'메모');
});
const DAYS=['2026.12월','',...Array.from({length:31},(_,i)=>String(i+1))];
test('오프표 칸을 고치면 연결 안 된 캘린더 기록이 연결돼 옛 일정이 남지 않는다',()=>{
 const c=load(),rows=[['L1','2026-12-09','직원A','오후 반차','','직원A','',''],['L2','2026-12-10','직원A','오후 반차','','직원A','',''],['L3','2026-12-09','직원B','오후 반차','','직원B','','']];
 c.leaveSheet_=()=>({getLastRow:()=>rows.length+1,getRange:(r,col)=>({getDisplayValues:()=>rows,setValue:v=>{rows[r-2][col-1]=v}})});
 const row=Array(33).fill('');row[0]='별칭A'; // 9일 칸(열 11)을 Half → 빈칸으로 고친 뒤
 c.offLink_([DAYS,row],2026,2,11,'Half');assert.deepEqual(rows.map(r=>r[7]),['off','','']);
 c.offLeaves_=()=>[];assert.deepEqual(Array.from(c.leaveList_(),l=>l.id),['L2','L3']);
});
test('연차 탭 사용 숫자가 날짜 칸 합계와 다르면 알려 준다',()=>{
 const c=load();c.namesOf_=n=>[n];const row=Array(33).fill('');row[0]='직원A';row[4]='연차';row[6]='Half';
 const ss={getSheetByName:()=>({getLastRow:()=>2,getLastColumn:()=>33,getRange:()=>({getDisplayValues:()=>[DAYS,row]})})};
 const lv=n=>[['','이름','11월','12월'],['1','직원A','1','1'],['','','',n]];
 assert.match(c.offUsedNote_(ss,'2026',lv('1'),3,4),/12월 날짜 칸은 1.5일/);assert.equal(c.offUsedNote_(ss,'2026',lv('1.5'),3,4),'');
 assert.equal(c.offUsedNote_(ss,'2026',lv('1'),2,4),''); // 발생 칸은 대상이 아님
});
