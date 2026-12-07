const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function load(){
 const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),c);
 c.CacheService={getScriptCache:()=>({get:()=>null,put(){}})};c.Utilities={formatDate:()=> '2026'};
 return c;
}
test('머리글은 데이터 양보다 이름·방문일 등 실제 열 인식으로 고른다',()=>{
 const c=load();assert.equal(c.trialHeader_([['이름','방문일','시술'],['가상A','미정','온다','메모','정보','추가']]),0);
});
test('날짜 미정은 intake, 방문일은 events, 권한/양식 실패는 source 상태로 구분',()=>{
 const c=load();
 const tabs={good:[['이름','방문일','시간','시술'],['가상A','2026.12.10','10:30','온다'],['가상B','','','리프팅'],['가상C','협의중','','']],bad:[['설명','항목'],['내용','내용']]};
 c.SpreadsheetApp={openById:id=>{if(id==='denied')throw Error('private diagnostic');const v=tabs[id];return {getSheets:()=>[{isSheetHidden:()=>false,getLastRow:()=>v.length,getLastColumn:()=>v[0].length,getName:()=> '2026',getRange:()=>({getDisplayValues:()=>v})}]}}};
 const f=c.trialFeed_([{id:'good',agency:'A'},{id:'bad',agency:'B'},{id:'denied',agency:'메디힌트'}],true);
 assert.equal(f.events.length,1);assert.equal(f.intake.length,2);assert.equal(f.intake[0].cols.date,2);assert.equal(f.sources[1].status,'format');assert.equal(f.sources[2].status,'unavailable');assert(!JSON.stringify(f).includes('private diagnostic'));
 assert.equal(c.trialEvents_([{id:'good',agency:'A'}],true).length,1);
});
