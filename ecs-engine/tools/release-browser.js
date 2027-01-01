import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Playwright normally forces every page to look focused, which suppresses
// real visibility transitions. Use a fresh, private Chromium test profile.
export async function releaseBrowser() {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
  const profile = await mkdtemp(join(tmpdir(), 'ecs-web-'));
  const processHandle = spawn(process.env.RELEASE_CHROMIUM_PATH || chromium.executablePath(), [
    '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio',
    '--user-data-dir=' + profile, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    'about:blank'
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const endpoint = await new Promise((ok, fail) => {
      const timeout = setTimeout(() => fail(new Error('Chromium startup timeout')), 90000);
      let log = '';
      processHandle.stderr.on('data', chunk => {
        log = (log + chunk).slice(-4096);
        const match = log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)/);
        if (match) { clearTimeout(timeout); ok(match[1]); }
      });
      processHandle.once('error', error => { clearTimeout(timeout); fail(error); });
      processHandle.once('exit', code => { clearTimeout(timeout); fail(new Error('Chromium exited ' + code)); });
    });
    const browser = await chromium.connectOverCDP(endpoint, { noDefaults: true });
    const control = await browser.newBrowserCDPSession();
    return {
      context: browser.contexts()[0], version: browser.version(),
      async close() {
        try { await control.send('Browser.close'); }
        finally { await browser.close(); }
      }
    };
  } catch (error) {
    processHandle.kill();
    throw error;
  }
}
