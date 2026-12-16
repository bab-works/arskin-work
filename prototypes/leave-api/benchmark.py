"""Measure click to confirmed DB response in Chromium. Requires Python playwright."""
import asyncio
from datetime import date, timedelta
import json
import math
import os
from statistics import median
import sys

from playwright.async_api import async_playwright

async def bench(browser, url, width, delay, start):
    page = await browser.new_page(viewport={'width':width,'height':900}, is_mobile=width<900, has_touch=width<900)
    if delay:
        async def route(req):
            await asyncio.sleep(delay / 1000)
            await req.continue_()
        await page.route('**/leave', route)
    await page.goto(url)
    samples=[]
    for i in range(31):
        await page.locator('[name=day]').fill((date(2027,1,1)+timedelta(days=start+i)).isoformat())
        await page.get_by_role('button',name='등록').click()
        await page.locator('#status[data-ms]').wait_for(timeout=6000)
        samples.append(float(await page.locator('#status').get_attribute('data-ms')))
    first,*warm=samples
    await page.close()
    return {'width':width,'added_delay_ms':delay,'first_ms':round(first,1),'warm_n':len(warm),
            'p50_ms':round(median(warm),1),'p95_ms':round(sorted(warm)[math.ceil(.95*len(warm))-1],1),
            'max_ms':round(max(warm),1),'within_100':sum(x<=100 for x in warm)}

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
        for width,delay,start in [(1440,0,0),(390,0,40),(1440,100,80)]:
            print(json.dumps(await bench(browser,sys.argv[1],width,delay,start)),flush=True)
        await browser.close()

asyncio.run(main())
