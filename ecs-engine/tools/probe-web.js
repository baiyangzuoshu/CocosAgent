import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser } from './trace-runner.js';
import { json, root } from './trace-input.js';
import { serve } from './serve.js';

// A clean document, only the loopback preview origin and the local engine.
export async function probeWeb(directory, name, run, input, drive) {
  const server = await serve();
  let browser;
  try {
    browser = await openBrowser();
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (process.env.M0_DEBUG) page.on('console', message => console.log(message.text().slice(0, 220)));
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url === origin + '/') return route.fulfill({ contentType: 'text/html',
        body: '<!DOCTYPE html><style>body{margin:0}</style><canvas></canvas>' });
      return url.startsWith(origin + '/') ? route.continue() : route.abort();
    });
    await page.goto(origin);
    const report = await page.evaluate(run, input);
    if (drive) Object.assign(report, await drive(page));
    if (errors.length) throw new Error(errors.join('\n'));
    const result = { version: (await json(join(root, 'package.json'))).version, chromium: browser.version(),
      backend: 'WebGL 1 / SwiftShader', os: process.platform, arch: process.arch, ...report };
    const dir = join(root, directory);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, name + '.json'), JSON.stringify(result, null, 2) + '\n');
    return result;
  } finally {
    await browser?.close();
    server.close();
  }
}
