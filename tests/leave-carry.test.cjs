// 이월 연차 계산: app.js 에서 계산 함수만 떼어 내 확인
const {test}=require('node:test'),assert=require('node:assert/strict'),src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=cut('  function leaveBalance(','  function renderHospital()')+cut('  function entitle(','  console.assert(entitle');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const run=(st,today,leaves=[])=>new Function('state','iso','todayKst',code+';return leaveBalance')({staff:[st],leaves},iso,()=>today)('차가영',today);
const st={name:'차가영',hired:'2025-04-07',carry:'11',carryFrom:'2026-04-07'};
test('발생 15 + 이월 11 = 26, 쓴 만큼 잔여에서 빠지고 다음 기념일부터는 이월이 사라진다',()=>{
 let b=run(st,'2026-12-28');assert.deepEqual([b.en.days,b.carry,b.total,b.left],[15,11,26,26]);
 b=run(st,'2026-12-28',[{who:'차가영',date:'2026-05-01',kind:'연차'},{who:'차가영',date:'2026-05-02',kind:'오전 반차'},{who:'차가영',date:'2026-03-01',kind:'연차'}]);assert.equal(b.left,24.5);
 b=run(st,'2027-04-07');assert.deepEqual([b.carry,b.left],[0,15]);
 assert.equal(run({name:'차가영',hired:'2025-04-07'},'2026-12-28').left,15);
});
