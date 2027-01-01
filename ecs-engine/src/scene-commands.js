import { Hierarchy, Local, Style, Transform, Inherited, Rect, Sprite, Quad, indexHierarchy } from './scene.js';
import { Texture } from './assets.js';
import { ScriptInstances } from './scripts.js';
import { Camera, Mask } from './scene.js';

const required = new Set([Hierarchy, Local, Style, Transform, Inherited, Rect]);
const managed = new Set([Hierarchy, Transform, Inherited, Quad, Texture, ScriptInstances]);

// Keep reference counting and the hierarchy invariants in the same code
// paths as the immediate Node API. Generic World commands use no adapter.
export function sceneCommands(engine) {
  const hasNode = id => engine.world.has(id, Hierarchy);
  const ref = id => id ? engine.ref(id) : null;
  return {
    create(name, parent, persistentId) {
      return engine.node(name, ref(parent), persistentId).id;
    },
    reparent(id, parent) {
      ref(id).setParent(ref(parent));
    },
    set(id, type, patch) {
      if (managed.has(type)) throw new Error('managed-component');
      if (type === Camera) { ref(id).camera(patch); return true; }
      if (type === Mask) { ref(id).mask(patch.enabled ?? true); return true; }
      if (type === Sprite) {
        const node = ref(id);
        const { texture, ...options } = { ...node.read(Sprite), ...patch };
        node.sprite(texture, options);
        return true;
      }
      if (type === Style && hasNode(id)) {
        ref(id).set(type, patch);
        return true;
      }
      return false;
    },
    remove(id, type) {
      if (managed.has(type) || (hasNode(id) && required.has(type))) throw new Error('required-component');
      if (type === Camera) ref(id).camera({ target: 0 });
      if (type === Mask && !engine.world.has(id, Sprite)) engine.world.remove(id, Quad);
      if (type !== Sprite) return false;
      ref(id).removeSprite();
      return true;
    },
    disable(id) {
      if (!hasNode(id)) return;
      engine.world.set(id, Style, { active: 0 });
      engine.lifecycle.requestDestroy(id);
    },
    canDestroy(id) {
      return !engine.world.has(id, Texture);
    },
    destroy(targets, failures) {
      const { world, tree, textures, lifecycle } = engine;
      const roots = new Set([...targets].filter(hasNode));
      const covered = new Set();
      if (!roots.size) return covered;
      // Compute the closure on the final parent graph. A node reparented
      // out of a doomed subtree in this batch must survive.
      indexHierarchy(engine);
      const doomed = new Set();
      for (const id of tree.draw) {
        const parent = world.get(id, Hierarchy).parent;
        if (doomed.has(parent)) {
          doomed.add(id);
          if (roots.has(id)) covered.add(id);
        } else if (roots.has(id)) doomed.add(id);
      }
      // Post-order, preserving sibling order and avoiding recursive JS calls.
      lifecycle.destroying = doomed;
      const stack = [...roots].filter(id => !covered.has(id)).reverse();
      while (stack.length) {
        const id = stack.pop();
        if (id > 0) {
          stack.push(-id);
          const children = tree.children.get(id) ?? [];
          for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
        } else {
          const child = -id;
          try { lifecycle.destroy(child); }
          catch (error) { failures.push(error); }
          engine.scripts.forget(child);
          engine.input.forget(child);
          engine.text.forget(child);
          engine.physics.forget(child);
          engine.audio.forget(child);
          const sprite = world.get(child, Sprite);
          if (sprite) textures.release(sprite.texture);
          const camera = world.get(child, Camera);
          if (camera?.target) textures.release(camera.target);
          world.destroy(child);
          doomed.delete(child);
        }
      }
      return covered;
    }
  };
}
