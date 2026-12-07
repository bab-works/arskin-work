const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('app.js','utf8');
const take=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
function fixture(post){
 const state={person:'producer',dir:{ok:true},view:'daily',reelPlan:[{row:41,title:'영상 계획'},{row:42,title:'다른 영상'}],rows:[],doneRows:[]};
 const calls=[], toasts=[], posts=[];
 const scope={state,C:{REELS_OWNER:'producer'},window:{},accessCode:()=> 'fixture',readOnly:()=>false,cacheSet(){},whenIdle:(k,f)=>f(),toast:m=>toasts.push(m),renderReport(){},renderDone(){},quietReadError:()=>false,record:(label,f)=>calls.push(f),save:()=>{throw Error('unexpected raw row upsert');},trialTimeline(){},api:{post:j=>{posts.push(j);return post?post(j):Promise.resolve({ok:true});},get:()=>Promise.resolve({items:[{row:41,title:'다른 기기 제목'},{row:42,title:'다른 영상'}]})},sameData:(a,b)=>JSON.stringify(a)===JSON.stringify(b),addEventListener(){},document:{addEventListener(){}},setInterval(){}};
 vm.createContext(scope);
 vm.runInContext(take('  const planRef =','  const deleteRow')+take('  function refreshReelTitles','  function afterLoad')+'\nthis.feature={planRef,reelTitle,renameReelPlan,updateRow,refreshReelTitles};',scope);
 return {...scope.feature,state,posts,toasts};
}
const producer={section:'릴스업무',col:'plan:41',text:'이전 미스타전',status:'doing'};
const homework={section:'원장님숙제',end:'plan:41',text:'이전 원장님',status:'done'};
const internal={section:'원장님리스트',col:'릴스촬영',start:'plan:41',text:'이전 촬영',status:'todo'};
test('three supported row shapes share the plan title; unrelated and unlinked rows stay untouched',()=>{
 const f=fixture();
 for(const r of [producer,homework,internal]) {assert.equal(f.planRef(r),'41');assert.equal(f.reelTitle(r),'영상 계획');}
 for(const r of [{section:'원장님숙제',text:'별도'},{section:'개인업무',start:'plan:41',text:'별도'},{...internal,col:'문서',text:'별도'}]){
   assert.equal(f.planRef(r),'');assert.equal(f.reelTitle(r),'별도');
 }
});
test('rename updates linked titles on both reports using one server action and preserves status',async()=>{
 const f=fixture();f.state.rows=[{...producer},{...homework},{...internal}];
 f.updateRow(f.state.rows[1],{text:'바뀐 영상'});
 assert.equal(f.reelTitle(f.state.rows[0]),'바뀐 영상');
 await new Promise(setImmediate);
 assert.equal(f.posts.length,1);assert.equal(f.posts[0].action,'planRename');assert.equal(f.posts[0].row,'41');
 assert.deepEqual(f.state.rows.map(r=>r.text),['바뀐 영상','바뀐 영상','바뀐 영상']);
 assert.deepEqual(f.state.rows.map(r=>r.status),['doing','done','todo']);
});
test('failed confirmation rolls the temporary title back without changing an unrelated row',async()=>{
 const f=fixture(()=>Promise.reject(Error('offline')));
 assert.equal(await f.renameReelPlan(41,'실패해야 함'),false);
 assert.equal(f.reelTitle(producer),'영상 계획');assert.match(f.toasts.at(-1),/offline/);
 assert.equal(f.reelTitle({...producer,col:'plan:42'}),'다른 영상');
});
test('latest rapid rename wins and older edit cannot overwrite it',async()=>{
 const f=fixture();
 await Promise.all([f.renameReelPlan(41,'이전 타이핑'),f.renameReelPlan(41,'최종 이름')]);
 assert.deepEqual(f.posts.map(j=>j.title),['최종 이름']);assert.equal(f.reelTitle(homework),'최종 이름');
});
test('normal report refresh adopts a newer shared plan title from another device',async()=>{
 const f=fixture();
 await f.refreshReelTitles(true);
 assert.equal(f.reelTitle(producer),'다른 기기 제목');assert.equal(f.reelTitle(internal),'다른 기기 제목');
});
