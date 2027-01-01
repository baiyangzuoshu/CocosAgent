import { collect } from './trace-runner.js';

await collect('creator', async () => {
  const { manifest: m, fixture: f, frame, frames, next, input, finish, split, pixelData } = window.m0;
  const cc = window.cc;
  if (cc.ENGINE_VERSION !== m.reference) throw new Error('Unexpected cc.ENGINE_VERSION ' + cc.ENGINE_VERSION);
  const paths = new Map(), watched = new WeakSet();
  let prefab, scene;
  const timeLimit = (promise, name) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout during ' + name)), 20000);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
  function observe(root, parent = '') {
    const path = parent + '/' + root.name;
    paths.set(path, root);
    const component = root.getComponent(cc.Sprite) || root.getComponent(cc.Label);
    if (component && !watched.has(component)) {
      watched.add(component);
      // _checkBacth flushes the PREVIOUS batch. Its resulting model count
      // identifies the batch into which this quad or sliced sprite will go.
      const check = component._checkBacth;
      component._checkBacth = function (batcher, mask) {
        const result = check.call(this, batcher, mask);
        const n = batcher._batchedModels.length;
        const row = frame();
        row.visible.push(path);
        row.batches[n] = (row.batches[n] ?? 0) + 1;
        return result;
      };
    }
    for (const child of root.children) observe(child, path);
  }
  function observeHello(root) {
    const klass = cc.js._getClassById(f.scriptType);
    const script = klass && root.getComponent(klass);
    if (!script) throw new Error('Reference build is missing its HelloWorld component');
    for (const method of ['onLoad', 'onEnable', 'start', 'update', 'lateUpdate', 'onDisable', 'onDestroy']) {
      const fn = script[method];
      if (typeof fn !== 'function') continue;
      script[method] = function (...args) {
        frame().callbacks.push('/Canvas#HelloWorld.' + method);
        return fn.apply(this, args);
      };
    }
  }

  function generatedScene() {
    const result = new cc.Scene('M0');
    const root = new cc.Node('Canvas');
    root.parent = result;
    root.setPosition(...m.camera.center);
    paths.set('/Canvas', root);
    const cameraNode = new cc.Node(split(m.camera.path)[1]);
    cameraNode.parent = root;
    const camera = cameraNode.addComponent(cc.Camera);
    camera.zoomRatio = m.camera.zoom;
    camera.clearFlags = m.camera.clearFlags;
    camera.backgroundColor = new cc.Color(...m.camera.backgroundRGB, 255);
    const images = new Map();
    for (const def of f.nodes) {
      const [parent, name] = split(def.path);
      const node = new cc.Node(name);
      node.parent = paths.get(parent);
      node.setPosition(...def.xy);
      node.zIndex = def.z ?? 0;
      if (def.texture) {
        if (!images.has(def.texture)) {
          const texture = new cc.Texture2D();
          texture.initWithData(pixelData(def.texture), cc.Texture2D.PixelFormat.RGBA8888, 2, 2);
          images.set(def.texture, new cc.SpriteFrame(texture));
        }
        const sprite = node.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = images.get(def.texture);
        node.setContentSize(...f.size);
      }
      paths.set(def.path, node);
    }
    return result;
  }

  // Use the unmodified exported engine, bundle loader and HelloWorld script.
  // For synthetic cases replace the scene argument before activation, leaving
  // the actual director, component scheduler and WebGL renderer in control.
  await timeLimit(new Promise((resolve, reject) => {
    cc.game.once(cc.game.EVENT_GAME_INITED, () => {
      cc.debug.setDisplayStats(false);
      cc.dynamicAtlasManager.enabled = m.dynamicAtlas;
      const launch = cc.director.runSceneImmediate;
      cc.director.runSceneImmediate = function (asset, ...rest) {
        this.runSceneImmediate = launch;
        try {
          cc.view.enableRetina(false);
          cc.view.resizeWithBrowserSize(false);
          cc.view.setDesignResolutionSize(m.canvas.width, m.canvas.height, cc.ResolutionPolicy.SHOW_ALL);
          scene = f.scene ? (asset.scene || asset) : generatedScene();
          const root = scene.getChildByName('Canvas');
          if (f.scene) observeHello(root);
          observe(root);
          launch.call(this, scene, ...rest);
          cc.game.pause();
          resolve();
        } catch (error) { reject(error); }
      };
    });
    window._CCSettings.debug = false; // disable statistics overlay during boot
    window.boot();
  }), 'scene launch');

  const camera = paths.get(m.camera.path).getComponent(cc.Camera);
  if (!camera.ortho || camera.zoomRatio !== m.camera.zoom || camera.clearFlags !== m.camera.clearFlags ||
      cc.dynamicAtlasManager.enabled !== m.dynamicAtlas) throw new Error('Wrong camera or atlas settings');

  if (f.prefab) {
    const [, bundle, file] = f.prefab.split('/');
    prefab = await timeLimit(new Promise((resolve, reject) => {
      cc.assetManager.loadBundle(bundle, (err, b) => {
        if (err) return reject(err);
        b.load(file.replace(/\.prefab$/, ''), cc.Prefab, (error, asset) => error ? reject(error) : resolve(asset));
      });
    }), 'prefab load');
  }
  const ops = {
    instantiate({ path, xy }) {
      const [parent, name] = split(path);
      const copy = cc.instantiate(prefab);
      copy.name = name;
      copy.setPosition(...xy);
      copy.parent = paths.get(parent);
      observe(copy, parent);
    },
    pose({ path, xy, angle, scale }) {
      const node = paths.get(path);
      node.setPosition(...xy);
      node.angle = angle;
      node.setScale(...scale);
    },
    opacity({ path, value }) { paths.get(path).opacity = value; },
    z({ path, value }) { paths.get(path).zIndex = value; },
    destroy(path) { paths.get(path).destroy(); },
    alive(path) { return cc.isValid(paths.get(path)); }
  };
  const director = cc.director;
  for (const event of ['BEFORE_UPDATE', 'AFTER_UPDATE', 'BEFORE_DRAW', 'AFTER_DRAW']) {
    director.on(cc.Director['EVENT_' + event], () => {
      frame().native.phases.push(event);
      if (event === 'BEFORE_UPDATE') { frame().dt = director.getDeltaTime(); input(ops); }
    });
  }
  const render = cc.renderer.render;
  cc.renderer.render = function (...args) {
    frame().events.push('beforeSubmit');
    const result = render.apply(this, args);
    frame().events.push('afterSubmit');
    return result;
  };
  director._lastUpdate = 1000;
  frame().native.draws.length = 0;
  for (let i = 0; i < f.frames.length; ++i) {
    if (i) next(i);
    director.mainLoop(1000 + (i + 1) * 1000 / m.clock.fps);
    const records = [];
    for (const [path, node] of paths) {
      if (!cc.isValid(node)) continue;
      const t = cc.mat4();
      node.getWorldMatrix(t);
      const sprite = node.getComponent(cc.Sprite);
      const label = node.getComponent(cc.Label);
      records.push({ path, matrix: [0, 1, 4, 5, 12, 13].map(k => t.m[k]),
        text: label?.string, texture: sprite?.spriteFrame?.getTexture() });
    }
    finish(cc.game._renderContext, records);
  }
  return { warnings: [], frames };
});
