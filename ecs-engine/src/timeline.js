// Wall time is accumulated only by advance(). Manual steps leave the
// fractional remainder intact and deliberately work while paused.
export class FrameClock {
  frame = 0;
  tick = 0;
  submissions = 0;
  steps = 0;
  time = 0;
  dt = 0;
  remainder = 0;
  dropped = 0;
  paused = false;

  constructor(fixedDt, maxSteps) {
    if (!Number.isFinite(fixedDt) || fixedDt <= 0 || !Number.isSafeInteger(maxSteps) || maxSteps < 1) {
      throw new RangeError('Expected a positive fixedDt and positive integer maxSteps');
    }
    this.fixedDt = fixedDt;
    this.maxSteps = maxSteps;
  }

  begin(delta, manual) {
    if (!Number.isFinite(delta) || delta < 0) throw new RangeError('Invalid delta time');
    let count = manual ? 1 : 0;
    if (!manual && !this.paused) {
      const total = this.remainder + delta;
      const due = Math.floor(total / this.fixedDt + 1e-10);
      if (!Number.isSafeInteger(due)) throw new RangeError('Time step overflow');
      this.remainder = Math.max(0, total - due * this.fixedDt);
      count = Math.min(this.maxSteps, due);
      this.dropped += due - count;
    }
    ++this.frame;
    this.steps = 0;
    this.dt = 0;
    return count;
  }

  simulate(dt) {
    this.time += dt;
    this.dt = dt;
    ++this.steps;
    ++this.tick;
  }
}

// Channels have independent sequence numbers and retain complete simulation
// ticks. Reading advances only that reader, never another system's cursor.
export class Events {
  #channels = new Map();
  #tick = 0;
  #retention;

  constructor(retention = 2) {
    if (!Number.isSafeInteger(retention) || retention < 1) throw new RangeError('Invalid event retention');
    this.#retention = retention;
  }

  begin(tick) {
    this.#tick = tick;
    for (const channel of this.#channels.values()) {
      let expired = 0;
      while (channel.items[expired]?.tick <= tick - this.#retention) ++expired;
      if (expired) channel.items.splice(0, expired);
    }
  }

  #channel(type) {
    if (!this.#channels.has(type)) this.#channels.set(type, { next: 1, items: [] });
    return this.#channels.get(type);
  }

  emit(type, value) {
    const channel = this.#channel(type);
    const payload = structuredClone(value);
    channel.items.push({ sequence: channel.next++, tick: this.#tick, value: payload });
  }

  watch(type) {
    const channel = this.#channel(type);
    let cursor = channel.items[0]?.sequence ?? channel.next;
    return {
      read() {
        const first = channel.items[0]?.sequence ?? channel.next;
        const missed = Math.max(0, first - cursor);
        const events = structuredClone(channel.items.slice(Math.max(0, cursor - first)));
        cursor = channel.next;
        return { missed, events };
      }
    };
  }

  clear(type) { this.#channel(type).items.length = 0; }
}
