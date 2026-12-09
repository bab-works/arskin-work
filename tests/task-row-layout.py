"""Run with ARSKIN_TEST_URL, CHROMIUM_PATH, optionally WIDTH and THEME. Uses mocked API only."""
import datetime
import json
import os
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
from browser_fixtures import TODAY, install

width = int(os.environ.get("WIDTH", "1440"))
theme = os.environ.get("THEME", "light")
mobile = width <= 600
yesterday = str(datetime.date.fromisoformat(TODAY) - datetime.timedelta(days=1))
title = "검수) " + "긴 업무 제목을 수정해도 끝까지 표시되어야 합니다 " * 3
tasks = [
    dict(id="layout-edit", date=TODAY, section="변동업무", col="L", text=title.strip(),
         status="doing", start="", end=""),
    dict(id="layout-date", date=TODAY, section="변동업무", col="L", text="날짜 수정 검수 업무",
         status="done", completed=yesterday, start="", end=""),
]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"])
    ctx = browser.new_context(viewport=dict(width=width, height=900), is_mobile=mobile,
                              has_touch=mobile, color_scheme=theme, reduced_motion="reduce")
    requests = install(ctx)

    def fixture(route):
        u = urlparse(route.request.url)
        params = parse_qs(u.query)
        if u.hostname == "script.google.com" and route.request.method == "GET" and (
            params.get("action") == ["generate"] or (not params.get("action") and params.get("who") != ["공통"])
        ):
            route.fulfill(status=200, content_type="application/json", body=json.dumps(dict(rows=tasks)),
                          headers={"Access-Control-Allow-Origin": "*"})
        else:
            route.fallback()

    ctx.route("**/*", fixture)
    page = ctx.new_page()
    page.goto(os.environ.get("ARSKIN_TEST_URL", "http://127.0.0.1:8132"))
    page.locator((".bottomnav" if mobile else "#sidebar") + " [data-view=daily]").first.click()
    edit = page.locator('#report [data-id="layout-edit"]')
    field = edit.get_by_role("textbox")
    field.click()
    field.fill("테스트 " + "한글제목입력" * 35 + " END")
    assert field.evaluate("(t) => t.getBoundingClientRect().height > 30 && t.scrollWidth <= t.clientWidth + 1")
    assert edit.evaluate("""row => {
      const rect = s => row.querySelector(s).getBoundingClientRect();
      const t = rect('.tx'), b = rect('.project-start');
      const last = row.querySelector('.tx').lastChild;
      const range = document.createRange(); range.setStart(last, last.length - 3); range.setEnd(last, last.length);
      const end = range.getBoundingClientRect();
      return (t.right <= b.left || t.bottom <= b.top) && end.left >= t.left && end.right <= t.right;
    }"""), "long title and its last characters must not be covered"
    field.press("Escape")
    assert field.inner_text() == title.partition(") ")[2].strip()

    completed = page.locator('#report [data-id="layout-date"]')
    date = completed.get_by_label("완료일 수정")
    date.scroll_into_view_if_needed()
    if not mobile:
        completed.hover()
    date.evaluate("(input) => input.addEventListener('click', () => input.dataset.clicked = 'yes')")
    box = completed.locator(".done-date").bounding_box()
    click = page.touchscreen.tap if mobile else page.mouse.click
    click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    assert date.get_attribute("data-clicked") == "yes"
    assert not completed.locator("xpath=following-sibling::*[1][contains(@class, 'sub-add')]").count()
    page.keyboard.press("Escape")
    date.fill(TODAY, force=True)
    page.wait_for_function("""d => [...document.querySelectorAll('#report .done-date input')]
      .some(i => i.value === d)""", arg=TODAY)
    for _ in range(20):
        if any(x.get("action") == "upsert" and any(
                r["id"] == "layout-date" and r.get("completed") == TODAY for r in x.get("rows", []))
                for x in requests):
            break
        page.wait_for_timeout(100)
    else:
        raise AssertionError("completion date change was not saved to the mocked API")
    completed.get_by_role("button", name="+ 하위 업무").click()
    completed.locator("xpath=following-sibling::*[1][contains(@class, 'sub-add')]/input").wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print(f"PASS: long title, date click/save and separate subtask click at {width}px ({theme})")
    browser.close()
