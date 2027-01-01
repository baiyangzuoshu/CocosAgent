import { component } from './ecs.js';
import { Local, Style, Rect, Sprite, Camera } from './scene.js';

const state = { clip: null, elapsed: 0, playing: 0, speed: 1, loop: 0, begun: 0 };
export const Animation = component('Animation', state, { serialize: false });
export const Tween = component('Tween', state, { serialize: false });
const curves = { linear: t => t, step: () => 0, smooth: t => t * t * (3 - 2 * t),
  inQuad: t => t * t, outQuad: t => t * (2 - t) };

export class AnimationClip {
  constructor({ duration, tracks = [], events = [], loop = false }) {
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid duration');
    const valid = t => Number.isFinite(t) && t >= 0 && t <= duration;
    this.duration = duration;
    this.loop = loop;
    this.tracks = tracks.map(({ type = Local, field, keys }) => {
      if (![Local, Style, Rect, Sprite, Camera].includes(type) || type.fields[field]?.type !== 'number' ||
          (type === Style && field !== 'opacity') || !keys?.length) throw new Error('Invalid animation track ' + field);
      return { type, field, keys: keys.map(({ time, value, ease = 'linear' }, i) => {
        if (!valid(time) || (i && keys[i - 1].time >= time) || !Number.isFinite(value) || !Object.hasOwn(curves, ease)) {
          throw new Error('Invalid keyframe for ' + field);
        }
        return { time, value, ease };
      }) };
    });
    this.events = events.map(event => {
      if (!valid(event.time) || !event.name) throw new Error('Invalid animation event');
      return structuredClone(event);
    }).sort((a, b) => a.time - b.time);
  }
}

export function play(node, clip, { speed = 1, loop = clip.loop } = {}, type = Animation) {
  if (!(clip instanceof AnimationClip) || !Number.isFinite(speed) || speed <= 0) throw new Error('Invalid clip or rate');
  for (const track of clip.tracks) if (!node.read(track.type)) throw new Error('Missing animation component ' + track.type.id);
  return node.set(type, { ...state, clip, playing: 1, speed, loop: Number(!!loop) });
}

export function tween(node, type, values, duration, ease = 'linear') {
  const data = node.read(type);
  const tracks = Object.entries(values).map(([field, value]) => ({ type, field,
    keys: [{ time: 0, value: data?.[field], ease }, { time: duration, value }] }));
  return play(node, new AnimationClip({ duration, tracks }), {}, Tween);
}

function sample(keys, t) {
  if (t <= keys[0].time) return keys[0].value;
  for (let i = 1; i < keys.length; ++i) {
    const a = keys[i - 1], b = keys[i];
    if (t < b.time) return a.value + (b.value - a.value) * curves[a.ease]((t - a.time) / (b.time - a.time));
  }
  return keys.at(-1).value;
}

export function advanceClips({ world, lifecycle, dt, events }) {
  for (const type of [Animation, Tween]) {
    for (const id of world.query(type)) {
      const data = world.get(id, type);
      if (!data.playing || !lifecycle.active(id)) continue;
      const { clip, elapsed, loop, speed, begun } = data, d = clip.duration;
      const next = elapsed + dt * speed;
      const time = loop ? next : Math.min(next, d);
      const cycle = loop ? Math.floor(time / d + 1e-10) : 0;
      const first = loop ? Math.floor(elapsed / d + 1e-10) : 0;
      if (!Number.isSafeInteger(cycle) || cycle - first > 10000) throw new Error('Animation step overflow');
      if (clip.events.length) for (let k = first; k <= cycle; ++k) {
        for (const event of clip.events) {
          const at = k * d + event.time;
          if ((at > elapsed + 1e-10 || (!begun && !at)) && at <= time + 1e-10) {
            events.emit('animation', { id, cycle: k, name: event.name, data: event.data });
          }
        }
      }
      const finished = !loop && next >= d - 1e-10;
      const local = finished ? d : Math.max(0, time - cycle * d);
      for (const track of clip.tracks) {
        if (world.has(id, track.type)) world.set(id, track.type, { [track.field]: sample(track.keys, local) });
      }
      world.set(id, type, { elapsed: finished ? d : time, playing: Number(!finished), begun: 1 });
    }
  }
}
