"""Run real clicks and touch taps against the packaged file:// version."""
from pathlib import Path
import sys
import tempfile
from playwright.sync_api import sync_playwright

url = Path(sys.argv[1]).resolve().as_uri()
chromium = sys.argv[2]
with sync_playwright() as pw, tempfile.TemporaryDirectory() as profile:
    ctx = pw.chromium.launch_persistent_context(
        profile, executable_path=chromium, headless=True,
        args=['--no-sandbox'], viewport={'width': 320, 'height': 590},
        is_mobile=True, has_touch=True, device_scale_factor=1,
    )
    page = ctx.pages[0]
    page.add_init_script('Math.random=()=>.045')
    errors, remote = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: remote.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.goto(url)
    assert page.title() == 'IN-SECT · Laboratoire solo'
    assert page.locator('#board button').count() == 25
    def layout():
        for selector in ('nav', '#board', '#restart', '#event'):
            assert page.locator(selector).evaluate('(el) => el.getBoundingClientRect().bottom') <= 590, selector
        assert page.evaluate('document.documentElement.scrollWidth') == 320
        assert page.locator('.cell').first.bounding_box()['width'] >= 44
    def score(i): assert page.locator('#score').inner_text() == str(i)
    layout()
    page.locator('.cell').nth(21).tap()
    score(3)
    assert page.locator('#event').inner_text() == 'Fusion ! +3'
    page.locator('[data-kind=beetle]').tap(); layout(); score(0)
    # Diagonal / no highlighted line: ignored.
    page.locator('.cell').nth(16).tap(force=True); score(0)
    page.locator('.cell').nth(7).tap(); score(4)
    assert '2 dépouilles' in page.locator('#event').inner_text()
    page.locator('[data-kind=nest]').tap(); layout(); score(0)
    page.locator('.cell').nth(17).tap(); score(1)
    assert 'Capture !' in page.locator('#event').inner_text()
    for _ in range(40):
        if page.locator('#end').is_visible(): break
        page.locator('.cell[aria-disabled=false]').first.tap()
    assert page.locator('#end').is_visible()
    previous_best = page.locator('#best').inner_text()
    page.locator('#again').tap(); score(0)
    assert page.locator('#end').is_hidden()
    assert page.locator('#best').inner_text() == previous_best
    page.reload()
    assert page.locator('#best').inner_text() == '3'
    assert page.locator('#board img').evaluate_all('(imgs) => imgs.every(i=>i.complete&&i.naturalWidth>0)')
    if len(sys.argv)>3:
        for kind in ('fusion','beetle','nest'):
            page.locator(f'[data-kind={kind}]').tap()
            page.screenshot(path=str(Path(sys.argv[3])/f'{kind}.png'))
    assert not errors, errors
    assert not remote, remote
    desktop=ctx.new_page()
    desktop.set_viewport_size({'width':1280,'height':800})
    desktop.goto(url)
    desktop.locator('.cell').nth(21).click()
    assert desktop.locator('#score').inner_text() == '3'
    desktop.locator('#restart').click()
    assert desktop.locator('#score').inner_text() == '0'
    ctx.close()
print('Mobile tactile 320×590 + bureau 1280×800 : actions, défaite, reprise, records, sprites, zéro réseau et zéro exception.')
