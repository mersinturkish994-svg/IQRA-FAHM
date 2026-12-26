"""Run from repository root with Python Playwright and system Chromium."""
import shutil
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = Path(tmp) / 'IQRA-FAHM'
    shutil.copytree('.', root, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=tmp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/IQRA-FAHM/'
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    ctx = browser.new_context(viewport={'width': 320, 'height': 720})
    page = ctx.new_page()
    page.set_default_timeout(6000)
    page.goto(url)
    page.wait_for_function('!!navigator.serviceWorker.controller')
    for width in (320, 390, 1280):
        page.set_viewport_size({'width':width, 'height':800})
        for track in ('#fahm', '#iqra'):
            page.click(track)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#options button')
    assert 'неверно' in page.inner_text('#feedback')
    page.reload()
    assert page.inner_text('#symbol') == 'ب'
    page.locator('#options button').nth(1).press('Enter')
    page.reload()
    assert page.inner_text('#symbol') == 'ت'
    page.click('summary')
    with page.expect_download() as download:
        page.click('#save')
    page.locator('#options button').last.click()
    page.set_input_files('input', dict(name='bad.json', mimeType='application/json', buffer=b'{'))
    page.get_by_text('Импорт не выполнен', exact=False).wait_for()
    assert '2 из 2' in page.inner_text('#count')
    page.on('dialog', lambda d: d.accept())
    page.set_input_files('input', download.value.path())
    page.get_by_text('Прогресс восстановлен.').wait_for()
    assert page.inner_text('#symbol') == 'ت'
    ctx.set_offline(True)
    page.close()
    page = ctx.new_page()
    page.goto(url)
    page.click('#fahm')
    assert page.inner_text('#symbol') == 'كِتَاب'
    ctx.set_offline(False)
    worker = root / 'sw.js'
    worker.write_text(worker.read_text().replace("'v1'", "'v2'"))
    page.evaluate('navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)')
    page.wait_for_function('async () => !!(await navigator.serviceWorker.ready).waiting')
    page.close()
    page = ctx.new_page()
    page.goto(url)
    page.wait_for_function("async () => (await caches.keys()).length===1 && (await caches.keys())[0].endsWith('v2')")
    ctx.set_offline(True)
    page.reload()
    assert page.inner_text('#symbol') == 'ت'
    print('PASS Chromium', browser.version)
    browser.close()
    server.shutdown()
