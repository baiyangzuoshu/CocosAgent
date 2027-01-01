import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Engine } from '../src/index.js';
import { importCreator, spriteFrames } from '../src/creator.js';
import { home, defaultConfig, scanProject } from '../tools/scan-project.js';
import { buildWeb, compileWeb } from '../tools/build-web.js';
import { checkReport } from '../tools/check-report.js';

const scratch = join(home, '.m8');
const temp = async () => {
  await mkdir(scratch, { recursive: true });
  return mkdtemp(join(scratch, 'unit-'));
};
const json = async file => JSON.parse(await readFile(file, 'utf8'));

async function variant(change) {
  const dir = await temp(), source = dirname(defaultConfig);
  const config = await json(defaultConfig);
  config.project = resolve(source, config.project);
  const extra = await json(join(source, 'gallery.scene.json'));
  delete config.adapter;
  change(config, extra);
  await writeFile(join(dir, 'gallery.scene.json'), JSON.stringify(extra));
  const path = join(dir, 'config.json');
  await writeFile(path, JSON.stringify(config));
  return path;
}

test('project scan resolves selected scripts, nested prefab, subframes and textures, excluding unused resources', async () => {
  const { report } = await scanProject();
  const pick = kind => report.selected.filter(x => x.kind === kind);
  assert.equal(pick('scene').length, 2);
  assert.equal(pick('script').length, 1);
  assert.deepEqual(pick('script')[0].apis, ['cc.Class', 'cc.Component', 'cc.Label']);
  for (const scene of pick('scene')) assert.ok(scene.depends.includes(pick('prefab')[0].uuid));
  for (const frame of pick('frame')) assert.ok(pick('texture').some(t => t.uuid === frame.depends[0]));
  assert.equal(pick('frame').length, 2);
  assert.deepEqual(report.issues, []);
  assert.ok(report.excluded.includes('BundleMain/UILive.prefab'));
  assert.ok(report.unsupported.includes('Live/AutoAtlas.pac'));
});

test('Web release covers the public entry and the report page with mouse and emulated touch', async () => {
  const release = await json(join(home, 'docs/benchmarks/m8-release.json'));
  const migration = await json(join(home, 'docs/benchmarks/m8-migration.json'));
  assert.equal(release.physicalDevice, false);
  assert.equal(release.revision, migration.revision);
  for (const [name, run, type, viewport] of [
    ['desktop', release.desktop, 'mouse', [1100, 780, 1]],
    ['touch', release.mobileEmulation, 'touch', [390, 844, 2]]
  ]) {
    const saved = await json(join(home, 'docs/benchmarks/m8-' + name + '-report.json'));
    const checked = checkReport(saved, release.revision);
    assert.deepEqual(saved.previous.viewport, viewport);
    assert.deepEqual(saved.viewport, viewport);
    assert.deepEqual(run.visibility.map(v => [v.state, v.paused, v.tick, v.viewport]),
      [['hidden', true, checked.pausedAt, viewport], ['visible', false, checked.pausedAt, viewport]]);
    assert.deepEqual(run.history.map(scene => scene.index), [0, 1, 0, 0]);
    assert.deepEqual(run.publicEntry.pointers, [type, type]);
    const { home: start, gallery } = run.pixels;
    assert.notDeepEqual(start.button, gallery.button);
    assert.deepEqual(run.publicEntry.buttons, [start.button, gallery.button, start.button]);
    assert.equal(run.requestedPaths, migration.files);
    assert.deepEqual(run.errors, []);
  }
});

test('release report validation catches incomplete or inconsistent mobile-view runs', async () => {
  const saved = await json(join(home, 'docs/benchmarks/m8-touch-report.json'));
  const release = await json(join(home, 'docs/benchmarks/m8-release.json'));
  // A phone can rotate and may not expose performance.memory.
  const rotated = structuredClone(saved);
  rotated.viewport = [844, 390, 2];
  rotated.previous.peakJSHeapBytes = rotated.peakJSHeapBytes = null;
  assert.equal(checkReport(rotated, release.revision).peakJSHeapBytes, null);
  for (const mutate of [
    report => { report.previous = null; },
    report => report.previous.transitions.splice(1, 1),
    report => ++report.previous.transitions.find(t => t.event === 'visible').tick,
    report => ++report.previous.resources.nodes,
    report => { report.revision = 'other'; },
    report => { report.previous.transitions[0].labels[0] = 'Label'; },
    report => { report.transitions = []; },
    report => { report.previous.cpuP50 = null; },
    report => { report.previous.peakJSHeapBytes = -10; },
    report => { report.previous.viewport = [0, 0, 2]; },
    report => {
      for (const sample of [report, report.previous, ...report.transitions, ...report.previous.transitions]) {
        delete sample.resources.nodes;
      }
    },
    report => {
      const events = report.previous.transitions;
      events.splice(2, 0, ...events.splice(3, 2));
    },
    report => {
      const events = report.previous.transitions;
      const back = events.splice(2, 1)[0];
      back.tick = events.at(-1).tick;
      events.push(back);
    }
  ]) {
    const copy = structuredClone(saved);
    mutate(copy);
    assert.throws(() => checkReport(copy, release.revision));
  }
});

test('the build rejects unregistered scripts, broken UUIDs, unsupported components and invalid parents', async () => {
  const file = await variant((config, extra) => {
    config.scripts = [];
    extra.records[6]._spriteFrame.__uuid__ = 'missing-texture';
    extra.records[8].__type__ = 'cc.WebView';
  });
  const { report } = await scanProject(file);
  assert.ok(report.issues.some(x => x.includes('missing-texture')));
  assert.ok(report.issues.some(x => x.includes('cc.WebView')));
  assert.ok(report.issues.some(x => x.includes('helloworld.fire[14]')));
  await assert.rejects(compileWeb(file), /Project scan failed/);
  const bad = await variant(config => { config.scenes[1].instances[0].parent = 99; });
  await assert.rejects(compileWeb(bad), /Bad prefab parent/);
});

test('identical builds keep the same revision, changed scene data invalidates it and old files remain readable', async () => {
  const target = await temp();
  const file = await variant(() => {});
  const a = await buildWeb(file, target), b = await buildWeb(file, target);
  assert.deepEqual(a.files, b.files);
  assert.equal(a.revision, b.revision);
  const gallery = join(dirname(file), 'gallery.scene.json');
  const extra = await json(gallery);
  extra.records[8]._N$string = 'Updated by test';
  await writeFile(gallery, JSON.stringify(extra));
  const changed = await buildWeb(file, target);
  assert.notEqual(a.revision, changed.revision);
  assert.ok((await readFile(join(target, 'index.html'), 'utf8')).includes(changed.revision));
  assert.deepEqual(await json(join(target, a.revision, 'manifest.json')), a.manifest);
  await writeFile(join(target, 'index.html'), 'user-owned');
  await assert.rejects(buildWeb(file, target), /unrelated/);
  assert.equal(await readFile(join(target, 'index.html'), 'utf8'), 'user-owned');
});

test('published registry executes the original script using only the selected static files', async () => {
  const { dir, revision, manifest, files } = await buildWeb(undefined, await temp());
  const folder = join(dir, revision);
  const e = new Engine();
  const registration = files.get('registry.js').toString();
  // The temporary release has no package.json. Use a data URL on Node 20
  // to ensure its ESM semantics are identical to those of the player.
  const url = bytes => 'data:text/javascript;base64,' + Buffer.from(bytes).toString('base64');
  let module = registration;
  for (const script of manifest.scripts) {
    module = module.replace('./' + script.url, url(await readFile(join(folder, script.url))));
  }
  (await import(url(module))).default(e.scripts);
  for (const [path, bytes] of files) {
    if (!path.endsWith('.js')) continue;
    const code = bytes.toString();
    assert.doesNotMatch(code, /127\.0\.0\.1|2\.4NewProject|\/sample\/|\/library\//);
    for (const [, spec] of code.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)) {
      const dest = new URL(spec, pathToFileURL(join(folder, path)));
      assert.ok(dest.href.startsWith(pathToFileURL(folder + '/').href));
      assert.ok((await readFile(dest)).length);
    }
  }
  const frames = spriteFrames(manifest.assets.filter(r => r.kind === 'texture'));
  const entry = manifest.assets.find(r => r.uuid === manifest.scenes[0]);
  const records = await json(join(folder, entry.url));
  const scene = importCreator(e, records, { frames, renderLabel: () => ({}) });
  assert.deepEqual(scene.warnings, []);
  assert.equal(scene.components.get(11).string, 'Hello, World!');
  e.dispose();
});
