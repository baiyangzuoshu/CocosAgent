import { component } from './ecs.js';

export const Voice = component('Voice', { clip: '', owner: 0, volume: 1, loop: 0,
  paused: 0, elapsed: 0, bus: 'effects' }, { entities: ['owner'], serialize: false });

function level(value) {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('Invalid audio gain');
  return value;
}

// User-provided buffers are shared. Every playback has its own ECS entity,
// simulation cursor and (when unlocked) Web Audio source/gain pair.
export class AudioMixer {
  #clips = new Map();
  #sources = new Map();
  #buses = new Map();
  #active = new Set();
  #context;
  #master;
  #owned = false;
  #paused = false;
  #muted = false;
  #volume = 1;
  #engine;
  unlocked = false;
  limit = 16;

  constructor(engine) { this.#engine = engine; }
  get count() { return this.#active.size; }
  get clips() { return this.#clips.size; }
  get sources() { return this.#sources.size; }
  get muted() { return this.#muted; }
  get volume() { return this.#volume; }
  get context() { return this.#context; }

  register(key, buffer) {
    if (this.#engine.disposed) throw new Error('Disposed engine');
    if (typeof key !== 'string' || !key || this.#clips.has(key) || !Number.isFinite(buffer?.duration) || buffer.duration <= 0) {
      throw new Error('Invalid or duplicate audio clip ' + key);
    }
    this.#clips.set(key, buffer);
  }

  async unlock(context) {
    if (this.#engine.disposed) throw new Error('Disposed engine');
    if (!this.#context && (context || typeof AudioContext !== 'undefined')) {
      this.#context = context ?? new AudioContext();
      this.#owned = !context;
      this.#master = this.#context.createGain();
      this.#master.connect(this.#context.destination);
      this.#master.gain.value = this.#muted ? 0 : this.#volume;
    }
    if (this.#context?.state === 'suspended') await this.#context.resume();
    if (!this.#engine.disposed) {
      this.unlocked = true;
      this.#sync();
    }
  }

  play(key, { node, volume = 1, loop = false, bus = 'effects' } = {}) {
    if (this.#engine.disposed) throw new Error('Disposed engine');
    const { world } = this.#engine;
    if (!this.#clips.has(key)) throw new Error('Missing audio ' + key);
    if (node && (node.engine !== this.#engine || !node.alive || this.#engine.lifecycle.destroying.has(node.id))) {
      throw new Error('Invalid voice owner');
    }
    if (this.count >= this.limit) return 0;
    level(volume);
    if (typeof bus !== 'string') throw new Error('Invalid audio bus');
    const id = world.create();
    this.#active.add(id);
    try {
      world.set(id, Voice, { clip: key, owner: node?.id ?? 0, volume, loop: Number(!!loop), bus });
      this.#start(id, world.get(id, Voice));
    } catch (error) { this.stop(id); throw error; }
    return id;
  }

  #start(id, voice) {
    if (!this.#context || !this.unlocked || this.#paused || voice.paused || this.#sources.has(id)) return;
    const source = this.#context.createBufferSource(), gain = this.#context.createGain();
    source.buffer = this.#clips.get(voice.clip);
    source.loop = !!voice.loop;
    source.connect(gain);
    gain.connect(this.#master);
    gain.gain.value = voice.volume * (this.#buses.get(voice.bus) ?? 1);
    source.start(0, voice.elapsed);
    this.#sources.set(id, { source, gain });
  }

  #silence(id) {
    const entry = this.#sources.get(id);
    if (!entry) return;
    entry.source.stop();
    entry.source.disconnect();
    entry.gain.disconnect();
    this.#sources.delete(id);
  }

  #sync() {
    for (const id of this.#active) {
      const voice = this.#engine.world.get(id, Voice);
      if (!voice) { this.stop(id); continue; }
      if (this.#paused || voice.paused) this.#silence(id);
      else this.#start(id, voice);
      const entry = this.#sources.get(id);
      if (entry) entry.gain.gain.value = voice.volume * (this.#buses.get(voice.bus) ?? 1);
    }
  }

  mix({ muted = this.#muted, volume = this.#volume, buses = {} } = {}) {
    this.#volume = level(volume);
    this.#muted = !!muted;
    if (this.#master) this.#master.gain.value = this.#muted ? 0 : this.#volume;
    for (const [name, gain] of Object.entries(buses)) this.#buses.set(name, level(gain));
    this.#sync();
  }

  setPaused(value) { this.#paused = !!value; this.#sync(); }

  pause(id, paused = true) {
    if (!this.#active.has(id)) throw new Error('Stale voice');
    this.#engine.world.set(id, Voice, { paused: Number(!!paused) });
    this.#sync();
  }

  stop(id) {
    if (!this.#active.delete(id)) return;
    this.#silence(id);
    const { world } = this.#engine;
    if (world.alive(id)) world.destroy(id);
  }

  update(dt) {
    const { world, events } = this.#engine;
    for (const id of this.#active) {
      const v = world.get(id, Voice);
      if (!v || (v.owner && !world.alive(v.owner))) { this.stop(id); continue; }
      if (!this.unlocked || this.#paused || v.paused) continue;
      const clip = this.#clips.get(v.clip), t = v.elapsed + dt;
      if (!v.loop && t >= clip.duration - 1e-10) {
        events.emit('audio', { type: 'ended', voice: id, owner: v.owner, clip: v.clip });
        this.stop(id);
      } else world.set(id, Voice, { elapsed: t % clip.duration });
    }
  }

  forget(owner) {
    for (const id of this.#active) if (this.#engine.world.get(id, Voice)?.owner === owner) this.stop(id);
  }

  release(key) {
    for (const id of this.#active) if (this.#engine.world.get(id, Voice)?.clip === key) this.stop(id);
    this.#clips.delete(key);
  }

  dispose() {
    for (const id of this.#active) this.stop(id);
    this.#clips.clear();
    this.#master?.disconnect();
    if (this.#owned) this.#context?.close();
    this.unlocked = false;
  }
}
