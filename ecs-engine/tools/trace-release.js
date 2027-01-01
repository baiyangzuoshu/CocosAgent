import assert from 'node:assert/strict';
import { copyFile, cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { home } from './scan-project.js';
import { buildWeb } from './build-web.js';
import { serveDirectory } from './static.js';
import { releaseBrowser } from './release-browser.js';
import { checkReport } from './check-report.js';

const scratch = join(home, '.m8');
const { dir, revision, report, manifest, files } = await buildWeb();
// The empty path is index.html, requested via the site's directory URL.
const expectedPaths = new Set(['', ...[...files.keys()].map(name => revision + '/' + name)]);
const clean = await mkdtemp(join(scratch, 'clean-'));
const site = join(clean, 'games', 'sample');
await mkdir(site, { recursive: true });
await copyFile(join(dir, 'index.html'), join(site, 'index.html'));
await cp(join(dir, revision), join(site, revision), { recursive: true });
const server = await serveDirectory(clean);
const origin = 'http://127.0.0.1:' + server.address().port;
const base = '/games/sample/';
const url = origin + base + '?report';
const gallery = manifest.assets.find(entry => entry.uuid === manifest.scenes[1]).url;
const result = { os: process.platform, arch: process.arch, node: process.version, revision,
  backend: 'WebGL 1 / SwiftShader', physicalDevice: false };
let browser;

async function run(name, options) {
  const background = await browser.context.newPage();
  const page = await browser.context.newPage();
  const cdp = await browser.context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { ...options.viewport,
    deviceScaleFactor: options.deviceScaleFactor ?? 1, mobile: !!options.isMobile });
  if (options.hasTouch) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const errors = [], requests = new Set(), history = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  page.on('requestfailed', request => errors.push('Failed ' + request.url()));
  page.on('request', request => {
    const address = new URL(request.url());
    if (address.protocol === 'data:') return;
    if (address.origin !== origin || !address.pathname.startsWith(base)) errors.push('External path ' + address);
    else requests.add(address.pathname.slice(base.length));
  });
  page.setDefaultTimeout(60000);
  const state = () => page.evaluate(() => window.ecsReport());
  const viewport = [options.viewport.width, options.viewport.height, options.deviceScaleFactor ?? 1];
  const ready = async index => {
    await page.waitForFunction(index => {
      const data = window.ecsReport?.();
      return document.readyState === 'complete' && data?.index === index &&
        !data.busy && data.tick >= 3 && data.stats.visible >= 5;
    }, index);
    const sample = await state();
    assert.deepEqual(sample.viewport, viewport);
    assert.equal(sample.error, 0);
    assert.ok(sample.labels.includes(index ? 'Orbit Gallery' : 'Hello, World!'));
    assert.ok(sample.labels.includes(index ? '←   返回首页' : '进入画廊   →'));
    assert.equal(sample.animated.length, 1);
    assert.equal(sample.resources.jobs, 0);
    history.push({ index, drawCalls: sample.stats.drawCalls, ...sample.resources });
    return sample;
  };
  const bounds = () => page.evaluate(() => {
    const { x, y, width, height } = document.querySelector('canvas').getBoundingClientRect();
    return { x, y, width, height };
  });
  const button = async () => {
    const box = await bounds();
    const x = box.x + box.width / 2, y = box.y + box.height * 550 / 640;
    if (options.hasTouch) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await page.mouse.click(x, y);
  };
  const capture = async key => {
    // Use the same CDP session that owns the viewport. Playwright's clip
    // helper can clear device metrics when restoring the default surface.
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png',
      captureBeyondViewport: false, clip: { ...await bounds(), scale: 1 } });
    const png = Buffer.from(data, 'base64');
    await writeFile(join(scratch, name + '-' + key + '.png'), png);
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]),
      viewport, 'Viewport after screenshot');
    // Sample the composited browser image, including WebGL, with CSS scaling applied.
    return page.evaluate(async base64 => {
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + base64)).blob());
      const ctx = new OffscreenCanvas(960, 640).getContext('2d');
      ctx.drawImage(bitmap, 0, 0, 960, 640);
      bitmap.close();
      const rgb = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
      return { sky: rgb(17, 15), button: rgb(360, 550) };
    }, data);
  };

  // Also exercise the public entry with no report UI or engine inspection API.
  // Observe the composited button colors to tell when each scene is on screen.
  const publicEntry = async (home, gallery) => {
    await page.goto(origin + base);
    await page.waitForFunction(() => document.querySelector('#status')?.hidden);
    assert.equal(await page.evaluate(() => !!window.ecsReport || !!document.querySelector('button')), false);
    await page.evaluate(() => {
      window.pointerTypes = [];
      document.querySelector('canvas').addEventListener('pointerdown', e => window.pointerTypes.push(e.pointerType));
    });
    const buttons = [];
    for (const expected of [home, gallery, home]) {
      if (buttons.length) await button();
      const until = performance.now() + 10000;
      let pixels;
      do {
        await page.waitForFunction(() => document.querySelector('#status')?.hidden);
        pixels = await capture('public-' + buttons.length);
        if (pixels.button.every((v, i) => v === expected.button[i])) break;
      } while (performance.now() < until);
      assert.deepEqual(pixels.button, expected.button, 'Public entry scene ' + buttons.length);
      buttons.push(pixels.button);
    }
    const pointers = await page.evaluate(() => window.pointerTypes);
    const type = options.hasTouch ? 'touch' : 'mouse';
    assert.deepEqual(pointers, [type, type]);
    return { pointers, buttons };
  };

  try {
    await page.goto(url, { waitUntil: 'commit' });
    const first = await ready(0);
    assert.equal(first.revision, revision);
    assert.ok(first.firstFrameMs > 0);
    assert.ok(!requests.has(revision + '/' + gallery), 'Second scene was fetched before interaction');
    const a = await capture('home');
    assert.ok(a.button[1] > 210 && a.button[0] < 160 && a.sky[0] < 60, JSON.stringify(a));
    await button();
    const second = await ready(1);
    assert.ok(requests.has(revision + '/' + gallery));
    const b = await capture('gallery');
    assert.ok(b.button[0] > 220 && b.button[2] < 190 && b.sky[0] < 60, JSON.stringify(b));
    await page.waitForFunction(initial => Math.abs(window.ecsReport().animated[0].x - initial) > 2, second.animated[0].x);
    await button();
    const back = await ready(0);
    assert.deepEqual(back.resources, first.resources);
    await page.evaluate(() => {
      window.visibilityLog = [];
      document.addEventListener('visibilitychange', () => {
        const { tick, paused } = window.ecsReport();
        window.visibilityLog.push({ state: document.visibilityState, tick, paused,
          viewport: [innerWidth, innerHeight, devicePixelRatio] });
      });
    });
    await background.bringToFront();
    await page.waitForFunction(() => document.hidden, undefined, { polling: 40 });
    await new Promise(resolve => setTimeout(resolve, 300));
    await cdp.send('Page.bringToFront');
    await page.waitForFunction(tick => window.ecsReport().tick > tick + 2, back.tick);
    assert.deepEqual((await state()).viewport, viewport, 'Viewport after resume');
    const visibility = await page.evaluate(() => window.visibilityLog);
    for (const event of visibility) assert.deepEqual(event.viewport, viewport, 'Viewport on visibilitychange');
    assert.deepEqual(visibility.map(v => [v.state, v.paused]), [['hidden', true], ['visible', false]]);
    assert.equal(visibility[0].tick, visibility[1].tick);
    await page.waitForFunction(() => window.ecsReport().samples >= 60);
    const { samples, cpuP50, cpuP95, intervalP50, intervalP95, dropped, switches, peakJSHeapBytes } = await state();
    assert.equal(switches, 3);
    await page.reload({ waitUntil: 'commit' });
    const reload = await ready(0);
    assert.deepEqual(reload.resources, first.resources);
    assert.equal(reload.switches, 1);
    assert.equal(reload.previous.switches, 3);
    assert.deepEqual(reload.previous.transitions.filter(t => t.event === 'scene').map(t => t.index), [0, 1, 0]);
    const exported = await page.evaluate(() => {
      document.querySelector('button').click();
      return JSON.parse(document.querySelector('textarea').value);
    });
    assert.equal(exported.previous.revision, revision);
    assert.deepEqual(exported.previous.viewport, viewport);
    checkReport(exported, revision);
    await writeFile(join(scratch, name + '-report.json'), JSON.stringify(exported, null, 2) + '\n');
    assert.deepEqual(exported.previous.transitions.filter(t => t.event === 'scene').map(t => t.drawCalls),
      history.slice(0, 3).map(h => h.drawCalls));
    assert.ok(exported.previous.transitions.some(t => t.index === 1 && t.labels.includes('Orbit Gallery')));
    assert.deepEqual(requests, expectedPaths, 'Unexpected or missing files in report mode');
    requests.clear();
    const plain = await publicEntry(a, b);
    assert.deepEqual(requests, expectedPaths, 'Unexpected or missing files in public entry');
    assert.deepEqual(errors, []);
    return { options, firstFrameMs: first.firstFrameMs, samples, cpuP50, cpuP95, intervalP50, intervalP95,
      dropped, peakJSHeapBytes, visibility, history, reloadRetainedReport: true,
      pixels: { home: a, gallery: b }, publicEntry: plain, requestedPaths: requests.size, errors };
  } catch (error) {
    console.error(name, errors, await page.evaluate(() => ({ status: document.body.innerText, state: window.ecsReport?.() })));
    throw error;
  } finally { await page.close(); await background.close(); }
}

try {
  browser = await releaseBrowser();
  result.chromium = browser.version;
  result.desktop = await run('desktop', { viewport: { width: 1100, height: 780 } });
  result.mobileEmulation = await run('touch', { viewport: { width: 390, height: 844 }, isMobile: true,
    hasTouch: true, deviceScaleFactor: 2 });
  for (const [name, data] of Object.entries({ release: result, migration: report })) {
    await writeFile(join(scratch, name + '.json'), JSON.stringify(data, null, 2) + '\n');
  }
  console.log(revision, 'passed desktop and touch emulation in a clean directory', clean);
} finally {
  await browser?.close();
  server.close();
}
