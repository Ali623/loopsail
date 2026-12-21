"""Optional CI smoke test. Run in the source root with Playwright Chromium installed."""
from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as work:
    app = Path(work) / 'ledger'
    subprocess.run(['node', 'bin/loopsail.mjs', 'create', 'ledger', str(app)], check=True)
    proc = subprocess.Popen(['node', 'start.mjs'], cwd=app)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={'width': 1200, 'height': 850})
            page.goto('http://127.0.0.1:4173/')

            def login(name, button):
                page.fill('[name=name]', name)
                page.fill('[name=password]', 'disposable example only')
                page.click('[value=' + button + ']')
                page.locator('#book').wait_for()

            login('Demo', 'signup')
            for label, amount in [('Ticket', '12'), ('Train', '39.90'), ('Coffee', '6.80')]:
                page.fill('[name=label]', label)
                page.fill('[name=amount]', amount)
                page.click('#entry button')
                page.locator('li', has_text=label).wait_for()
            assert '58.70' in page.inner_text('#total')
            page.set_viewport_size({'width': 375, 'height': 800})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.locator('li button').first.click()
            page.get_by_text('2 purchases', exact=True).wait_for()
            page.click('#exit')
            login('Other', 'signup')
            assert '0 purchases' in page.inner_text('#count')
            page.click('#exit')
            login('Demo', 'login')
            assert '2 purchases' in page.inner_text('#count')
            page.goto((app / '.loopsail-kit/report.html').as_uri())
            assert 'check-failed' in page.inner_text('body')
            browser.close()
    finally:
        proc.terminate()
        proc.wait()
