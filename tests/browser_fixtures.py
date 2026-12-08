"""Synthetic browser data. All external requests are intercepted; no real API writes."""
import datetime,json
from urllib.parse import urlparse,parse_qs
TODAY=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d')
PEOPLE=[{'name':'박선희','team':'마케팅'},{'name':'전성환','team':'마케팅'},{'name':'양욱정','team':'마케팅'},{'name':'테스트 간호','team':'간호'},{'name':'테스트 상담','team':'상담'},{'name':'테스트 피부','team':'피부'}]

def install(context, identity=None, leaves=None, hospital=None, calendar_perms=None):
    context.add_init_script("localStorage.accessCode='local-browser-fixture';")
    requests=[]
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname in ['localhost','127.0.0.1']:
            return r.continue_()
        if u.hostname!='script.google.com':
            return r.abort()
        b=json.loads(r.request.post_data) if r.request.method=='POST' else {k:v[0] for k,v in parse_qs(u.query).items()}
        requests.append(b)
        a=b.get('action')
        j={'rows':[],'tasks':[],'items':[],'leaves':[],'tags':[],'deletedTags':[],'events':[],'notices':[],'signups':[],'accounts':[],'members':[],'nudges':[],'acks':[],'sent':[],'holidays':[],'sheets':[],'plan':[],'leads':[],'edit':{},'grid':[]}
        if a=='boot':
            j.update(me='전성환',admin=True,marketer=True,offboard=True,inventory={'read':True,'edit':True},stock=True,staff=PEOPLE,deny=[],readOnly=[],ro=[],perms={},permsRo={},members=[x['name'] for x in PEOPLE],cards={},sv='fixture')
        elif a=='stock':
            j.update(month=TODAY[:7],url='https://example.com/fixture',canEdit=True,canLog=True,admin=True,cands=['테스트 간호'],lead='테스트 간호',mins={'fixture':10},items=[{'key':'fixture','team':'간호','cat':'소모품','name':'검수용 품목 · 실제 업무 데이터 아님','stock':5,'inQ':20,'outQ':15,'log':{}}])
        elif a=='calls':
            j.update(leads=[{'kind':'lc','src':'fixture','tab':'검수','r':2,'camp':'검수 캠페인','name':'가상 고객','at':'12/05 10:00','when':'','proc':'검수 항목','cols':{},'m1':'','lcState':''}],edit={})
        elif a=='notice':
            j.update(can=True,notices=[{'id':'fixture-notice','title':'모바일 검수용 안내 · 긴 제목도 끝까지 읽을 수 있어야 합니다','body':'실제 업무 공지가 아닙니다.','at':TODAY+'T09:00:00','by':'전성환','pin':False,'from':TODAY,'to':TODAY}])
        elif a=='xsheet':
            v=[['검수표','','','','','','',''],['직원','구분','1일','2일','3일','4일','5일','합계'],['가상 직원','휴무','','오프','','','','']]
            j.update(ready=True,canEdit=True,mgr=True,up=True,url='https://example.com/fixture',tabs=['검수'],grid={'name':'검수','rows':3,'cols':8,'v':v,'w':[120,80,70,70,70,70,70,90],'f':[],'m':[],'s':{}})
        elif a=='content':
            j.update(instagram=[],hongzz=[],blog=[],updated='모의 데이터')
        elif a=='accounts':
            j.update(perms={},accounts=[{'code':'fixture-'+str(i),'name':x['name'],'g':x['name']!='테스트 간호'} for i,x in enumerate(PEOPLE)])
        if not a or a=='generate':
            j['rows']=[{'id':'fixture-task','date':TODAY,'section':'변동업무','col':'L','status':'todo','text':'모바일 입력 동작을 확인하는 가상 업무','start':'','end':''}] if b.get('who')!='공통' else []
        if a=='boot' and identity: j.update(identity)
        if a in ['boot','leaves'] and leaves is not None: j['leaves']=leaves
        if a=='hospitalLeaves' and hospital is not None: j=hospital() if callable(hospital) else hospital
        if a=='leaveAdd' and leaves is not None: j['leaves']=leaves
        if a=='calendarPermissionSave' and calendar_perms is not None: j={'leavePerms':[x|{'mode':next((y['mode'] for y in b['changes'] if y['name']==x['name']),x['mode'])} for x in calendar_perms]}
        r.fulfill(status=200,content_type='application/json',body=json.dumps(j),headers={'Access-Control-Allow-Origin':'*'})
    context.route('**/*',route)
    return requests
