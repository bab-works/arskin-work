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
test('일반 직원의 본인 등록·취소 및 기록 접근도 서버가 거부',()=>{
 const c=load();for(const action of ['leaveAdd','leaveDelete'])assert.throws(()=>c.leaveEdit_({action,who:'직원A'},'직원A'),/관리자/);
 assert.throws(()=>c.leaveLogList_('직원A'),/관리자/);
});
test('OFF·오프·휴무만 오프로 인식하고 연차 사용량은 0',()=>{
 const c=load();for(const v of ['OFF','off','오프','휴무'])assert.equal(c.offCalendarKind_(v),'오프');
 assert.equal(c.offCalendarKind_('오후 반차'),'오후 반차');assert.equal(c.offCalendarKind_('근무'),'');
 const row=Array(33).fill('');row[0]='직원A';row[2]='OFF';row[3]='연차';row[4]='오전 반차';
 const header=['2026.12월','',...Array.from({length:31},(_,i)=>String(i+1))];
 assert.equal(c.offUsed_([header,row],['직원A'],'2026-12-01'),1.5);
});
test('캘린더 저장은 오프표 성공 시 메모 연결 행만 남기고 충돌은 거부',()=>{
 const c=load();let writes=0,logs=0;c.leaveSheet_=()=>({appendRow(){writes++}});c.leaveLog_=()=>logs++;c.leaveVisible_=()=>[];
 c.offWrite_=()=> 'ok';c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},c.ADMIN);
 assert.equal(writes,1);assert.equal(logs,1);
 c.offWrite_=()=> 'busy:근무';assert.throws(()=>c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},c.ADMIN),/등록하지/);assert.equal(writes,1);
 c.offWrite_=()=> 'norow';c.leaveEdit_({action:'leaveAdd',date:'2026-12-10',who:'직원A',kind:'오프'},c.ADMIN);assert.equal(writes,2);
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
