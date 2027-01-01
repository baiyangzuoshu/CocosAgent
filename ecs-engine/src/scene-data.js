import { Local, Rect, Style, Hierarchy } from './scene.js';
import { Label } from './ui.js';
import { Component } from './scripts.js';

// Keep the original object table and untouched Creator metadata. Runtime
// handles, generated textures and cache revisions must not reach the file.
export function saveCreator(asset) {
  const { nodes, root, components, resources, path, instanceId } = asset;
  const records = structuredClone(asset.records);
  const byId = new Map([...nodes].map(([i, n]) => [n.id, i]));
  const byComponent = new Map([...components].map(([i, value]) => [value, i]));
  const byResource = new Map([...resources].map(([uuid, value]) => [value, uuid]));
  const links = new Map(), scripts = new Map(), removed = new Set();
  const ref = index => ({ __id__: index });
  const indexOf = id => {
    if (!byId.has(id)) throw new Error('External node reference ' + id);
    return byId.get(id);
  };
  for (const [index, node] of nodes) {
    if (!node.alive) throw new Error('Cannot save destroyed node ' + index);
    const link = node.read(Hierarchy), data = records[index];
    links.set(index, link);
    data._children = [];
    data._parent = node === root ? null : ref(indexOf(link.parent));
    data._name = link.name;
    data._zIndex = link.z;
    const local = node.read(Local), box = node.read(Rect), style = node.read(Style);
    const trs = data._trs ??= { __type__: 'TypedArray', ctor: 'Float64Array', array: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1] };
    const half = local.angle * Math.PI / 360;
    Object.assign(trs.array, { 0: local.x, 1: local.y, 5: Math.sin(half), 6: Math.cos(half), 7: local.sx, 8: local.sy });
    data._eulerAngles = { ...data._eulerAngles, z: local.angle };
    data._skewX = local.skewX;
    data._skewY = local.skewY;
    data._contentSize = { ...data._contentSize, width: box.width, height: box.height };
    data._anchorPoint = { ...data._anchorPoint, x: box.ax, y: box.ay };
    data._active = !!style.active;
    data._opacity = style.opacity;
    data._groupIndex = data.groupIndex = style.group;
    for (const item of root.engine.scripts.all(node)) {
      let i = byComponent.get(item);
      if (i === undefined) {
        i = records.push({ __type__: item.constructor.id, node: ref(index) }) - 1;
        (data._components ??= []).push(ref(i));
        byComponent.set(item, i);
      }
      scripts.set(i, item);
    }
  }
  for (const [i, link] of links) {
    if (nodes.get(i) !== root) records[indexOf(link.parent)]._children.push(ref(i));
  }
  for (const index of nodes.keys()) {
    records[index]._children.sort((a, b) => {
      const x = links.get(a.__id__), y = links.get(b.__id__);
      return x.z - y.z || x.arrival - y.arrival;
    });
  }
  for (const [index, item] of components) {
    const row = records[index];
    if (asset.instances.has(index) && !scripts.has(index)) {
      const owner = records[indexOf(item.node.id)];
      owner._components = owner._components.filter(r => r.__id__ !== index);
      removed.add(index);
      records[index] = null;
    } else if (row.__type__ === 'cc.Label') {
      const label = item.node.read(Label);
      if (label) {
        row._string = row._N$string = label.text;
        row._fontSize = label.size;
        row._N$fontFamily = label.font;
      }
    }
  }
  function encode(value) {
    if (value == null || typeof value !== 'object') return value;
    if (byResource.has(value)) return { __uuid__: byResource.get(value) };
    if (byComponent.has(value)) {
      const index = byComponent.get(value);
      if (removed.has(index)) throw new Error('Deleted component reference ' + index);
      return ref(index);
    }
    if (value instanceof Component) throw new Error('External component reference');
    if (value instanceof root.engine.scripts.cc.Node) return ref(indexOf(value.id));
    if (Array.isArray(value)) return value.map(encode);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)]));
  }
  for (const [index, instance] of scripts) {
    const row = records[index];
    row._enabled = instance.enabled;
    for (const [field, spec] of instance.constructor.properties) {
      if (spec.serializable !== false) row[field] = encode(instance[field]);
    }
  }
  return { format: 'ecs-creator-1', instanceId, path, records };
}
