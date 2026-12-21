"""Optional browser test. Requires playwright and its Chromium runtime."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'dist/index.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in (390, 1024, 1440):
        errors=[]
        page=browser.new_page(viewport={"width":width,"height":900}, reduced_motion="reduce")
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        page.locator('.tourBtn').click()
        page.locator('#freighter').wait_for()
        assert page.locator('#engineTag').text_content() in ('Canvas 3D','WebGL')
        page.locator('[data-voyage="cargo"]').click()
        page.get_by_text('Load cargo',exact=True).wait_for()
        for angle in ['deck','bow','beam','in','out','reset']:
            page.locator(f'[data-voyage="{angle}"]').click()
        page.locator('.shipTop button').click()
        page.locator('.trailStart').click()
        page.locator('#voyager').wait_for()
        page.locator('[data-hop="1"]').click()
        page.locator('[data-hop="2"]').click()
        page.locator('[data-summit]').click()
        page.locator('.intro .enter').click()
        page.locator('.openSignals').click()
        page.locator('[data-shape="1"]').click()
        page.locator('[data-shape="2"]').click()
        page.locator('[data-priority="3"]').click()
        assert 'f52ec33325' in page.locator('#starDetail').text_content()
        page.locator('.signalClose').click()
        page.locator('[data-drill="25-f52ec33325"]').first.click()
        page.locator('.decision').wait_for()
        page.locator('[data-action="simulateCase"]').click()
        page.locator('[data-service]').first.click()
        page.locator('[data-action="approve"]').click()
        page.get_by_text('Approved',exact=True).first.wait_for()
        for view in ('operations','demand','model','reports','overview','investigations','recovery'):
            page.locator('nav a[href="#'+view+'"]').click()
            page.locator('nav a[href="#'+view+'"][aria-current]').wait_for()
            if view!='overview':
                page.locator('.heading .holo').wait_for()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2"),(width,view)
        assert not errors,errors
        page.close()
    browser.close()
