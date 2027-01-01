import { readFile, readdir, realpath } from 'node:fs/promises';
import { dirname, extname, join, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { planCreator, spriteFrames } from '../src/creator.js';
import { scriptId } from '../src/scripts.js';

export const home = fileURLToPath(new URL('../', import.meta.url));
export const defaultConfig = join(home, 'examples/two-scenes/project.json');
const supported = new Set(['Canvas', 'Camera', 'Widget', 'Sprite', 'Label', 'Mask', 'RigidBody',
  'CircleCollider', 'BoxCollider', 'PhysicsBoxCollider', 'PhysicsCircleCollider', 'Button', 'Toggle',
  'ScrollView', 'Slider', 'ProgressBar', 'EditBox', 'Layout'].map(name => 'cc.' + name));
const knownAPIs = new Set(['cc.Class', 'cc.Component', 'cc.Label', 'cc.Node', 'cc.isValid']);
const extensions = new Map([['.fire', 'scene'], ['.prefab', 'prefab'], ['.js', 'script'],
  ['.png', 'texture'], ['.jpg', 'texture'], ['.jpeg', 'texture'], ['.json', 'data']]);
const read = async path => (await readFile(path, 'utf8')).replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
const json = async path => JSON.parse(await read(path));
const unique = values => [...new Set(values)].sort();

async function local(directory, path) {
  const base = await realpath(directory);
  const file = await realpath(resolve(base, path));
  const name = relative(base, file);
  if (isAbsolute(name) || name === '..' || name.startsWith('..' + sep)) throw new Error('Outside project: ' + path);
  return file;
}

async function* walk(root, prefix = '') {
  for (const item of (await readdir(join(root, prefix), { withFileTypes: true })).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const path = prefix + item.name;
    if (item.isSymbolicLink()) throw new Error('Linked asset: ' + path);
    if (item.name.startsWith('.') || item.name.endsWith('.meta')) continue;
    if (item.isDirectory()) yield* walk(root, path + '/');
    else if (item.isFile()) yield path;
  }
}

function references(value, field, visit) {
  if (!value || typeof value !== 'object') return;
  if (Object.hasOwn(value, '__uuid__')) return visit(value.__uuid__, field);
  for (const [key, child] of Object.entries(value)) references(child, field + '.' + key, visit);
}

// Scanning never executes project code. Only scripts explicitly selected in
// the build config are eligible for the generated registry.
export async function scanProject(file = defaultConfig) {
  const config = await json(file), dir = dirname(resolve(file));
  const project = resolve(dir, config.project), info = await json(join(project, 'project.json'));
  if (info.version !== '2.4.15') throw new Error('Expected Creator 2.4.15, found ' + info.version);
  const base = await local(project, 'assets');
  const assets = new Map(), paths = new Map(), types = new Map(), skipped = [], issues = [], adaptations = [];
  const scripts = new Set(config.scripts ?? []);
  function register(entry) {
    const { uuid, path } = entry;
    if (!uuid || typeof uuid !== 'string' || assets.has(uuid)) throw new Error('Missing or duplicate UUID at ' + path);
    assets.set(uuid, entry);
    if (entry.kind !== 'frame') {
      if (paths.has(path)) throw new Error('Duplicate asset path ' + path);
      paths.set(path, uuid);
    }
  }
  for await (const path of walk(base)) {
    const ext = extname(path).toLowerCase(), kind = extensions.get(ext);
    if (!kind) { skipped.push(path); continue; }
    const disk = join(base, path);
    const meta = await json(await local(base, path + '.meta'));
    const entry = { uuid: meta.uuid, path, kind, disk, meta, depends: [], instances: [] };
    register(entry);
    if (kind === 'texture') {
      for (const frame of Object.values(meta.subMetas ?? {})) {
        if (frame.importer !== 'sprite-frame') continue;
        register({ uuid: frame.uuid, path, kind: 'frame', depends: [meta.uuid] });
      }
    } else if (kind === 'script') {
      if (meta.isPlugin || meta.importer !== 'javascript') { skipped.push(path); continue; }
      const source = await read(disk);
      entry.apis = unique(source.match(/\bcc\.[\w$]+/g) ?? []);
      entry.source = source;
      for (const id of [meta.uuid, scriptId(meta.uuid), scriptId(meta.uuid, 2)]) types.set(id, entry);
    }
  }
  for (const name of scripts) {
    if (!assets.get(paths.get(name))?.source) throw new Error('Unknown or unsupported script ' + name);
  }
  if (!config.scenes?.length) throw new Error('No scenes selected');
  const scenes = [];
  for (const { path, instances = [] } of config.scenes) {
    if (path.endsWith('.scene.json')) {
      const { uuid, records } = await json(await local(dir, path));
      register({ uuid, path, kind: 'scene', records, depends: [] });
      adaptations.push(path + ' · ECS scene');
    }
    const scene = assets.get(paths.get(path));
    if (scene?.kind !== 'scene' || scenes.includes(scene.uuid)) throw new Error('Invalid or duplicate scene ' + path);
    scene.instances = instances.map(spec => {
      const prefab = assets.get(paths.get(spec.prefab));
      if (prefab?.kind !== 'prefab') throw new Error('Unknown prefab ' + spec.prefab);
      return { ...spec, prefab: prefab.uuid };
    });
    scenes.push(scene.uuid);
  }
  const selected = new Set(), visiting = new Set();
  async function visit(uuid) {
    if (visiting.has(uuid)) throw new Error('Asset dependency cycle at ' + uuid);
    if (selected.has(uuid)) return;
    const entry = assets.get(uuid);
    if (!entry) throw new Error('Unknown entry ' + uuid);
    visiting.add(uuid);
    const { path, kind } = entry;
    if (kind === 'scene' || kind === 'prefab') {
      const records = entry.records ??= await json(entry.disk);
      const rows = planCreator(records, path);
      if (records[0].__type__ !== (kind === 'scene' ? 'cc.SceneAsset' : 'cc.Prefab')) {
        throw new Error('Wrong root type in ' + path);
      }
      const deps = new Set();
      for (const spec of entry.instances) {
        if (!rows.some(row => row.id === spec.parent)) throw new Error('Bad prefab parent in ' + path);
        deps.add(spec.prefab);
        references(spec.overrides, 'overrides', id => deps.add(id));
      }
      const components = [];
      for (const row of rows) for (const index of row.components) {
        const item = records[index], type = item.__type__;
        components.push(type);
        const script = types.get(type);
        if (script && scripts.has(script.path)) deps.add(script.uuid);
        else if (!supported.has(type)) issues.push(path + '[' + index + '] · unsupported or unregistered ' + type);
        if (type === 'cc.Sprite' && !item._spriteFrame?.__uuid__) issues.push(path + '[' + index + '] · missing SpriteFrame');
      }
      entry.components = unique(components);
      records.forEach((record, index) => references(record, path + '[' + index + ']', (id, location) => {
        if (location.includes(']._materials.') && id === 'eca5d2f2-8ef6-41c2-bbe6-f9c79d09c432') {
          adaptations.push(path + ' · built-in sprite material → ECS default');
        } else if (!assets.has(id)) issues.push(location + ' · missing UUID ' + id);
        else deps.add(id);
      }));
      entry.depends = [...deps].sort();
    } else if (kind === 'script') {
      if (!scripts.has(path)) issues.push('Unregistered script ' + path);
      for (const api of entry.apis ?? []) if (!knownAPIs.has(api)) issues.push(path + ' · unsupported API ' + api);
      if (/\b(?:require|import)\s*\(|\b(?:import|export)\s+/.test(entry.source)) issues.push(path + ' · module dependency');
    } else if (kind === 'texture') {
      spriteFrames([{ meta: entry.meta, url: path }]);
    }
    for (const id of entry.depends) await visit(id);
    visiting.delete(uuid);
    selected.add(uuid);
  }
  for (const id of scenes) await visit(id);
  const adapter = config.adapter ? await read(await local(dir, config.adapter)) : 'export default function setup() {}\n';
  if (config.adapter) adaptations.push(config.adapter + ' · ECS adapter');
  const entries = [...selected].map(id => assets.get(id));
  const report = {
    project: info.name, creator: info.version, scenes,
    selected: entries.map(({ uuid, path, kind, depends, instances, components, apis }) =>
      ({ uuid, path, kind, depends, instances: instances?.length ? instances : undefined, components, apis })),
    adaptations: unique(adaptations), unsupported: unique(skipped),
    excluded: [...paths].filter(([, id]) => !selected.has(id)).map(([path]) => path),
    issues: unique(issues)
  };
  return { entries, adapter, report };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { report } = await scanProject(process.argv[2]);
  console.log(JSON.stringify(report, null, 2));
  if (report.issues.length) process.exitCode = 1;
}
