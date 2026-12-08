const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync('app.js','utf8');
function fixture(get) {
  const state={person:'A',rows:[]}, range={from:'2026-12-01',to:'2026-12-08'}, session={code:'session-a'}, renders=[];
  const requests=[];
  const scopes={AbortController,state,doneRange:()=>range,accessCode:()=>session.code,shiftDate:x=>x,api:{get:(...args)=>{requests.push(args);return get(...args);}},setTimeout:()=>1,clearTimeout(){},renderDone:()=>renders.push([state.doneStatus,state.doneRows])};
  vm.createContext(scopes);
  vm.runInContext(source.slice(source.indexOf('  const doneScope ='),source.indexOf('  function renderDone()'))+'\nthis.load=loadDone;',scopes);
  return {state,range,session,renders,requests,load:scopes.load};
}
test('one failed request does not show a successful zero count or poison the same range',async()=>{
  let n=0;const rows=[{id:'visible'}];const f=fixture(async()=>{if(!n++)throw Error('network');return {rows};});
  await f.load(); assert.equal(f.state.doneStatus,'error');assert.equal(f.state.doneRows,null);
  await f.load(true); assert.equal(f.requests.length,2);assert.equal(f.requests[1][2].force,true);
  assert.equal(f.state.doneStatus,'ready');assert.equal(f.state.doneRows,rows);
});
test('known empty is distinct from error, and normal re-render does not duplicate a ready lookup',async()=>{
  const empty=[];const f=fixture(async()=>({rows:empty}));await f.load();await f.load();
  assert.equal(f.state.doneStatus,'ready');assert.equal(f.state.doneRows,empty);assert.equal(f.requests.length,1);
});
test('failed refresh keeps the last validated same-scope rows, but switching people drops them',async()=>{
  let n=0; const rows=[{id:'only-a'}];const f=fixture(async()=>{if(n++)throw Error('network');return {rows};});
  await f.load();await f.load(true);assert.equal(f.state.doneStatus,'error');assert.equal(f.state.doneRows,rows);
  f.state.person='B';await f.load();assert.equal(f.state.doneRows,null);
});
test('late A response cannot replace a newer A request after A-B-A',async()=>{
  const resolve=[];const f=fixture(()=>new Promise(r=>resolve.push(r)));const a=f.load();f.state.person='B';const b=f.load();f.state.person='A';const c=f.load();
  const fresh=[{id:'fresh-a'}];resolve[2]({rows:fresh});await c;
  resolve[0]({rows:[{id:'old-a'}]});resolve[1]({rows:[{id:'b'}]});await Promise.all([a,b]);assert.equal(f.state.doneRows,fresh);
});
test('duplicates in progress are coalesced, and malformed results count as a retryable failure',async()=>{
  let resolve;const f=fixture(()=>new Promise(r=>{resolve=r;}));const pending=f.load();await f.load();assert.equal(f.requests.length,1);resolve({});await pending;assert.equal(f.state.doneStatus,'error');
});
