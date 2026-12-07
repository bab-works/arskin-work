"""Measure/verify priority worksheets in a local Chromium, with synthetic API and no live data.
Usage: CHROMIUM_PATH=/tmp/chromium python tests/perf-sheets.py BASELINE_URL CANDIDATE_URL
"""
import asyncio
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from statistics import median
from urllib.parse import parse_qs, urlsplit

from playwright.async_api import async_playwright

TODAY = datetime.now(timezone(timedelta(hours=9))).date()
D, YEAR = TODAY.isoformat(), str(TODAY.year)
ANNUAL = YEAR + '연차'
DELAYS = {'boot': .20, 'month': .36, 'year': .58, 'annual': .66, 'director-short': .54, 'director-calendar': .9}
ME = re.search(r"DEFAULT_PERSON: '([^']+)'", (Path(__file__).resolve().parents[1] / 'config.js').read_text()).group(1)

def grid(name, part=False):
    if name == ANNUAL:
        rows = [['연차'], ['이름', '이월', '1월', '2월', '남은 연차']] + [[f'가상 직원 {i:02}', 2, 1, 1, 4] for i in range(18)]
        nc = 5
    else:
        rows, nc = [], 33
        for month in range(1, 13):
            day = [f'{YEAR}.{month}월', *range(1, 32), '합계']
            crew = [[f'가상 직원 {i:02}', '연차', *[''] * 30, 1] for i in range(18)]
            rows.extend([day, *crew, []] if not part or month == TODAY.month else [[] for _ in range(20)])
    v = [[str(x) for x in row] + [''] * (nc-len(row)) for row in rows]
    return dict(name=name, rows=len(v), cols=nc, v=v, f=[], s={}, m=[], w=[60]*nc, n={}, part=part)

async def scenario(browser, base, version, width, how):
    context = await browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=width < 900, has_touch=width < 900, reduced_motion='reduce')
    await context.add_init_script("localStorage.accessCode='sheet-fixture';")
    p = await context.new_page()
    records, errors = [], []
    edits = {}
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(6000)

    async def intercept(r):
        u = urlsplit(r.request.url)
        if u.hostname in ['localhost', '127.0.0.1']:
            return await r.continue_()
        if u.hostname != 'script.google.com':
            return await r.abort()
        q = json.loads(r.request.post_data) if r.request.method == 'POST' else {k:v[0] for k,v in parse_qs(u.query).items()}
        a = q.get('action','rows')
        label = a
        def body(q):
            a = q.get('action', 'rows')
            if a == 'boot':
                return dict(me=ME, admin=False, marketer=True, deny=['offsheet'] if how=='denied' else [], staff=[], tasks=[], leaves=[], members=[ME, '원장님'], sv='fixture')
            if a == 'xsheet':
                tab = q.get('tab') or YEAR
                if q.get('op')=='set':
                    if q['v']=='FAIL': return {'error': 'fixture write failed'}
                    edits[q['r']-1,q['c']-1] = q['v']; return {'ok': True}
                g = grid(tab, q.get('part')=='month')
                if tab == YEAR:
                    for (r,c),v in edits.items(): g['v'][r][c] = v
                return dict(ready=True, canEdit=how!='readonly', mgr=False, up=False, tabs=[YEAR, ANNUAL], grid=g)
            if a == 'rows':
                return {'rows':[dict(id='director-fixture', date=D, section='원장님리스트', col='릴스촬영', status='todo', text='워크시트 검수용 업무', start='', end='')] if q.get('who') == '원장님' else []}
            if a == 'multi':
                return {'results':[body(x) for x in json.loads(q.get('q','[]'))]}
            if a == 'notice':
                return {'notices':[]}
            if a == 'trial':
                return {'events':[], 'intake':[], 'sources':[], 'sheets':[]}
            return {'grid':[], 'items':[], 'rows':[], 'sent':[], 'nudges':[], 'acks':[], 'ok':True}
        if a == 'xsheet':
            label = 'sheet-save' if q.get('op')=='set' else 'annual' if q.get('tab')==ANNUAL else 'month' if q.get('part')=='month' else 'year'
        if a == 'rows' and q.get('who') == '원장님':
            label = 'director-calendar' if q.get('from','') < D[:7]+'-01' and (datetime.fromisoformat(q['to'])-datetime.fromisoformat(q['from'])).days > 35 else 'director-short'
        records.append(label)
        await asyncio.sleep(DELAYS.get(label, .38 if label=='sheet-save' else .08))
        try:
            await r.fulfill(status=200,content_type='application/json',body=json.dumps(body(q)), headers={'Access-Control-Allow-Origin':'*'})
        except Exception:
            if not p.is_closed():
                raise

    await context.route('**/*', intercept)
    async def raf():
        await p.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    async def click(selector, stable):
        start=time.perf_counter()
        await p.locator(selector).first.evaluate('(e)=>e.click()')
        await p.wait_for_function('s => !!document.querySelector(s)?.getClientRects().length', arg=stable)
        await raf()
        return round((time.perf_counter()-start)*1000)
    off='#sidebar [data-view=offsheet]'
    director='#sidebar [data-view=director]'
    sheet='#offsheetHub .xn-tbl:not(.xn-ltbl)'
    ann='#offsheetHub [data-tab="'+ANNUAL+'"]'
    annual='#offsheetHub .xn-ltbl'
    await p.goto(base,wait_until='domcontentloaded')
    await p.locator('#viewClinic:not(.hidden) #clinicHub h1').first.wait_for()
    if how == 'denied':
        await asyncio.sleep(1.9)
        await p.locator(off).first.evaluate('(e)=>e.click()')
        assert 'month' not in records and 'year' not in records and 'annual' not in records
        assert await p.locator('#viewOffsheet').is_hidden()
        await context.close()
        return {}
    if how in ('edit', 'readonly'):
        await click(off, sheet)
        if how=='readonly':
            assert await p.locator('#offsheetHub td.xn-e button').count()==0
        else:
            cell = '#offsheetHub td.xn-e'
            for marker in ['OFF', 'FAIL']:
                await p.locator(cell+' button').first.evaluate('(e)=>e.click()')
                await p.locator('.xn-pop [name=f0]').fill(marker)
                await p.locator('.xn-pop .primary').click()
                assert await p.locator(cell+' .xn-chip').first.inner_text() == marker
                await p.wait_for_function("!document.querySelector('#offsheetHub .xs-sv')?.textContent.includes('저장 중')")
                assert await p.locator(cell+' .xn-chip').first.inner_text() == 'OFF'
            assert records.count('sheet-save')==2, records
        assert not errors, errors
        await context.close()
        return {}
    if how == 'warmed':
        await asyncio.sleep(2.5)
    if how == 'director':
        first = await click(director,'#report .titlebar')
        await asyncio.sleep(1.15)
        before = records.count('director-calendar')
        if width < 900:
            await p.locator('[data-pane=shared]').evaluate('(e)=>e.click()')
            await asyncio.sleep(1.15)
            assert records.count('director-calendar') >= 1
            if version=='after': assert before == 0, records
        assert not errors, errors
        out=dict(director=first, director_background=before, marketing_calendar=records.count('calendar'))
        await context.close()
        return out
    # Enter annual as soon as the current-month table appears to exercise request coalescing.
    off_ms = await click(off,sheet)
    await asyncio.sleep(.15)
    annual_ms = await click(ann,annual)
    await asyncio.sleep(.70)
    count = {k:records.count(k) for k in ['month','annual','year']}
    await p.locator('#brandHome').first.evaluate('(e)=>e.click()')
    warm_annual = await click(off,annual)
    await p.evaluate("window.originalTable = document.querySelector('#offsheetHub table');")
    await p.locator('#brandHome').first.evaluate('(e)=>e.click()')
    await click(off,annual)
    if version=='after':
        assert count['annual']==1, (count, records)
        assert await p.evaluate("window.originalTable === document.querySelector('#offsheetHub table')")
        await p.locator(f'#offsheetHub [data-tab="{YEAR}"]').evaluate('(e)=>e.click()')
        await p.locator(sheet).first.wait_for()
        await p.locator('#offsheetHub .xn-months button').nth(10).wait_for()
        await p.locator('#offsheetHub .xn-months button').nth(0).click(force=True)
        assert await p.locator('#offsheetHub .xn-months button').nth(0).get_attribute('aria-selected') == 'true'
    assert not errors, errors
    await context.close()
    return dict(off=off_ms, annual_ms=annual_ms, annual_revisit=warm_annual, **count)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'), args=['--no-sandbox'])
        if not os.getenv('REGRESSION_ONLY'):
            for width in (390, 1440):
                for how in ('cold', 'warmed', 'director'):
                    for base, version in zip(sys.argv[1:3], ('before','after')):
                        values = [await scenario(browser, base, version, width, how) for _ in range(int(os.getenv('SAMPLES','3')))]
                        print(width, how, version, json.dumps({k:median([r[k] for r in values]) for k in values[0]}), flush=True)
        for how in ('denied', 'readonly', 'edit'):
            await scenario(browser, sys.argv[2], 'after', 390, how)
            print(how, 'pass', flush=True)
        await browser.close()
asyncio.run(main())
