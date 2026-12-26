"""Run from repository root with the same dependencies as browser.py."""
import json
import shutil
import tempfile
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright


class Failures(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / 'IQRA-FAHM'
        shutil.copytree('.', self.root, ignore=shutil.ignore_patterns('.git', 'node_modules'))
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=tmp.name))
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{server.server_port}/IQRA-FAHM/'
        self.p = browser.new_page()
        self.addCleanup(self.p.close)
        self.p.set_default_timeout(7000)
        self.p.on('dialog', lambda d: d.accept())

    def start(self, script=''):
        self.p.add_init_script(script)
        self.p.goto(self.url)
        self.p.click('summary')

    def backup(self):
        with self.p.expect_download() as download:
            self.p.click('#save')
        return json.loads(download.value.path().read_text())['done']

    def restore(self, raw, expected):
        self.p.evaluate("document.querySelector('#result').textContent = ''")
        self.p.set_input_files('input', dict(name='copy.json', mimeType='application/json', buffer=raw))
        self.p.locator('#result').filter(has_text=expected).wait_for()

    def test_corrupt_storage(self):
        self.start("localStorage.setItem('iqf.progress','{')")
        self.p.locator('#options button').nth(1).click()
        self.restore(b'{', 'не выполнен')
        self.assertEqual(self.backup(), ['ba'])
        self.assertEqual(self.p.evaluate("localStorage['iqf.progress']"), '{')
        self.restore(b'{"version":1,"done":["book"]}', 'восстановлен')
        self.assertEqual(self.backup(), ['book'])

    def test_denied_then_import(self):
        self.start("window.realStorage=localStorage; Object.defineProperty(window,'localStorage',{configurable:true,get(){throw Error()}})")
        self.p.locator('#options button').nth(1).click()
        self.assertEqual(self.backup(), ['ba'])
        self.p.evaluate("Object.defineProperty(window,'localStorage',{value:window.realStorage})")
        self.restore(b'{"version":1,"done":["book"]}', 'восстановлен')
        self.assertEqual(self.backup(), ['book'])

    def test_access_recovery(self):
        self.start("window.realStorage=localStorage; localStorage.setItem('iqf.progress', JSON.stringify({version:1,done:['book']})); Object.defineProperty(window,'localStorage',{configurable:true,get(){throw Error()}})")
        self.p.locator("#options button").nth(1).click()
        self.p.evaluate("Object.defineProperty(window,'localStorage',{value:window.realStorage})")
        self.p.click("#next")
        self.p.locator("#options button").last.click()
        self.assertCountEqual(self.p.evaluate("JSON.parse(localStorage['iqf.progress']).done"), ["book","ba","ta"])

    def test_write_recovery(self):
        self.start("window.write=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error()}")
        self.p.locator('#options button').nth(1).click()
        self.restore(b'{"version":1,"done":[]}', 'не выполнен')
        self.assertEqual(self.backup(), ['ba'])
        self.p.evaluate("() => {Storage.prototype.setItem=window.write}")
        self.p.click('#next')
        self.p.locator('#options button').last.click()
        self.assertEqual(self.p.evaluate("JSON.parse(localStorage['iqf.progress']).done"), ['ba','ta'])
        self.assertEqual(self.p.inner_text('#warning'), '')

    def test_deleted_asset(self):
        self.start()
        self.p.get_by_text('Доступно без интернета').wait_for()
        self.assertTrue(self.p.evaluate("async()=> (await caches.open((await caches.keys())[0])).delete('./content/demo.js')"))
        self.p.evaluate("window.dispatchEvent(new Event('focus'))")
        self.p.locator('#offline').filter(has_text='недоступен').wait_for()
        self.p.reload()
        self.p.locator('#offline').filter(has_text='недоступен').wait_for()

    def test_incomplete_install(self):
        (self.root / 'assets/512.png').unlink()
        self.start()
        self.p.locator('#offline').filter(has_text='недоступен').wait_for()
        self.assertFalse(self.p.evaluate("async()=> !!await caches.match('./index.html')"))

    def test_failed_registration(self):
        (self.root / 'sw.js').unlink()
        self.start()
        self.p.locator('#offline').filter(has_text='недоступен').wait_for()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        unittest.main(verbosity=2)
