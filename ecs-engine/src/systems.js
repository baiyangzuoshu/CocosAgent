import { Schedule } from './schedule.js';
import { indexHierarchy, transform, inherit, geometry, animate } from './scene.js';
import { prepareViews, cull, batch } from './render.js';
import { detectContacts } from './collision.js';
import { advanceClips } from './animation.js';
import { layout, labels } from './ui.js';

const access = (read, write) => ({ read, write });

function commit(e) {
  const previous = e.commands.last;
  const pending = e.scripts.pending();
  try {
    e.world.flush();
    e.scripts.commit(pending);
  }
  finally {
    e.textures.collect();
    e.syncPoints.push({ tick: e.clock.tick, system: 'Commit', commands: e.commands.last === previous ? [] : e.commands.last });
  }
  e.scenes.commit();
}

function upload(e) {
  const deliveries = e.textures.upload(e.stats, !e.idle);
  e.syncPoints.push({ tick: e.clock.tick, system: 'TextureUpload', deliveries });
  for (const delivery of deliveries) e.events.emit('texture', delivery);
}

function collision(e) {
  e.physics.integrate(e);
  detectContacts(e);
  for (const event of e.contacts.events) e.events.emit('contact', event);
}

// Tokens drive the DAG. Access paths are independent read/write declarations.
// "idle" marks the minimum preparation pass needed on a display with no step.
export function systems() {
  return new Schedule()
    .add('Update', {
      writes: ['input'],
      access: access(['resource.clock', 'resource.inputs', 'component.Hierarchy', 'component.Style.active',
        'component.Rect', 'component.Quad', 'component.Transform', 'component.Inherited', 'component.Mask',
        'resource.frame.views', 'resource.tree.draw'],
        ['resource.lifecycle', 'resource.scripts', 'component.ScriptInstances', 'resource.commands',
          'component.Control', 'component.Local', 'component.Label', 'component.Sprite',
          'resource.input', 'external.editor', 'external.callbacks'])
    }, e => { e.input.update(e.inputs); e.lifecycle.update(); })
    .add('Commit', {
      reads: ['input'], writes: ['structure'],
      access: access(['resource.commands', 'component.Hierarchy', 'component.Sprite.texture'],
        ['component', 'resource.tree', 'resource.commands', 'resource.lifecycle', 'resource.scripts', 'resource.textures',
          'resource.input', 'resource.text', 'resource.scenes', 'resource.assets', 'resource.syncPoints', 'resource.stats.reindexed',
          'resource.physics', 'resource.audio', 'external.audio',
          'external.device.textures', 'external.callbacks'])
    }, commit)
    .add('Animation', {
      reads: ['structure'], writes: ['local'],
      access: access(['component.Motion', 'component.Local', 'component.Animation', 'component.Tween',
        'component.Voice', 'component.Style', 'component.Hierarchy', 'resource.lifecycle', 'resource.clock'],
        ['component.Local.x', 'component.Local.y', 'component.Local.sx', 'component.Local.sy', 'component.Local.angle',
          'component.Local.skewX', 'component.Local.skewY', 'component.Style', 'component.Camera', 'component.Sprite', 'component.Rect',
          'component.Animation', 'component.Tween', 'component.Voice', 'resource.events.audio',
          'resource.events.animation', 'resource.audio', 'external.audio'])
    }, e => {
      animate(e);
      advanceClips(e);
      e.audio.update(e.dt);
    })
    .add('Hierarchy', {
      reads: ['structure'], writes: ['indices'], idle: true,
      access: access(['component.Hierarchy', 'resource.tree.version'], ['resource.tree', 'resource.stats.reindexed'])
    }, indexHierarchy)
    .add('Layout', {
      reads: ['local', 'indices'], writes: ['layout'], idle: true,
      access: access(['component.Widget', 'component.Layout', 'component.Style.active', 'component.Hierarchy.parent',
        'resource.tree.children', 'component.Local', 'component.Rect',
        'resource.tree.draw', 'resource.viewport'], ['component.Local.x', 'component.Local.y',
        'component.Rect.width', 'component.Rect.height', 'component.Widget.version',
        'component.Widget.lastWidth', 'component.Widget.lastHeight'])
    }, layout)
    .add('Labels', {
      reads: ['layout'], writes: ['textSprites'], idle: true,
      access: access(['component.Label', 'component.Rect', 'component.Sprite', 'component.Texture'],
        ['component.Label.labelRev', 'component.Label.rectRev', 'component.Sprite', 'component.Quad',
          'component.Texture', 'resource.textures', 'resource.text', 'external.canvas2d'])
    }, labels)
    .add('Load', {
      reads: ['textSprites'], writes: ['requests'],
      access: access(['component.Texture.state', 'component.Texture.source'],
        ['component.Texture.state', 'resource.textures.inflight', 'resource.textures.mail', 'external.decode'])
    }, e => e.textures.start())
    .add('TextureUpload', {
      reads: ['requests'], writes: ['textures'], idle: true,
      access: access(['resource.textures.mail', 'component.Texture'], ['component.Texture', 'resource.textures.mail',
        'resource.stats.textures', 'resource.syncPoints', 'resource.events.texture', 'external.device.textures'])
    }, upload)
    .add('Transform', {
      reads: ['layout'], writes: ['matrix'], idle: true,
      access: access(['component.Hierarchy.parent', 'component.Local', 'component.Transform', 'resource.tree.levels'],
        ['component.Transform', 'resource.tree.pose', 'resource.stats.transforms'])
    }, transform)
    .add('Inheritance', {
      reads: ['indices', 'local'], writes: ['style'], idle: true,
      access: access(['component.Hierarchy.parent', 'component.Style', 'component.Inherited', 'resource.tree.levels'],
        ['component.Inherited', 'resource.tree.style', 'resource.stats.inherited'])
    }, inherit)
    .add('Collision', {
      reads: ['matrix', 'style'], writes: ['contacts'],
      access: access(['component.Collider', 'component.ExtraColliders', 'component.Body', 'component.Hierarchy',
        'component.Transform', 'component.Local', 'component.Inherited.active', 'resource.contacts.pairs', 'resource.clock'],
        ['component.Body', 'component.Local', 'component.Transform', 'resource.tree.pose',
          'resource.stats.transforms', 'resource.physics', 'resource.contacts', 'resource.events.contact'])
    }, collision)
    .add('Geometry', {
      phase: 'render', reads: ['matrix'], writes: ['quads'],
      access: access(['component.Transform', 'component.Rect', 'component.Quad'],
        ['component.Quad', 'resource.tree.geometry', 'resource.stats.quads'])
    }, geometry)
    .add('Views', {
      phase: 'render', reads: ['matrix', 'style', 'quads', 'textures'], writes: ['views'],
      access: access(['component.Transform', 'component.Inherited', 'component.Camera', 'component.Quad',
        'component.Sprite', 'component.Texture', 'component.Mask', 'resource.renderer',
        'resource.viewport', 'resource.tree.version', 'resource.frame.revision'],
        ['resource.frame.views', 'resource.frame.revision', 'resource.frame.dirty',
          'resource.frame.changes', 'resource.frame.ranges', 'resource.renderer.atlasUploadBytes'])
    }, prepareViews)
    .add('Cull', {
      phase: 'render', reads: ['views'], writes: ['visible'],
      access: access(['component.Sprite', 'component.Quad', 'component.Inherited', 'component.Texture.state',
        'resource.frame.views', 'resource.frame.dirty', 'resource.tree.draw'],
        ['resource.frame.views.visible', 'resource.frame.views.reads', 'resource.frame.views.rejected',
          'resource.stats.visible', 'resource.stats.culled'])
    }, cull)
    .add('Batch', {
      phase: 'render', reads: ['visible'], writes: ['batches'],
      access: access(['component.Sprite', 'component.Quad', 'component.Inherited', 'component.Texture', 'component.Camera',
        'component.Rect', 'component.Hierarchy', 'component.Mask', 'resource.renderer',
        'resource.frame.views.visible', 'resource.frame.dirty', 'resource.stats.visible'],
        ['resource.frame', 'resource.renderer', 'external.device.textures'])
    }, batch)
    .add('VertexUpload', {
      phase: 'render', reads: ['batches'], writes: ['buffers'],
      access: access(['resource.frame.vertices', 'resource.frame.ranges', 'resource.frame.count'],
        ['resource.stats.uploadBytes', 'resource.frame.forceUpload', 'external.device.buffers'])
    }, e => {
      if (e.frame.ranges.length) {
        e.device.upload(e.frame);
        e.stats.uploadBytes = e.frame.ranges.reduce((n, r) => n + r.bytes, 0);
        e.frame.forceUpload = false;
      }
    })
    .add('Submit', {
      phase: 'render', reads: ['buffers'], writes: ['presented'],
      access: access(['resource.frame.views', 'external.device.buffers', 'external.device.textures'],
        ['resource.stats.drawCalls', 'resource.clock.submissions', 'external.device.draw', 'external.device.targets'])
    }, e => {
      e.stats.drawCalls = e.device.submit(e.frame);
      ++e.clock.submissions;
    });
}
