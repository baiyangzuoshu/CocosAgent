import { Local, Sprite } from './scene.js';
import { rasterize, Label } from './ui.js';
import { Collider } from './collision.js';
import { Texture } from './assets.js';
export { saveCreator } from './scene-data.js';

export function restoreCreator(engine, saved, options = {}) {
  if (saved?.format !== 'ecs-creator-1') throw new Error('Unknown scene snapshot format');
  return importCreator(engine, saved.records, { path: saved.path, instanceId: saved.instanceId, ...options });
}

const rgb = color => color ? (color.r << 16) | (color.g << 8) | color.b : 0xffffff;
const controlTypes = new Map([['cc.Button', 'button'], ['cc.Toggle', 'toggle'], ['cc.ScrollView', 'scroll'],
  ['cc.Slider', 'slider'], ['cc.ProgressBar', 'progress'], ['cc.EditBox', 'edit'], ['cc.Layout', 'layout']]);

// Read uncompiled 2.4 scene/prefab records. No cc globals, script evaluation,
// library/ build outputs or editor-managed UUID modifications are needed.
export function spriteFrames(entries, { legacy = false } = {}) {
  const frames = new Map();
  for (const { meta, url } of entries) {
    for (const frame of Object.values(meta.subMetas ?? {})) {
      if (frame.importer !== 'sprite-frame') continue;
      const w = meta.width, h = meta.height;
      if (!w || !h || (legacy && frame.rotated)) throw new Error('Unsupported frame ' + frame.uuid);
      const x = frame.trimX ?? 0, y = frame.trimY ?? 0;
      const tw = frame.rotated ? frame.height : frame.width, th = frame.rotated ? frame.width : frame.height;
      frames.set(frame.uuid, {
        url, legacy, borders: !!(frame.borderTop || frame.borderBottom || frame.borderLeft || frame.borderRight),
        uv: { u0: x / w, v0: y / h, u1: (x + tw) / w, v1: (y + th) / h },
        geometry: { frameWidth: frame.width, frameHeight: frame.height, rotated: Number(!!frame.rotated),
          rawWidth: frame.rawWidth ?? frame.width, rawHeight: frame.rawHeight ?? frame.height,
          offsetX: frame.offsetX ?? 0, offsetY: frame.offsetY ?? 0, top: frame.borderTop ?? 0,
          bottom: frame.borderBottom ?? 0, left: frame.borderLeft ?? 0, right: frame.borderRight ?? 0 }
      });
    }
  }
  return frames;
}


function issue(path, index, field, message, cause) {
  return Object.assign(new Error(path + '[' + index + '].' + field + ': ' + message, { cause }),
    { path, index, field });
}

export function planCreator(records, path) {
  const asset = records?.[0];
  const entry = asset?.__type__ === 'cc.SceneAsset' ? asset.scene :
    asset?.__type__ === 'cc.Prefab' ? asset.data : null;
  if (!Array.isArray(records) || !entry) throw issue(path, 0, '__type__', 'Expected cc.SceneAsset or cc.Prefab');
  const rows = [], seen = new Set(), stack = [[entry.__id__, null, 'root']];
  while (stack.length) {
    const [id, parentId, field] = stack.pop(), data = records[id];
    if (!Number.isSafeInteger(id) || seen.has(id) || !['cc.Scene', 'cc.Node'].includes(data?.__type__)) {
      throw issue(path, parentId ?? 0, field, 'Invalid or cyclic node reference ' + id);
    }
    if (data._parent && data._parent.__id__ !== parentId) {
      throw issue(path, id, '_parent', 'Inconsistent parent reference');
    }
    seen.add(id);
    for (const key of ['_components', '_children']) {
      if (data[key] != null && !Array.isArray(data[key])) throw issue(path, id, key, 'Expected array');
    }
    const components = [];
    for (const [k, ref] of (data._components ?? []).entries()) {
      const index = ref?.__id__, c = records[index];
      if (!Number.isSafeInteger(index) || !c?.__type__ || seen.has(index) ||
          ['cc.Scene', 'cc.Node', 'cc.SceneAsset', 'cc.Prefab'].includes(c.__type__)) {
        throw issue(path, id, '_components[' + k + ']', 'Invalid component on ' + id);
      }
      if (c.node && c.node.__id__ !== id) throw issue(path, index, 'node', 'Invalid component on ' + id);
      seen.add(index);
      components.push(index);
    }
    rows.push({ id, parentId, data, components });
    for (let i = (data._children?.length ?? 0) - 1; i >= 0; --i) {
      stack.push([data._children[i]?.__id__, id, '_children[' + i + ']']);
    }
  }
  return rows;
}

function applyNode(node, data) {
  const t = data._trs?.array ?? [], size = data._contentSize, anchor = data._anchorPoint;
  const angle = data._eulerAngles?.z ?? Math.atan2(t[5] ?? 0, t[6] ?? 1) * 360 / Math.PI;
  node.set(Local, { x: t[0] ?? 0, y: t[1] ?? 0, angle, sx: t[7] ?? 1, sy: t[8] ?? 1,
    skewX: data._skewX ?? 0, skewY: data._skewY ?? 0 });
  node.setZ(data._zIndex ?? 0).setOpacity(data._opacity ?? 255).setActive(data._active !== false);
  node.setGroup(data.groupIndex ?? data._groupIndex ?? 0);
  if (size) node.setSize(size.width, size.height);
  if (anchor) node.setAnchor(anchor.x, anchor.y);
  if (data.__type__ === 'cc.Scene') node.setAnchor(0, 0).widget({ flags: 45, mode: 1 });
}

function applyComponent(engine, node, data, c, { frames, renderLabel, texture, warn, legacyColliders }) {
  switch (c.__type__) {
    case 'cc.Canvas': {
      const res = c._designResolution;
      if (res) engine.resize(res.width, res.height);
      break;
    }
    case 'cc.Camera': {
      const r = c._rect ?? { x: 0, y: 0, width: 1, height: 1 };
      if (c._targetTexture || c._ortho === false) { warn('unsupported camera'); break; }
      node.camera({ zoom: c._zoomRatio ?? 1, depth: c._depth ?? 0, mask: c._cullingMask ?? 0xffffffff,
        clear: (c._clearFlags ?? 1) & 1, background: rgb(c._backgroundColor),
        x: r.x, y: r.y, width: r.width, height: r.height });
      break;
    }
    case 'cc.Widget': {
      if (c._target) { warn('custom widget target'); break; }
      const fields = ['Top', 'VerticalCenter', 'Bottom', 'Left', 'HorizontalCenter', 'Right'];
      const relative = fields.reduce((bits, key, i) => c['_isAbs' + key] === false ? bits | (1 << i) : bits, 0);
      node.widget({ flags: c._alignFlags ?? 0, relative, mode: c.alignMode ?? 1,
        left: c._left ?? 0, right: c._right ?? 0, top: c._top ?? 0, bottom: c._bottom ?? 0,
        center: c._horizontalCenter ?? 0, mid: c._verticalCenter ?? 0 });
      break;
    }
    case 'cc.RigidBody': {
      node.body({ type: ['static', 'kinematic', 'dynamic', 'kinematic'][c._type ?? 2] ?? 'dynamic',
        gravityScale: c._gravityScale ?? 1, vx: c._linearVelocity?.x ?? 0, vy: c._linearVelocity?.y ?? 0,
        angularVelocity: c._angularVelocity ?? 0 });
      break;
    }
    case 'cc.PhysicsBoxCollider':
    case 'cc.PhysicsCircleCollider':
    case 'cc.CircleCollider':
    case 'cc.BoxCollider': {
      if (node.read(Collider) && legacyColliders) { warn('multiple colliders on one node'); break; }
      node.addCollider({ shape: c.__type__.endsWith('CircleCollider') ? 'circle' : 'box',
        sensor: Number(!c.__type__.startsWith('cc.Physics') || !!c._sensor), group: data.groupIndex ?? data._groupIndex ?? 0,
        offsetX: c._offset?.x ?? 0, offsetY: c._offset?.y ?? 0, tag: c.tag ?? 0,
        radius: c._radius ?? 50, width: c._size?.width ?? 100, height: c._size?.height ?? 100 });
      break;
    }
    case 'cc.Sprite': {
      const uuid = c._spriteFrame?.__uuid__, source = frames.get(uuid);
      if (!source) { warn('unresolved SpriteFrame ' + uuid); break; }
      const mode = ['simple', 'sliced', 'tiled', 'filled'][c._type ?? 0];
      if (!mode || (source.legacy && ((c._type && (c._type !== 1 || source.borders)) || c._isTrimmedMode === false))) {
        warn('unsupported sprite mode'); break;
      }
      node.sprite(texture(source.url), { ...source.uv, ...source.geometry, color: rgb(data._color),
        mode: source.legacy ? 'simple' : mode, trimmed: Number(c._isTrimmedMode !== false),
        fillType: c._fillType ?? 0, fillStart: c._fillStart ?? 0, fillRange: c._fillRange ?? 1,
        centerX: c._fillCenter?.x ?? 0.5, centerY: c._fillCenter?.y ?? 0.5 });
      break;
    }
    case 'cc.Mask': {
      if (c._type || c._inverted) { warn('unsupported mask'); break; }
      node.mask();
      break;
    }
    case 'cc.Label': {
      if (!renderLabel) { warn('cc.Label requires a rasterizer'); break; }
      engine.scripts.label(node).autoSize = c._N$overflow === 0;
      const multiline = c._N$overflow && c._enableWrapText;
      node.label(c._N$string ?? c._string ?? '', { size: c._fontSize ?? 20, wrap: Number(!!multiline),
        lineHeight: multiline ? c._lineHeight ?? 0 : 0,
        align: ['left', 'center', 'right'][c._N$horizontalAlign] ?? 'center',
        font: c._N$fontFamily || 'sans-serif', raster: renderLabel, color: rgb(data._color) });
      break;
    }
    default: warn('skipped ' + c.__type__);
  }
}

function resolveProperty(value, type, objects, assets, fail) {
  if (value == null) return null;
  if (Array.isArray(value)) {
    if (type && !Array.isArray(type)) fail('Unexpected array');
    return value.map(item => resolveProperty(item, type?.[0], objects, assets, fail));
  }
  if (Array.isArray(type)) fail('Expected array');
  let result = value;
  if (typeof value === 'object') {
    if (Object.hasOwn(value, '__id__')) {
      if (!objects.has(value.__id__)) fail('Unresolved __id__ ' + value.__id__);
      result = objects.get(value.__id__);
    } else if (Object.hasOwn(value, '__uuid__')) {
      if (!assets.has(value.__uuid__)) fail('Unresolved UUID ' + value.__uuid__);
      result = assets.get(value.__uuid__);
    } else {
      result = Object.fromEntries(Object.entries(value).map(([key, v]) =>
        [key, resolveProperty(v, null, objects, assets, fail)]));
    }
  }
  if (type && !(result instanceof type) &&
      !([String, Number, Boolean].includes(type) && typeof result === type.name.toLowerCase())) {
    fail('Expected ' + (type.id ?? type.name) + ' reference');
  }
  return result;
}

export function importCreator(engine, records, { frames = new Map(), assets = new Map(), parent = null,
  path = '<asset>', instanceId, activate = true, legacyColliders = false,
  renderLabel = typeof document === 'undefined' ? null : rasterize } = {}) {
  const rows = planCreator(records, path);
  const { scripts, world, lifecycle, textures } = engine;
  if (instanceId === undefined) {
    do { instanceId = scripts.nextInstance(); }
    while (world.resolve(instanceId + '/' + (rows[0].data._id || '#' + rows[0].id)));
  }
  if (typeof instanceId !== 'string' || !instanceId.trim()) throw issue(path, 0, 'instanceId', 'Expected instance ID');
  const nodes = new Map(), components = new Map(), objects = new Map(), instances = new Map();
  const warnings = [], diagnostics = [], created = new Set();
  const controls = new Map();
  const resources = new Map([...frames, ...assets]);
  const { width, height, arrival } = engine;
  let index = 0, field = '__type__', activated = false;
  const fail = message => { throw issue(path, index, field, message); };
  function texture(url) {
    const previous = textures.find(url), id = engine.texture(url);
    if (!previous) created.add(id);
    return id;
  }
  function start() {
    if (activated) return;
    activated = true;
    lifecycle.batch(() => {
      for (const [i, instance] of instances) {
        index = i;
        field = '__type__';
        scripts.attach(instance);
      }
    });
  }
  try {
    // Pass 1 reserves every identity, including forward script references.
    for (const row of rows) {
      index = row.id;
      field = '_id';
      const owner = row.parentId === null ? parent : nodes.get(row.parentId);
      const key = instanceId + '/' + (row.data._id || '#' + row.id);
      const node = engine.node(row.data._name || 'Scene', owner, key);
      nodes.set(index, node);
      objects.set(index, node);
      for (index of row.components) {
        field = '__type__';
        const c = records[index], Type = scripts.type(c.__type__);
        let value;
        if (Type) {
          value = scripts.allocate(node, Type, c._enabled !== false);
          instances.set(index, value);
        } else if (c.__type__ === 'cc.Label') value = scripts.label(node);
        else value = Object.freeze({ node, type: c.__type__ });
        objects.set(index, value);
        components.set(index, value);
      }
    }
    // Pass 2 initializes native data before any script may observe it.
    for (const row of rows) {
      const { data, id } = row, node = nodes.get(id);
      index = id;
      field = '_trs';
      applyNode(node, data);
      for (index of row.components) {
        const c = records[index];
        if (instances.has(index) || c._enabled === false) continue;
        if (controlTypes.has(c.__type__)) { controls.set(index, c); continue; }
        if (!c.__type__.startsWith('cc.')) {
          // Missing modules still report dangling references without guessing
          // an object's type or replacing it with another component.
          for (const [key, value] of Object.entries(c)) {
            field = key;
            if (value && Object.hasOwn(value, '__id__') && !objects.has(value.__id__)) {
              fail('Unresolved __id__ ' + value.__id__);
            }
          }
        }
        field = c.__type__ === 'cc.Sprite' ? '_spriteFrame' : '__type__';
        const warn = detail => {
          warnings.push((data._name || id) + ' · ' + detail);
          diagnostics.push({ path, index, field, message: detail });
        };
        applyComponent(engine, node, data, c, { frames, renderLabel, texture, warn, legacyColliders });
      }
    }
    for (const [i, c] of controls) {
      index = i;
      field = '__type__';
      const node = components.get(i).node;
      const enabled = Number(c._interactable !== false && c.interactable !== false);
      if (c.__type__ === 'cc.Layout') {
        node.layout({ direction: ['column', 'row', 'column', 'grid'][c._layoutType] ?? 'column',
          gap: c._spacingY || c._spacingX || 0, padding: c._paddingTop || 0, columns: c._constraintNum || 1 });
      } else if (c.__type__ === 'cc.ScrollView') {
        field = '_content';
        const content = nodes.get((c._content ?? c.content)?.__id__);
        if (!content) fail('Unresolved scroll content');
        node.control('scroll', { enabled, content: content.id });
      } else {
        node.control(controlTypes.get(c.__type__), { enabled, value: c._progress ?? c.progress ?? 0,
          checked: Number(!!(c._isChecked ?? c.isChecked)), text: c._string ?? '', maxLength: c._maxLength ?? 256 });
      }
    }
    for (const [i, instance] of instances) {
      index = i;
      for (const [key, spec] of instance.constructor.properties) {
        if (!Object.hasOwn(records[i], key)) continue;
        field = key;
        const value = resolveProperty(records[i][key], spec.type, objects, resources, fail);
        if (value instanceof scripts.cc.Label && !value.node.read(Label)) fail('Referenced Label unavailable');
        instance[key] = value;
      }
    }
    if (activate) start();
    return { root: nodes.get(rows[0].id), nodes, components, instances, warnings, diagnostics,
      path, instanceId, records, resources, activate: start, discard };
  } catch (error) {
    discard();
    if (error.path === path) throw error;
    throw issue(path, index, error.field ?? field, error.message, error);
  }

  function discard() {
    // Never flush unrelated deferred work or release assets owned by another instance.
    for (const node of [...nodes.values()].reverse()) {
      if (!node.alive) continue;
      lifecycle.destroy(node.id, true);
      scripts.forget(node.id);
      engine.input.forget(node.id);
      engine.text.forget(node.id);
      engine.audio.forget(node.id);
      engine.physics.forget(node.id);
      if (node.read(Sprite)) node.removeSprite();
      world.destroy(node.id);
    }
    for (const id of created) if (!world.get(id, Texture)?.refs) textures.drop(id);
    if (engine.width !== width || engine.height !== height) engine.resize(width, height);
    engine.arrival = arrival;
  }
}
