"""python3 tests/mobile-ui.py --axe /path/to/axe.min.js (serve checkout on port 3000)."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_fixtures import install

args=argparse.ArgumentParser();args.add_argument('--axe',required=True);args.add_argument('--artifacts',default='/tmp/arskin-mobile-review');args=args.parse_args()
out=Path(args.artifacts);out.mkdir(parents=True,exist_ok=True)

def go(page,view):
    page.locator('#menuBtn').click()
    target=page.locator('.nav [data-view="'+view+'"]')
    if not target.count():target=page.locator('#sidebar [data-view="'+view+'"]')
    target.first.click()
    page.wait_for_function("!document.documentElement.classList.contains('drawer-open')")
    page.wait_for_timeout(100)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
    install(context);page=context.new_page();page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(e.stack))
    page.goto('http://127.0.0.1:3000',wait_until='networkidle')
    assert not errors,errors
    assert 'maximum-scale' not in page.locator('meta[name=viewport]').get_attribute('content')
    page.locator('.skip-link').focus();page.keyboard.press('Enter');assert page.evaluate("document.activeElement.id==='mainContent'")
    page.locator('#menuBtn').click()
    assert page.locator('#sidebar').get_attribute('aria-modal')=='true'
    assert page.locator('main').evaluate('(e)=>e.inert')
    page.locator('.drawer-close').focus();page.keyboard.press('Shift+Tab')
    assert page.evaluate("document.querySelector('#sidebar').contains(document.activeElement)")
    page.keyboard.press('Tab');assert page.locator('.drawer-close').evaluate('(e)=>e===document.activeElement')
    page.keyboard.press('Escape');assert not page.locator('main').evaluate('(e)=>e.inert')
    assert page.locator('#menuBtn').evaluate('(e)=>e===document.activeElement')
    print('PASS: skip link; drawer focus loop, inert background, Escape and focus restoration')

    go(page,'stock');page.locator('.sk-name b').wait_for()
    name=page.locator('.sk-name b').first
    assert name.evaluate('(e)=>getComputedStyle(e).whiteSpace')!='nowrap'
    for field in page.locator('.sk-log').all():assert field.bounding_box()['height']>=44
    assert page.locator('.sk-min').first.is_visible(), 'mobile must not hide stock threshold'
    page.evaluate('scrollTo(0,document.body.scrollHeight)');go(page,'hospital')
    assert page.evaluate('scrollY')==0
    first=page.locator('button.ck-day').first;first.focus();page.keyboard.press('ArrowRight')
    assert page.locator('button.ck-day').nth(1).evaluate('(e)=>e===document.activeElement')
    print('PASS: readable stock cards, 44px inputs, visible thresholds, screen-change scroll reset and calendar keyboard dates')
    go(page,'stock')
    page.evaluate("""()=>{const nativeFetch=window.fetch;window.fetch=async(...args)=>{const body=args[1]?.body;if(body&&JSON.parse(body).action==='stock'&&JSON.parse(body).op==='log')await new Promise(r=>setTimeout(r,500));return nativeFetch(...args)}}""")
    page.locator('.sk-log').nth(0).fill('5');page.locator('.sk-log').nth(1).focus();page.locator('.sk-log').nth(1).fill('7')
    page.wait_for_timeout(800)
    assert page.locator('.sk-log').nth(1).input_value()=='7'
    assert page.locator('.sk-log').nth(1).evaluate('(e)=>e===document.activeElement')
    page.locator('.sk-log').nth(1).fill('');page.locator('.sk-log').nth(1).blur()
    print('PASS: asynchronous save preserves the next stock field and focus')


    go(page,'clinic');page.locator('.cl-off').click();page.locator('.slide-panel').wait_for()
    assert page.locator('.app').evaluate('(e)=>e.inert')
    page.evaluate("void window.ask('실제 데이터와 무관한 모의 확인',{title:'검수',ok:'닫기'})")
    page.wait_for_function("document.querySelector('dialog[open]')?.contains(document.activeElement)")
    page.keyboard.press('Escape');page.locator('dialog[open]').wait_for(state='hidden')
    page.locator('.sp-x').click();page.locator('.slide-panel').wait_for(state='detached')
    assert not page.locator('.app').evaluate('(e)=>e.inert')
    print('PASS: shared slide-panel scope coexists with native confirmation dialog')

    allowed=page.evaluate("""()=>{const e=new Event('gesturestart',{cancelable:true});window.dispatchEvent(e);return !e.defaultPrevented}""")
    assert allowed,'pinch zoom must remain available'
    page.evaluate("""()=>{const t=document.querySelector('main'),a=new Touch({identifier:1,target:t,clientX:180,clientY:200}),b=new Touch({identifier:2,target:t,clientX:230,clientY:200});t.dispatchEvent(new TouchEvent('touchstart',{touches:[a],bubbles:true}));const move=new TouchEvent('touchmove',{touches:[a,b],bubbles:true,cancelable:true});t.dispatchEvent(move);if(move.defaultPrevented)throw Error('multi-touch blocked');t.dispatchEvent(new TouchEvent('touchcancel',{touches:[],changedTouches:[a,b],bubbles:true}));}""")
    page.evaluate('scrollTo(0,0); window.__originalRefresh=window.appRefresh')
    page.evaluate("""()=>{window.appRefresh=async()=>{throw Error('검수용 연결 실패')};const t=document.querySelector('main'),a=new Touch({identifier:1,target:t,clientX:180,clientY:100}),b=new Touch({identifier:1,target:t,clientX:180,clientY:320});t.dispatchEvent(new TouchEvent('touchstart',{touches:[a],bubbles:true}));t.dispatchEvent(new TouchEvent('touchmove',{touches:[b],bubbles:true,cancelable:true}));t.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[b],bubbles:true}));}""")
    page.wait_for_function("document.querySelector('.ptr .sr-only')?.textContent==='검수용 연결 실패'")
    assert not page.locator('.ptr').evaluate('(e)=>e.classList.contains("spin")')
    page.evaluate('window.appRefresh=window.__originalRefresh')
    print('PASS: zoom/multi-touch preserved; failed pull-to-refresh reports failure')

    findings={}
    for view in ['clinic','daily','calendar','hospital','notice','trial','stock','calls','offsheet','overtime','settings']:
        go(page,view);page.wait_for_timeout(150)
        page.add_script_tag(path=args.axe)
        issues=page.evaluate("async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))}")
        findings[view]=issues
        assert not issues,(view,issues)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),view
        page.screenshot(path=str(out/(view+'-390.png')),full_page=True)
    print('PASS: 11 mobile screens, automated WCAG A/AA checks, no page overflow')
    go(page,'offsheet');page.locator('#offsheetHub td.xs-e button').first.focus();page.keyboard.press('Enter');page.locator('#offsheetHub .xs-in').wait_for();page.keyboard.press('Escape');assert page.locator('#offsheetHub td.xs-e button').first.evaluate('(e)=>e===document.activeElement')
    print('PASS: spreadsheet cell keyboard editing and Escape focus restoration')
    go(page,'calendar');page.locator('.bottomnav [data-view=calendar]').click();assert page.locator('#viewCalendar').is_visible()
    print('PASS: tapping the current mobile tab keeps the current screen')
    for width,height in [(320,640),(375,812),(430,932),(768,1024),(844,390),(1280,900),(1920,1080)]:
        page.set_viewport_size({'width':width,'height':height})
        for view in ['clinic','stock','hospital','offsheet','calendar']:
            if width>900:
                page.locator('.nav [data-view="'+view+'"]').first.click()
            else:go(page,view)
            page.wait_for_timeout(70)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,view)
        print('PASS: layout',width,height)
    # 아이패드 터치: 권한 표는 스크롤로 안 바뀌고 톡 눌러야만 바뀜, 저장 전 확인 / 조직도 팀·직책·구글 표시, 간호·피부 연달아
    ipad=browser.new_context(**p.devices['iPad Pro 11'],reduced_motion='reduce');install(ipad);tp=ipad.new_page();tp.on('pageerror',lambda e:errors.append(e.stack))
    tp.goto('http://127.0.0.1:3000',wait_until='networkidle')
    tp.locator('#menuBtn').click();tp.locator('.nav [data-view="settings"], #sidebar [data-view="settings"]').first.click()
    # 설정: 아이패드 세로(모바일 폭)는 목록 → 상세, 뒤로가기로 목록, 덜 쓰는 항목은 '기타' 아래
    keys=tp.locator('.set-item').evaluate_all('(b)=>b.map(x=>x.dataset.k)');assert keys.index('hol')>keys.index('org') and keys[-1]=='menu',keys
    assert tp.locator('.set-body').is_hidden()
    tp.locator('.set-item[data-k="org"]').tap();assert tp.locator('#set-org').is_visible() and tp.locator('.set-nav').is_hidden()
    tp.go_back();tp.locator('.set-nav').wait_for();assert tp.locator('#viewSettings').is_visible()
    tp.locator('.set-item[data-k="perm"]').tap()
    tp.locator('.pm-c').first.wait_for()
    cell=tp.locator('.pm-c').first;before=cell.get_attribute('class')
    assert cell.evaluate("(e)=>getComputedStyle(e).touchAction")!='none','cells must let the table scroll'
    cell.dispatch_event('pointerdown',{'pointerType':'touch','button':0,'isPrimary':True});assert tp.locator('.pm-c').first.get_attribute('class')==before,'touch-down (scroll start) must not change a cell'
    cell.tap();assert 'chg' in tp.locator('.pm-c').first.get_attribute('class'),'a tap changes the cell'
    tp.locator('.pm-save').tap();tp.locator('dialog[open]').wait_for();tp.keyboard.press('Escape');tp.locator('dialog[open]').wait_for(state='hidden')
    assert tp.locator('.pm-bar.on').count()==1,'cancelling the confirmation keeps the draft unsaved'
    teams=tp.locator('.pm-team th').all_inner_texts();ti=[t.split()[0] for t in teams];assert ti.index('피부')==ti.index('간호')+1,ti
    tp.locator('#set-perm .set-back').tap();tp.locator('.set-item[data-k="org"]').tap()
    tp.locator('.org-p').first.wait_for();assert tp.locator('.org-p .org-dept').count()>0 and tp.locator('.org-g:not(.off) svg').count()>0 and tp.locator('.org-g.off').count()==1
    assert '1명' in tp.locator('.org-clean').inner_text()
    tp.screenshot(path=str(out/'settings-ipad.png'),full_page=True);ipad.close()
    print('PASS: settings list → detail and back; iPad permission table scroll-safe taps, save confirmation, nurse/skin adjacent, org team/position/Google marks')
    assert not errors,errors
    (out/'axe-results.json').write_text(json.dumps(findings,ensure_ascii=False,indent=2))
    browser.close()
