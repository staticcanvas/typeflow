import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  TypeFlowStats,
  TypeFlowStat,
  Stat,
  EASINGS,
  parseNumericText,
  formatStatValue,
  installStats,
} from '../src/typeflow-stats.js';
import { TypeFlow, seq } from '../src/typeflow.js';

/** Controlled requestAnimationFrame harness for deterministic frame stepping. */
function createRafHarness() {
  let nowMs = 0;
  let nextId = 1;
  const callbacks = new Map();
  let totalScheduled = 0;

  const perfSpy = vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  const rafStub = vi.fn((cb) => {
    totalScheduled += 1;
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  });
  const cafStub = vi.fn((id) => {
    callbacks.delete(id);
  });

  const origRaf = globalThis.requestAnimationFrame;
  const origCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = rafStub;
  globalThis.cancelAnimationFrame = cafStub;

  return {
    get now() {
      return nowMs;
    },
    get pendingCount() {
      return callbacks.size;
    },
    get totalScheduled() {
      return totalScheduled;
    },
    step(deltaMs) {
      nowMs += deltaMs;
      const batch = Array.from(callbacks.entries());
      callbacks.clear();
      for (const [, cb] of batch) {
        cb(nowMs);
      }
    },
    advance(totalMs, frameMs = 16) {
      let elapsed = 0;
      while (elapsed < totalMs) {
        const dt = Math.min(frameMs, totalMs - elapsed);
        elapsed += dt;
        this.step(dt);
      }
    },
    restore() {
      perfSpy.mockRestore();
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCaf;
    },
  };
}

/** Controlled IntersectionObserver mock for deterministic visibility testing. */
function createIntersectionHarness() {
  const instances = [];

  class MockIntersectionObserver {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      this.observed = new Set();
      this.disconnected = false;
      instances.push(this);
    }
    observe(el) {
      this.observed.add(el);
    }
    unobserve(el) {
      this.observed.delete(el);
    }
    disconnect() {
      this.disconnected = true;
      this.observed.clear();
    }
    emit(el, isIntersecting) {
      if (this.disconnected || !this.observed.has(el)) {
        return;
      }
      this.callback([{ target: el, isIntersecting }], this);
    }
  }

  const orig = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = MockIntersectionObserver;

  return {
    instances,
    trigger(el, isIntersecting) {
      for (const inst of instances) {
        inst.emit(el, isIntersecting);
      }
    },
    restore() {
      globalThis.IntersectionObserver = orig;
    },
  };
}

describe('TypeFlowStats (@staticcanvas/typeflow/stats)', () => {
  let raf;
  let io;

  beforeEach(() => {
    document.body.innerHTML = '';
    raf = createRafHarness();
    io = createIntersectionHarness();
  });

  afterEach(() => {
    TypeFlowStats.destroyAll();
    raf.restore();
    io.restore();
    vi.restoreAllMocks();
  });

  describe('Parsing & Formatting', () => {
    it('parses formatted numeric text into value, decimals, prefix, suffix, and grouping', () => {
      expect(parseNumericText('$1,234.50')).toEqual({
        value: 1234.5,
        decimals: 2,
        prefix: '$',
        suffix: '',
        useGrouping: true,
      });
      expect(parseNumericText('98.6%')).toEqual({
        value: 98.6,
        decimals: 1,
        prefix: '',
        suffix: '%',
        useGrouping: false,
      });
      expect(parseNumericText('-42 ms')).toEqual({
        value: -42,
        decimals: 0,
        prefix: '',
        suffix: ' ms',
        useGrouping: false,
      });
      expect(parseNumericText('not a number')).toBeNull();
    });

    it('formats currency, percent, compact, decimals, prefix/suffix, and custom formatter', () => {
      expect(
        formatStatValue(1234.5, {
          format: 'currency',
          currency: 'USD',
          locale: 'en-US',
          decimals: 2,
        })
      ).toBe('$1,234.50');

      expect(
        formatStatValue(0.875, {
          format: 'percent',
          locale: 'en-US',
          decimals: 1,
        })
      ).toBe('87.5%');

      expect(
        formatStatValue(1500000, {
          format: 'compact',
          locale: 'en-US',
          maximumFractionDigits: 1,
        })
      ).toBe('1.5M');

      expect(
        formatStatValue(42.195, {
          decimals: 2,
          prefix: '~',
          suffix: ' km',
          locale: 'en-US',
        })
      ).toBe('~42.20 km');

      expect(
        formatStatValue(7, {
          formatter: (v) => `Rank #${Math.round(v)}`,
        })
      ).toBe('Rank #7');
    });
  });

  describe('Numerical Interpolation & Easing', () => {
    it('animates integers, floats, negatives, and descending values smoothly', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const ctrl = TypeFlowStats.animate(el, -50.5, {
        from: 100.5,
        duration: 200,
        decimals: 1,
        easing: 'linear',
        locale: 'en-US',
      });

      expect(el.textContent).toBe('100.5');
      raf.step(100);
      expect(el.textContent).toBe('25.0');
      raf.step(100);

      const result = await ctrl.promise;
      expect(result).toEqual({ completed: true, value: -50.5, text: '-50.5' });
      expect(el.textContent).toBe('-50.5');
      expect(TypeFlowStats.getActiveCount()).toBe(0);
    });

    it('supports rate-based speed and custom easing functions', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const customEase = vi.fn((t) => t * t);
      const ctrl = TypeFlowStats.animate(el, 100, {
        from: 0,
        speed: 500, // 100 units / 500 units per sec = 200ms
        decimals: 0,
        easing: customEase,
      });

      raf.step(100); // t = 0.5 -> eased = 0.25 -> value = 25
      expect(el.textContent).toBe('25');
      expect(customEase).toHaveBeenCalled();

      raf.step(100);
      const res = await ctrl.promise;
      expect(res.completed).toBe(true);
      expect(el.textContent).toBe('100');
    });

    it('auto-infers target value, prefix, suffix, and decimals from existing DOM text', async () => {
      const el = document.createElement('div');
      el.textContent = '$1,250.50';
      document.body.appendChild(el);

      const stat = Stat(el, { duration: 100, easing: 'linear', locale: 'en-US', autoStart: false });
      const ctrl = stat.start();
      expect(el.textContent).toBe('$0.00');
      raf.step(50);
      expect(el.textContent).toBe('$625.25');
      raf.step(50);
      const res = await ctrl.promise;
      expect(res.text).toBe('$1,250.50');
    });

    it('supports delay before starting interpolation', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const el = document.createElement('span');
        document.body.appendChild(el);

        const ctrl = TypeFlowStats.animate(el, 100, {
          from: 0,
          delay: 150,
          duration: 100,
          easing: 'linear',
          decimals: 0,
        });

        expect(el.textContent).toBe('0');
        vi.advanceTimersByTime(100);
        expect(TypeFlowStats.getActiveCount()).toBe(0);

        vi.advanceTimersByTime(50);
        expect(TypeFlowStats.getActiveCount()).toBe(1);

        raf.step(100);
        const res = await ctrl.promise;
        expect(res.completed).toBe(true);
        expect(el.textContent).toBe('100');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Live Updates & Interruption Strategies', () => {
    it('interrupts mid-flight and smoothly transitions from currently displayed value', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const stat = Stat(el, {
        from: 0,
        to: 100,
        duration: 200,
        easing: 'linear',
        decimals: 0,
        autoStart: false,
      });

      const first = stat.start();
      raf.step(100); // halfway -> 50
      expect(stat.currentValue).toBeCloseTo(50, 5);

      const second = stat.update(150, { duration: 100, easing: 'linear' });
      const firstRes = await first.promise;
      expect(firstRes.completed).toBe(false);

      // Should start from 50, so at 50ms halfway to 150 -> 100
      raf.step(50);
      expect(el.textContent).toBe('100');

      raf.step(50);
      const secondRes = await second.promise;
      expect(secondRes).toEqual({ completed: true, value: 150, text: '150' });
    });

    it('skips duplicate updates unless forced', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const onStart = vi.fn();
      const stat = Stat(el, {
        from: 0,
        to: 50,
        duration: 100,
        decimals: 0,
        onStart,
        autoStart: false,
      });

      const first = stat.start();
      raf.step(100);
      await first.promise;
      expect(onStart).toHaveBeenCalledTimes(1);

      const dup = await stat.update(50).promise;
      expect(dup.completed).toBe(true);
      expect(onStart).toHaveBeenCalledTimes(1);

      const forced = stat.update(50, { force: true });
      await forced.promise;
      expect(onStart).toHaveBeenCalledTimes(2);
    });

    it('supports bounded queue updateStrategy to prevent unbounded queues', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const stat = Stat(el, {
        from: 0,
        to: 100,
        duration: 100,
        easing: 'linear',
        decimals: 0,
        updateStrategy: 'queue',
        maxQueue: 1,
        autoStart: false,
      });

      const run1 = stat.start();
      raf.step(50);

      // Queue two rapid updates with maxQueue: 1 -> first queued (200) is dropped, latest (300) runs after 100
      const q1 = stat.update(200, { duration: 100 });
      const q2 = stat.update(300, { duration: 100 });

      const q1Res = await q1.promise;
      expect(q1Res.completed).toBe(false);

      raf.step(50); // finishes run1 at 100, starts q2 -> 300
      await run1.promise;
      expect(el.textContent).toBe('100');

      raf.step(100); // finishes q2 at 300
      const q2Res = await q2.promise;
      expect(q2Res).toEqual({ completed: true, value: 300, text: '300' });
    });
  });

  describe('Visibility Triggers & Shared Observer Pooling', () => {
    it('pools a single IntersectionObserver across multiple elements and cleans up on destroy', async () => {
      const elements = Array.from({ length: 10 }, () => {
        const el = document.createElement('span');
        document.body.appendChild(el);
        return el;
      });

      const stats = elements.map((el) =>
        Stat(el, { from: 0, to: 100, duration: 100, decimals: 0, trigger: 'visible-once' })
      );

      expect(TypeFlowStats.getObserverPoolCount()).toBe(1);
      expect(io.instances.length).toBe(1);
      expect(TypeFlowStats.getActiveCount()).toBe(0);

      io.trigger(elements[0], true);
      expect(TypeFlowStats.getActiveCount()).toBe(1);

      raf.step(100);
      expect(elements[0].textContent).toBe('100');

      stats.forEach((s) => s.destroy());
      expect(TypeFlowStats.getObserverPoolCount()).toBe(0);
      expect(io.instances[0].disconnected).toBe(true);
    });

    it('pauses and resumes animation when offscreen policy is pause', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const stat = Stat(el, {
        from: 0,
        to: 100,
        duration: 200,
        easing: 'linear',
        decimals: 0,
        trigger: 'visible',
        offscreen: 'pause',
      });

      io.trigger(el, true);
      raf.step(100);
      expect(el.textContent).toBe('50');

      // Leave viewport -> pauses
      io.trigger(el, false);
      expect(stat.isPaused).toBe(true);
      raf.step(500);
      expect(el.textContent).toBe('50');

      // Re-enter viewport -> resumes from 50
      io.trigger(el, true);
      expect(stat.isPaused).toBe(false);
      raf.step(100);
      expect(el.textContent).toBe('100');
    });

    it('replays on subsequent viewport re-entry when trigger is visible and replay is true', () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      Stat(el, {
        from: 0,
        to: 100,
        duration: 100,
        easing: 'linear',
        decimals: 0,
        trigger: 'visible',
        replay: true,
      });

      io.trigger(el, true);
      raf.step(100);
      expect(el.textContent).toBe('100');

      io.trigger(el, false);
      io.trigger(el, true);
      expect(el.textContent).toBe('0');
      raf.step(100);
      expect(el.textContent).toBe('100');
    });
  });

  describe('Group Orchestration', () => {
    it('orchestrates staggered animations with data-tf-* per-element overrides', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        document.body.innerHTML = `
          <div id="kpis">
            <span data-tf-stat data-tf-to="100" data-tf-suffix="%"></span>
            <span data-tf-stat data-tf-to="500" data-tf-prefix="$"></span>
            <span data-tf-stat data-tf-to="20"></span>
          </div>
        `;

        const group = TypeFlowStats.group('#kpis', {
          mode: 'staggered',
          stagger: 50,
          duration: 100,
          decimals: 0,
          easing: 'linear',
        });

        expect(group.items.length).toBe(3);
        // Item 0 starts immediately (delay 0), item 1 at 50ms, item 2 at 100ms
        expect(group.items[0].isAnimating).toBe(true);
        vi.advanceTimersByTime(100);
        raf.step(100);

        const res = await group.promise;
        expect(res.completed).toBe(true);
        expect(group.items[0].formattedValue).toBe('100%');
        expect(group.items[1].formattedValue).toBe('$500');
        expect(group.items[2].formattedValue).toBe('20');
      } finally {
        vi.useRealTimers();
      }
    });

    it('supports sequential mode and live group.update()', async () => {
      document.body.innerHTML = `
        <div id="seq-panel">
          <span class="metric" data-tf-to="10"></span>
          <span class="metric" data-tf-to="20"></span>
        </div>
      `;

      const group = TypeFlowStats.group('#seq-panel', {
        selector: '.metric',
        mode: 'sequential',
        duration: 100,
        decimals: 0,
        easing: 'linear',
      });

      // Only first item should be active initially
      expect(group.items[0].isAnimating).toBe(true);
      expect(group.items[1].isAnimating).toBe(false);

      raf.step(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(group.items[0].formattedValue).toBe('10');
      expect(group.items[1].isAnimating).toBe(true);

      raf.step(100);
      const seqRes = await group.promise;
      expect(seqRes.completed).toBe(true);
      expect(group.items[1].formattedValue).toBe('20');

      const upd = group.update([30, 40], { duration: 100 });
      raf.step(100);
      const updRes = await upd.promise;
      expect(updRes.completed).toBe(true);
      expect(group.items[0].formattedValue).toBe('30');
      expect(group.items[1].formattedValue).toBe('40');
    });
  });

  describe('Accessibility & Performance', () => {
    it('immediately renders final value when prefers-reduced-motion is active', async () => {
      const origMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      try {
        const el = document.createElement('span');
        document.body.appendChild(el);

        const ctrl = TypeFlowStats.animate(el, 9999, {
          from: 0,
          duration: 1500,
          decimals: 0,
          locale: 'en-US',
        });

        const res = await ctrl.promise;
        expect(res).toEqual({ completed: true, value: 9999, text: '9,999' });
        expect(el.textContent).toBe('9,999');
        expect(TypeFlowStats.getActiveCount()).toBe(0);
      } finally {
        window.matchMedia = origMatchMedia;
      }
    });

    it('suppresses aria-live during frames and applies it only upon completion', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const ctrl = TypeFlowStats.animate(el, 100, {
        from: 0,
        duration: 100,
        decimals: 0,
        ariaLive: 'polite',
      });

      expect(el.getAttribute('aria-live')).toBe('off');
      raf.step(50);
      expect(el.getAttribute('aria-live')).toBe('off');
      raf.step(50);
      await ctrl.promise;
      expect(el.getAttribute('aria-live')).toBe('polite');
    });

    it('deduplicates DOM textContent writes when formatted value has not changed', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      let writes = 0;
      const desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
      Object.defineProperty(el, 'textContent', {
        get() {
          return desc.get.call(this);
        },
        set(val) {
          writes += 1;
          desc.set.call(this, val);
        },
      });

      // Animate 0 -> 2 over 1000ms with decimals: 0 -> only 3 distinct strings ("0", "1", "2")
      const ctrl = TypeFlowStats.animate(el, 2, {
        from: 0,
        duration: 1000,
        decimals: 0,
        easing: 'linear',
      });

      raf.advance(1000, 16); // ~63 frames
      await ctrl.promise;

      expect(el.textContent).toBe('2');
      expect(writes).toBe(3);
    });

    it('shares a single rAF loop across 100 concurrent animations and halts when done', async () => {
      const controllers = [];
      for (let i = 0; i < 100; i += 1) {
        const el = document.createElement('span');
        document.body.appendChild(el);
        controllers.push(
          TypeFlowStats.animate(el, (i + 1) * 10, {
            from: 0,
            duration: 160,
            decimals: 0,
            easing: 'linear',
          })
        );
      }

      expect(TypeFlowStats.getActiveCount()).toBe(100);
      // Only 1 pending rAF callback for all 100 counters!
      expect(raf.pendingCount).toBe(1);

      raf.advance(160, 16);
      const results = await Promise.all(controllers.map((c) => c.promise));
      expect(results.every((r) => r.completed)).toBe(true);
      expect(TypeFlowStats.getActiveCount()).toBe(0);
      expect(raf.pendingCount).toBe(0);
    });
  });

  describe('Core Interop (installStats)', () => {
    it('attaches stat and statGroup to TypeFlow and works inside TypeFlow.sequence()', async () => {
      installStats(TypeFlow, seq);
      const el = document.createElement('span');
      document.body.appendChild(el);

      const sequenceCtrl = TypeFlow.sequence([
        seq.stat(el, 42, { from: 0, duration: 100, decimals: 0, easing: 'linear' }),
      ]);

      raf.step(100);
      const res = await sequenceCtrl.promise;
      expect(res.completed).toBe(true);
      expect(el.textContent).toBe('42');
    });
  });

  describe('Additional Coverage (Easings, Strategies, Visibility, Controls & Edge Cases)', () => {
    it('evaluates all built-in EASINGS endpoints and midpoints accurately', () => {
      for (const [name, fn] of Object.entries(EASINGS)) {
        expect(fn(0), `${name}(0)`).toBeCloseTo(0, 5);
        expect(fn(1), `${name}(1)`).toBeCloseTo(1, 5);
        const mid = fn(0.5);
        expect(mid).toBeGreaterThanOrEqual(0);
        expect(mid).toBeLessThanOrEqual(1);
      }
    });

    it('supports updateStrategy instant and validates non-finite update values', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const stat = Stat(el, {
        from: 0,
        to: 100,
        duration: 200,
        decimals: 0,
        updateStrategy: 'instant',
        autoStart: false,
      });

      stat.start();
      raf.step(50);

      const snap = await stat.update(250).promise;
      expect(snap).toEqual({ completed: true, value: 250, text: '250' });
      expect(el.textContent).toBe('250');
      expect(() => stat.update(Number.NaN)).toThrow(TypeError);
    });

    it('completes immediately when offscreen policy is complete', async () => {
      const el = document.createElement('span');
      document.body.appendChild(el);

      const onComplete = vi.fn();
      Stat(el, {
        from: 0,
        to: 500,
        duration: 400,
        decimals: 0,
        trigger: 'visible',
        offscreen: 'complete',
        onComplete,
      });

      io.trigger(el, true);
      raf.step(100);
      expect(el.textContent).not.toBe('500');

      io.trigger(el, false);
      expect(el.textContent).toBe('500');
      expect(onComplete).toHaveBeenCalledWith(500, '500');
    });

    it('resolves TypeFlowStats.animate() promise for visible-once triggers and pre-visibility stop()', async () => {
      const el1 = document.createElement('span');
      const el2 = document.createElement('span');
      document.body.append(el1, el2);

      const c1 = TypeFlowStats.animate(el1, 80, {
        from: 0,
        duration: 100,
        decimals: 0,
        trigger: 'visible-once',
      });
      io.trigger(el1, true);
      raf.step(100);
      expect(await c1.promise).toEqual({ completed: true, value: 80, text: '80' });

      const c2 = TypeFlowStats.animate(el2, 80, {
        from: 0,
        duration: 100,
        decimals: 0,
        trigger: 'visible-once',
      });
      c2.stop();
      expect((await c2.promise).completed).toBe(false);
    });

    it('supports reverse, center, and seeded random stagger directions plus simultaneous & visible group triggers', async () => {
      document.body.innerHTML = `
        <div id="grid">
          <span data-tf-stat data-tf-to="10"></span>
          <span data-tf-stat data-tf-to="20"></span>
          <span data-tf-stat data-tf-to="30"></span>
        </div>
      `;

      for (const dir of ['reverse', 'center', 'random']) {
        const g = TypeFlowStats.group('#grid', {
          mode: 'staggered',
          stagger: 0,
          staggerDirection: dir,
          staggerSeed: 'seed-1',
          duration: 50,
          decimals: 0,
        });
        raf.step(50);
        const res = await g.promise;
        expect(res.completed).toBe(true);
        g.destroy();
      }

      const visGroup = TypeFlowStats.group('#grid', {
        mode: 'simultaneous',
        trigger: 'visible-once',
        duration: 50,
        decimals: 0,
      });
      const root = document.getElementById('grid');
      io.trigger(root, true);
      raf.step(50);
      const visRes = await visGroup.promise;
      expect(visRes.completed).toBe(true);
      expect(visGroup.items.map((i) => i.formattedValue)).toEqual(['10', '20', '30']);

      const rep = visGroup.replay();
      raf.step(50);
      expect((await rep.promise).completed).toBe(true);
      visGroup.destroy();
    });

    it('tracks isAnimating, stop, stopAll, and safe post-destroy calls', async () => {
      const el = document.createElement('span');
      el.id = 'ctrl-target';
      document.body.appendChild(el);

      const ctrl = TypeFlowStats.animate('#ctrl-target', 100, {
        from: 0,
        duration: 200,
        decimals: 0,
      });
      expect(TypeFlowStats.isAnimating('#ctrl-target')).toBe(true);

      TypeFlowStats.stop('#ctrl-target');
      expect(TypeFlowStats.isAnimating('#ctrl-target')).toBe(false);
      expect((await ctrl.promise).completed).toBe(false);

      const stat = TypeFlowStats.create(el, { from: 0, to: 100, duration: 200, decimals: 0 });
      expect(TypeFlowStats.isAnimating(el)).toBe(true);
      TypeFlowStats.stopAll();
      expect(TypeFlowStats.isAnimating(el)).toBe(false);

      stat.destroy();
      expect(stat.isDestroyed).toBe(true);
      expect((await stat.start().promise).completed).toBe(false);
      expect((await stat.update(50).promise).completed).toBe(false);
      expect(() => Stat('#does-not-exist')).toThrow();
    });
  });
});
