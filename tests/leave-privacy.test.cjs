const {test}=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function load(){
 const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),c);
 c.staffList_=()=>[{name:'직원A',alias:'별칭A'},{name:'직원B'}];
 c.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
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
