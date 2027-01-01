import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
import { manifest, fingerprint, checkSources, json, project, root, scratch, sha } from './trace-input.js';
import { installProbe } from './trace-probe.js';

const origin = 'http://127.0.0.1';
const mime = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.bin': 'application/octet-stream' };
const shell = '<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style>' +
  '<canvas id="GameCanvas" width="' + manifest.canvas.width + '" height="' + manifest.canvas.height + '"></canvas>' +
  '<div id="splash"><div class="progress-bar"><span></span></div></div>';

export async function reference(files) {
  const info = await json(join(scratch, 'reference.json')).catch(() => {
    throw new Error('Run node tools/build-reference.js with Creator 2.4.15 first.');
  });
  if (!/^creator-[\w-]+$/.test(info.project) || info.version !== manifest.reference ||
      Object.entries(files).some(([name, hash]) => info.files[name] !== hash)) {
    throw new Error('Wrong or stale reference build. Rebuild the reference.');
  }
  return join(scratch, info.project, 'build', 'web-mobile');
}

// Intercept locally instead of exposing Creator's build directory or the repository over HTTP.
export async function runCase(browser, build, fixture, measure) {
  const { width, height, deviceScaleFactor } = manifest.canvas;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300));
    if (process.env.M0_DEBUG) console.log(fixture.id, msg.text().slice(0, 260));
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice(1);
    if (url.origin !== origin || path.includes('..')) return route.abort();
    if (!path) return route.fulfill({ contentType: 'text/html', body: shell });
    let file;
    if (build && /^(assets\/[\w./-]+|src\/settings\.js|main\.js|cocos2d-js\.js|physics\.js)$/.test(path)) {
      file = join(build, path);
    } else if (!build && /^src\/[\w-]+\.js$/.test(path)) {
      file = join(root, path);
    } else if (!build && path.endsWith('.png') && Object.hasOwn(manifest.sourceSHA256, path)) {
      file = join(project, path);
    }
    if (!file) return route.fulfill({ status: 404, body: 'Unknown asset' });
    return route.fulfill({ path: file, contentType: mime[extname(path)] || 'application/octet-stream' });
  });

  try {
    await page.goto(origin);
    const sources = {};
    if (!build && fixture.scene) {
      for (const path of [fixture.scene, fixture.prefab, ...fixture.textures.map(p => p + '.meta')]) {
        if (!Object.hasOwn(manifest.sourceSHA256, path)) throw new Error('Unknown asset ' + path);
        sources[path] = await json(join(project, path));
      }
    }
    await page.evaluate(installProbe, { manifest, fixture, sources });
    if (build) {
      for (const path of ['src/settings.js', 'main.js', 'cocos2d-js.js', 'physics.js']) {
        await page.addScriptTag({ url: '/' + path });
      }
    }
    const result = await page.evaluate(measure);
    if (errors.length) throw new Error('Browser errors');
    if (result.frames.length !== fixture.frames.length) throw new Error('Incomplete trace');
    console.log(fixture.id, result.frames.map(f => f.batches?.join('+') ?? f.drawCalls).join(' | '));
    return { id: fixture.id, ...result };
  } catch (error) {
    throw new Error([fixture.id, ...errors, error.message].join('\n'));
  } finally {
    await page.close();
  }
}

export async function openBrowser() {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
  return chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking']
  });
}

export async function collect(runtime, measure) {
  const files = await checkSources();
  const build = runtime === 'creator' ? await reference(files) : null;
  const browser = await openBrowser();
  try {
    const trace = {
      schema: manifest.schema, runtime, manifest: fingerprint,
      version: build ? manifest.reference : (await json(join(root, 'package.json'))).version,
      environment: { node: process.version, os: process.platform, arch: process.arch,
        chromium: browser.version(), backend: 'WebGL 1 / SwiftShader' },
      cases: []
    };
    if (build) {
      trace.engineSHA256 = sha(await readFile(join(build, 'cocos2d-js.js')));
    } else {
      const dir = join(root, 'src');
      const sources = {};
      for (const name of (await readdir(dir)).filter(n => n.endsWith('.js')).sort()) {
        sources[name] = sha((await readFile(join(dir, name), 'utf8')).replaceAll('\r\n', '\n'));
      }
      trace.engineSHA256 = sha(JSON.stringify(sources));
    }
    for (const fixture of manifest.cases) trace.cases.push(await runCase(browser, build, fixture, measure));
    await mkdir(scratch, { recursive: true });
    await writeFile(join(scratch, runtime + '.json'), JSON.stringify(trace, null, 2) + '\n');
    console.log('Captured .m0/' + runtime + '.json');
  } finally {
    await browser.close();
  }
}
