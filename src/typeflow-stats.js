/* @ts-self-types="./typeflow-stats.d.ts" */
/**
 * TypeFlow Stats — Performant, presentation-agnostic statistical & numerical animations.
 * Zero-dependency companion extension for `@staticcanvas/typeflow`.
 *
 * Supports smooth in-place numerical interpolation, Intl.NumberFormat localization,
 * shared requestAnimationFrame scheduling, pooled IntersectionObserver visibility
 * triggers, live dashboard updates, group orchestration, and WCAG reduced-motion.
 *
 * @module @staticcanvas/typeflow/stats
 */

/** Built-in easing functions mapping normalized progress t in [0, 1] -> [0, 1]. */
export const EASINGS = Object.freeze({
  linear: (t) => t,
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOutQuart: (t) => 1 - Math.pow(1 - t, 4),
  easeOutExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
});

const DEFAULT_DURATION = 800;
const DEFAULT_STAGGER = 100;
const MAX_FORMATTER_CACHE = 128;

/** Returns a monotonic timestamp in milliseconds. */
function now() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** Detects whether the user has requested reduced motion. */
function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)')?.matches
  );
}

/** Opportunistically stops any active page-global TypeFlow typewriter animation on `el`. */
function stopPageTypeFlow(el) {
  if (typeof window !== 'undefined') {
    window.TypeFlow?.stop?.(el);
  }
}

/** Resolves an Element or CSS selector string into a DOM Element. */
function resolveElement(target) {
  if (typeof target === 'string') {
    return typeof document !== 'undefined' ? document.querySelector(target) : null;
  }
  if (target && typeof target === 'object' && target.nodeType === 1) {
    return target;
  }
  return null;
}

/** Normalizes an easing name or custom function into a callable easing function. */
function resolveEasing(easing) {
  if (typeof easing === 'function') {
    return easing;
  }
  if (typeof easing === 'string' && Object.prototype.hasOwnProperty.call(EASINGS, easing)) {
    return EASINGS[easing];
  }
  return EASINGS.easeOutCubic;
}

/** Avoids rendering "-0" when floating-point values are effectively zero. */
function normalizeZero(value) {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

/** Deterministic PRNG for reproducible random stagger order. */
function createSeededRandom(seed) {
  let state = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i += 1) {
    state = (Math.imul(31, state) + str.charCodeAt(i)) | 0;
  }
  state = state >>> 0 || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Computes stagger slot indices for a collection of `length` elements. */
function computeStaggerOrder(length, direction = 'forward', seed) {
  const slots = new Array(length);
  if (direction === 'reverse') {
    for (let i = 0; i < length; i += 1) {
      slots[i] = length - 1 - i;
    }
    return slots;
  }
  if (direction === 'center') {
    const mid = (length - 1) / 2;
    for (let i = 0; i < length; i += 1) {
      slots[i] = Math.abs(i - mid);
    }
    return slots;
  }
  if (direction === 'random') {
    const indices = Array.from({ length }, (_, i) => i);
    const rand = seed !== undefined ? createSeededRandom(seed) : Math.random;
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    for (let rank = 0; rank < length; rank += 1) {
      slots[indices[rank]] = rank;
    }
    return slots;
  }
  for (let i = 0; i < length; i += 1) {
    slots[i] = i;
  }
  return slots;
}

/**
 * Extracts a numeric value along with inferred prefix, suffix, and decimal precision
 * from formatted DOM text (e.g. "$1,234.50", "98.6%", "-42").
 *
 * @param {string} rawText
 * @returns {{ value: number, decimals: number, prefix: string, suffix: string, useGrouping: boolean } | null}
 */
export function parseNumericText(rawText) {
  if (typeof rawText !== 'string') {
    return null;
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }
  const match = trimmed.match(/^([^0-9+-]*)([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(.*)$/);
  if (!match) {
    return null;
  }
  const [, prefix, numStr, suffix] = match;
  const cleaned = numStr.replace(/,/g, '');
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    return null;
  }
  const dotIndex = cleaned.indexOf('.');
  const decimals = dotIndex >= 0 ? cleaned.length - dotIndex - 1 : 0;
  const useGrouping = numStr.includes(',');
  return { value, decimals, prefix, suffix, useGrouping };
}

/** Cache of Intl.NumberFormat instances keyed by serialized config. */
const formatterCache = new Map();

function getCachedNumberFormatter(locale, intlOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(intlOptions)}`;
  let fmt = formatterCache.get(key);
  if (fmt) {
    return fmt;
  }
  fmt = new Intl.NumberFormat(locale, intlOptions);
  if (formatterCache.size >= MAX_FORMATTER_CACHE) {
    const oldestKey = formatterCache.keys().next().value;
    formatterCache.delete(oldestKey);
  }
  formatterCache.set(key, fmt);
  return fmt;
}

/**
 * Formats a numeric value using either a custom `formatter` callback or a cached
 * `Intl.NumberFormat` instance, wrapped with optional `prefix` and `suffix`.
 *
 * @param {number} value
 * @param {object} [config={}]
 * @returns {string}
 */
export function formatStatValue(value, config = {}) {
  const safeValue = normalizeZero(Number(value));
  if (!Number.isFinite(safeValue)) {
    return '';
  }

  if (typeof config.formatter === 'function') {
    return String(config.formatter(safeValue, { value: safeValue, config }));
  }

  const format = config.format ?? 'decimal';
  const intlOptions = {};

  if (format === 'currency') {
    intlOptions.style = 'currency';
    intlOptions.currency = config.currency ?? 'USD';
    if (config.currencyDisplay) {
      intlOptions.currencyDisplay = config.currencyDisplay;
    }
  } else if (format === 'percent') {
    intlOptions.style = 'percent';
  } else if (format === 'compact') {
    intlOptions.notation = 'compact';
    if (config.compactDisplay) {
      intlOptions.compactDisplay = config.compactDisplay;
    }
  } else {
    intlOptions.style = 'decimal';
  }

  if (typeof config.useGrouping === 'boolean') {
    intlOptions.useGrouping = config.useGrouping;
  }
  if (config.signDisplay) {
    intlOptions.signDisplay = config.signDisplay;
  }

  const hasExplicitMin = Number.isInteger(config.minimumFractionDigits);
  const hasExplicitMax = Number.isInteger(config.maximumFractionDigits);
  if (Number.isInteger(config.decimals) && config.decimals >= 0) {
    intlOptions.minimumFractionDigits = hasExplicitMin
      ? config.minimumFractionDigits
      : config.decimals;
    intlOptions.maximumFractionDigits = hasExplicitMax
      ? config.maximumFractionDigits
      : config.decimals;
  } else {
    if (hasExplicitMin) {
      intlOptions.minimumFractionDigits = config.minimumFractionDigits;
    }
    if (hasExplicitMax) {
      intlOptions.maximumFractionDigits = config.maximumFractionDigits;
    }
  }

  let formatted;
  if (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function') {
    formatted = getCachedNumberFormatter(config.locale, intlOptions).format(safeValue);
  } else {
    const fixed = Number.isInteger(config.decimals)
      ? safeValue.toFixed(config.decimals)
      : String(safeValue);
    formatted = fixed;
  }

  const prefix = config.prefix ?? '';
  const suffix = config.suffix ?? '';
  return `${prefix}${formatted}${suffix}`;
}

/** Reads optional `data-tf-*` attribute overrides from an element. */
function readDatasetConfig(el) {
  if (!el || !el.dataset) {
    return {};
  }
  const ds = el.dataset;
  const out = {};
  if (ds.tfTo !== undefined && ds.tfTo !== '') {
    const parsed = Number(ds.tfTo);
    if (Number.isFinite(parsed)) {
      out.to = parsed;
    }
  }
  if (ds.tfFrom !== undefined && ds.tfFrom !== '') {
    const parsed = Number(ds.tfFrom);
    if (Number.isFinite(parsed)) {
      out.from = parsed;
    }
  }
  if (ds.tfDuration !== undefined && ds.tfDuration !== '') {
    const parsed = Number(ds.tfDuration);
    if (Number.isFinite(parsed)) {
      out.duration = parsed;
    }
  }
  if (ds.tfSpeed !== undefined && ds.tfSpeed !== '') {
    const parsed = Number(ds.tfSpeed);
    if (Number.isFinite(parsed)) {
      out.speed = parsed;
    }
  }
  if (ds.tfDelay !== undefined && ds.tfDelay !== '') {
    const parsed = Number(ds.tfDelay);
    if (Number.isFinite(parsed)) {
      out.delay = parsed;
    }
  }
  if (ds.tfDecimals !== undefined && ds.tfDecimals !== '') {
    const parsed = Number.parseInt(ds.tfDecimals, 10);
    if (Number.isInteger(parsed) && parsed >= 0) {
      out.decimals = parsed;
    }
  }
  if (ds.tfFormat !== undefined) {
    out.format = ds.tfFormat;
  }
  if (ds.tfCurrency !== undefined) {
    out.currency = ds.tfCurrency;
  }
  if (ds.tfLocale !== undefined) {
    out.locale = ds.tfLocale;
  }
  if (ds.tfPrefix !== undefined) {
    out.prefix = ds.tfPrefix;
  }
  if (ds.tfSuffix !== undefined) {
    out.suffix = ds.tfSuffix;
  }
  if (ds.tfEasing !== undefined) {
    out.easing = ds.tfEasing;
  }
  if (ds.tfTrigger !== undefined) {
    out.trigger = ds.tfTrigger;
  }
  if (ds.tfReplay !== undefined) {
    out.replay = ds.tfReplay !== 'false';
  }
  if (ds.tfGrouping !== undefined) {
    out.useGrouping = ds.tfGrouping !== 'false';
  }
  return out;
}

/**
 * Single shared requestAnimationFrame scheduler across all concurrent stat animations.
 * Automatically starts when the first active job is registered and stops when idle.
 */
class StatScheduler {
  constructor() {
    this._jobs = new Set();
    this._rafId = null;
    this._usingTimeout = false;
    this._tick = this._tick.bind(this);
  }

  get size() {
    return this._jobs.size;
  }

  get isRunning() {
    return this._rafId !== null;
  }

  add(job) {
    this._jobs.add(job);
    this._ensureRunning();
  }

  remove(job) {
    this._jobs.delete(job);
    if (this._jobs.size === 0) {
      this._halt();
    }
  }

  _hasRunnableJob() {
    for (const job of this._jobs) {
      if (!job.paused) {
        return true;
      }
    }
    return false;
  }

  _ensureRunning() {
    if (this._rafId !== null || !this._hasRunnableJob()) {
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      this._usingTimeout = false;
      this._rafId = requestAnimationFrame(this._tick);
    } else {
      this._usingTimeout = true;
      this._rafId = setTimeout(() => this._tick(now()), 16);
    }
  }

  _halt() {
    if (this._rafId === null) {
      return;
    }
    if (this._usingTimeout) {
      clearTimeout(this._rafId);
    } else if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
    }
    this._rafId = null;
  }

  notifyResumed() {
    this._ensureRunning();
  }

  _tick(timestamp) {
    this._rafId = null;
    const frameTime = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : now();
    // Snapshot so jobs removing themselves or adding new jobs during tick are safe.
    const snapshot = Array.from(this._jobs);
    for (let i = 0; i < snapshot.length; i += 1) {
      const job = snapshot[i];
      if (!this._jobs.has(job) || job.paused) {
        continue;
      }
      const keepRunning = job.step(frameTime);
      if (!keepRunning) {
        this._jobs.delete(job);
      }
    }
    if (this._hasRunnableJob()) {
      this._ensureRunning();
    }
  }
}

/**
 * Pools IntersectionObserver instances by (threshold, rootMargin) so dashboards
 * with dozens or hundreds of stat tiles share a single observer.
 */
class VisibilityPool {
  constructor() {
    this._pools = new Map();
  }

  get poolCount() {
    return this._pools.size;
  }

  observe(el, options, callback) {
    if (typeof IntersectionObserver === 'undefined') {
      callback(true);
      return () => {};
    }

    const threshold = options.threshold ?? 0.1;
    const rootMargin = options.rootMargin ?? '0px';
    const key = `${threshold}|${rootMargin}`;

    let pool = this._pools.get(key);
    if (!pool) {
      const targets = new Map();
      const observer = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i += 1) {
            const entry = entries[i];
            const listeners = targets.get(entry.target);
            if (!listeners) {
              continue;
            }
            const copy = Array.from(listeners);
            for (let j = 0; j < copy.length; j += 1) {
              copy[j](entry.isIntersecting, entry);
            }
          }
        },
        { threshold, rootMargin }
      );
      pool = { observer, targets };
      this._pools.set(key, pool);
    }

    let listeners = pool.targets.get(el);
    if (!listeners) {
      listeners = new Set();
      pool.targets.set(el, listeners);
      pool.observer.observe(el);
    }
    listeners.add(callback);

    let active = true;
    return () => {
      if (!active) {
        return;
      }
      active = false;
      const currentListeners = pool.targets.get(el);
      if (currentListeners) {
        currentListeners.delete(callback);
        if (currentListeners.size === 0) {
          pool.targets.delete(el);
          pool.observer.unobserve(el);
        }
      }
      if (pool.targets.size === 0) {
        pool.observer.disconnect();
        this._pools.delete(key);
      }
    };
  }
}

const sharedScheduler = new StatScheduler();
const sharedVisibility = new VisibilityPool();
const activeElementStats = new Map();

/** Resolves effective duration in ms from duration or rate-based speed. */
function resolveDuration(from, to, config) {
  if (typeof config.duration === 'number' && Number.isFinite(config.duration)) {
    return Math.max(0, config.duration);
  }
  if (typeof config.speed === 'number' && Number.isFinite(config.speed) && config.speed > 0) {
    const rawMs = (Math.abs(to - from) / config.speed) * 1000;
    const minD = typeof config.minDuration === 'number' ? Math.max(0, config.minDuration) : 0;
    const maxD =
      typeof config.maxDuration === 'number' ? Math.max(minD, config.maxDuration) : Infinity;
    return Math.min(maxD, Math.max(minD, rawMs));
  }
  return DEFAULT_DURATION;
}

/**
 * Stateful numerical animation controller bound to a single DOM element.
 */
export class TypeFlowStat {
  /**
   * @param {Element | string} target
   * @param {object} [config={}]
   */
  constructor(target, config = {}) {
    const el = resolveElement(target);
    if (!el) {
      throw new Error('TypeFlowStats: target element not found.');
    }

    // Stop any previous TypeFlow or TypeFlowStat animation on this element.
    stopPageTypeFlow(el);
    const existing = activeElementStats.get(el);
    if (existing && existing !== this) {
      existing.stop();
    }

    this.el = el;
    const datasetConfig = readDatasetConfig(el);
    const parsed = parseNumericText(el.textContent ?? '');

    const merged = {
      ...datasetConfig,
      ...config,
    };

    // Infer formatting & target value from DOM text when not explicitly provided.
    if (merged.to === undefined && merged.value !== undefined) {
      merged.to = merged.value;
    }
    if (parsed) {
      if (merged.to === undefined) {
        merged.to = parsed.value;
      }
      if (
        merged.decimals === undefined &&
        merged.minimumFractionDigits === undefined &&
        merged.maximumFractionDigits === undefined &&
        parsed.decimals > 0
      ) {
        merged.decimals = parsed.decimals;
      }
      if (merged.prefix === undefined && parsed.prefix && merged.format !== 'currency') {
        merged.prefix = parsed.prefix;
      }
      if (merged.suffix === undefined && parsed.suffix && merged.format !== 'percent') {
        merged.suffix = parsed.suffix;
      }
      if (merged.useGrouping === undefined && parsed.useGrouping) {
        merged.useGrouping = true;
      }
    }

    const initialFrom =
      merged.from !== undefined && Number.isFinite(Number(merged.from)) ? Number(merged.from) : 0;
    const initialTo =
      merged.to !== undefined && Number.isFinite(Number(merged.to)) ? Number(merged.to) : initialFrom;

    this.config = {
      easing: 'easeOutCubic',
      delay: 0,
      trigger: 'immediate',
      replay: false,
      offscreen: 'continue',
      threshold: 0.1,
      rootMargin: '0px',
      updateStrategy: 'interrupt',
      maxQueue: 1,
      respectReducedMotion: true,
      autoStart: true,
      ...merged,
      from: initialFrom,
      to: initialTo,
    };

    this._initialFrom = initialFrom;
    this._currentValue = initialFrom;
    this._targetValue = initialTo;
    this._lastRenderedText = null;
    this._activeJob = null;
    this._delayTimeout = null;
    this._activeResolve = null;
    this._activePromise = null;
    this._queue = [];
    this._unobserve = null;
    this._hasTriggeredOnce = false;
    this._isDestroyed = false;

    activeElementStats.set(el, this);

    if (this.config.trigger === 'visible' || this.config.trigger === 'visible-once') {
      if (this.config.renderInitial !== false) {
        this._writeValue(this._initialFrom, this.config);
      }
      this._attachVisibility();
    } else if (this.config.trigger === 'immediate' && this.config.autoStart !== false) {
      this._activePromise = this.start().promise;
    } else if (this.config.renderInitial === true) {
      this._writeValue(this._initialFrom, this.config);
    }
  }

  get currentValue() {
    return this._currentValue;
  }

  get targetValue() {
    return this._targetValue;
  }

  get formattedValue() {
    return this._lastRenderedText ?? this.el.textContent ?? '';
  }

  get isAnimating() {
    return this._activeJob !== null || this._delayTimeout !== null;
  }

  get isPaused() {
    return Boolean(this._activeJob?.paused);
  }

  get isDestroyed() {
    return this._isDestroyed;
  }

  /**
   * Starts animating from `from` to `to` (with optional per-run config overrides).
   * @param {object} [overrides={}]
   * @returns {{ stop: () => void, promise: Promise<{ completed: boolean, value: number, text: string }> }}
   */
  start(overrides = {}) {
    if (this._isDestroyed) {
      return {
        stop: () => {},
        promise: Promise.resolve({
          completed: false,
          value: this._currentValue,
          text: this.formattedValue,
        }),
      };
    }

    const runConfig = { ...this.config, ...overrides };
    const from =
      overrides.from !== undefined && Number.isFinite(Number(overrides.from))
        ? Number(overrides.from)
        : this.config.from;
    const to =
      overrides.to !== undefined && Number.isFinite(Number(overrides.to))
        ? Number(overrides.to)
        : this._targetValue;

    return this._runTransition(from, to, runConfig);
  }

  /**
   * Replays the animation from its initial `from` value to its current `targetValue`.
   * @param {object} [overrides={}]
   */
  replay(overrides = {}) {
    return this.start({ ...overrides, from: this._initialFrom, to: this._targetValue });
  }

  /**
   * Live update: transitions smoothly from the currently displayed value to `nextValue`.
   *
   * @param {number} nextValue
   * @param {object} [overrides={}]
   * @returns {{ stop: () => void, promise: Promise<{ completed: boolean, value: number, text: string }> }}
   */
  update(nextValue, overrides = {}) {
    if (this._isDestroyed) {
      return {
        stop: () => {},
        promise: Promise.resolve({
          completed: false,
          value: this._currentValue,
          text: this.formattedValue,
        }),
      };
    }

    const numericNext = Number(nextValue);
    if (!Number.isFinite(numericNext)) {
      throw new TypeError('TypeFlowStats: update value must be a finite number.');
    }

    const runConfig = { ...this.config, ...overrides, to: numericNext };
    const strategy = runConfig.updateStrategy ?? 'interrupt';
    const force = Boolean(overrides.force);

    // Duplicate value guard.
    if (!force && !this.isAnimating && numericNext === this._targetValue && this._lastRenderedText !== null) {
      return {
        stop: () => {},
        promise: Promise.resolve({
          completed: true,
          value: this._currentValue,
          text: this.formattedValue,
        }),
      };
    }

    if (strategy === 'instant') {
      this._queue.length = 0;
      return this._runTransition(numericNext, numericNext, { ...runConfig, duration: 0, delay: 0 });
    }

    if (strategy === 'queue' && this.isAnimating) {
      const maxQueue = Math.max(1, Number.isFinite(runConfig.maxQueue) ? Math.floor(runConfig.maxQueue) : 1);
      // Bounded queue: drop oldest queued updates beyond maxQueue so rapid telemetry never leaks.
      while (this._queue.length >= maxQueue) {
        const dropped = this._queue.shift();
        dropped?.resolve({
          completed: false,
          value: this._currentValue,
          text: this.formattedValue,
        });
      }

      let resolveQueued = null;
      const promise = new Promise((resolve) => {
        resolveQueued = resolve;
      });
      const entry = {
        to: numericNext,
        config: runConfig,
        resolve: resolveQueued,
        cancelled: false,
      };
      this._queue.push(entry);

      return {
        stop: () => {
          entry.cancelled = true;
          const idx = this._queue.indexOf(entry);
          if (idx >= 0) {
            this._queue.splice(idx, 1);
            entry.resolve({
              completed: false,
              value: this._currentValue,
              text: this.formattedValue,
            });
          } else {
            this.stop();
          }
        },
        promise,
      };
    }

    // Default strategy: 'interrupt' — smoothly retarget from current mid-flight value.
    this._queue.length = 0;
    return this._runTransition(this._currentValue, numericNext, {
      ...runConfig,
      delay: overrides.delay ?? 0,
    });
  }

  /** Pauses an in-flight animation without settling its promise. */
  pause() {
    if (this._activeJob && !this._activeJob.paused) {
      this._activeJob.paused = true;
      this._activeJob.pausedAt = now();
    }
    return this;
  }

  /** Resumes a paused animation from where it left off. */
  resume() {
    if (this._activeJob && this._activeJob.paused) {
      const pauseDelta = now() - this._activeJob.pausedAt;
      this._activeJob.startTime += pauseDelta;
      this._activeJob.paused = false;
      this._activeJob.pausedAt = 0;
      sharedScheduler.notifyResumed();
    }
    return this;
  }

  /** Stops the active animation and clears any queued updates. */
  stop() {
    this._clearQueue();
    this._cancelActive(false);
    return this;
  }

  /** Stops animation, disconnects visibility observers, and releases references. */
  destroy() {
    if (this._isDestroyed) {
      return this;
    }
    this._isDestroyed = true;
    this.stop();
    if (this._unobserve) {
      this._unobserve();
      this._unobserve = null;
    }
    if (activeElementStats.get(this.el) === this) {
      activeElementStats.delete(this.el);
    }
    return this;
  }

  _attachVisibility() {
    if (this._unobserve) {
      this._unobserve();
    }
    this._unobserve = sharedVisibility.observe(
      this.el,
      { threshold: this.config.threshold, rootMargin: this.config.rootMargin },
      (isIntersecting) => {
        if (this._isDestroyed) {
          return;
        }
        if (isIntersecting) {
          if (this.isPaused) {
            this.resume();
            return;
          }
          if (!this._hasTriggeredOnce) {
            this._hasTriggeredOnce = true;
            if (this.config.trigger === 'visible-once' && this._unobserve) {
              this._unobserve();
              this._unobserve = null;
            }
            this.start();
          } else if (this.config.trigger === 'visible' && this.config.replay) {
            this.replay();
          }
        } else if (this.isAnimating) {
          if (this.config.offscreen === 'pause') {
            this.pause();
          } else if (this.config.offscreen === 'complete') {
            this._completeImmediately();
          }
        }
      }
    );
  }

  _clearQueue() {
    while (this._queue.length > 0) {
      const entry = this._queue.shift();
      entry.resolve({
        completed: false,
        value: this._currentValue,
        text: this.formattedValue,
      });
    }
  }

  _cancelActive(completed) {
    if (this._delayTimeout !== null) {
      clearTimeout(this._delayTimeout);
      this._delayTimeout = null;
    }
    if (this._activeJob !== null) {
      sharedScheduler.remove(this._activeJob);
      this._activeJob = null;
    }
    const resolveFn = this._activeResolve;
    const activeConfig = this._activeConfig;
    this._activeResolve = null;
    this._activeConfig = null;
    if (resolveFn) {
      if (!completed) {
        activeConfig?.onInterrupt?.(this._currentValue, this.formattedValue);
      }
      resolveFn({
        completed,
        value: this._currentValue,
        text: this.formattedValue,
      });
    }
  }

  _completeImmediately() {
    if (!this._activeJob && this._delayTimeout === null) {
      return;
    }
    const cfg = this._activeConfig ?? this.config;
    const finalText = this._writeValue(this._targetValue, cfg);
    this._applyAriaCompletion(cfg, finalText);
    const resolveFn = this._activeResolve;
    if (this._delayTimeout !== null) {
      clearTimeout(this._delayTimeout);
      this._delayTimeout = null;
    }
    if (this._activeJob !== null) {
      sharedScheduler.remove(this._activeJob);
      this._activeJob = null;
    }
    this._activeResolve = null;
    this._activeConfig = null;
    cfg.onUpdate?.(this._targetValue, finalText, 1);
    cfg.onComplete?.(this._targetValue, finalText);
    resolveFn?.({ completed: true, value: this._targetValue, text: finalText });
    this._drainQueue();
  }

  _writeValue(value, config) {
    this._currentValue = normalizeZero(value);
    const formatted = formatStatValue(this._currentValue, config);
    // Deduplicate DOM mutations: only write when formatted string actually changed.
    if (formatted !== this._lastRenderedText) {
      this._lastRenderedText = formatted;
      this.el.textContent = formatted;
    }
    return formatted;
  }

  _applyAriaStart(config) {
    // Never set aria-live during rapid frame updates to prevent screen-reader flooding.
    if (config.ariaLive && config.ariaLive !== 'off') {
      this._prevAriaLive = this.el.getAttribute('aria-live');
      this.el.setAttribute('aria-live', 'off');
    }
  }

  _applyAriaCompletion(config) {
    if (config.ariaLive && config.ariaLive !== 'off') {
      this.el.setAttribute('aria-live', config.ariaLive);
    }
  }

  _runTransition(from, to, config) {
    // Cancel any currently active transition cleanly before starting the new one.
    this._cancelActive(false);

    this._targetValue = to;
    this._activeConfig = config;

    let resolveFn = null;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    this._activeResolve = resolveFn;

    const controller = {
      stop: () => this.stop(),
      promise,
    };

    const duration = resolveDuration(from, to, config);
    const delay = Math.max(0, Number(config.delay) || 0);
    const reduced = config.respectReducedMotion !== false && prefersReducedMotion();

    if (reduced || duration <= 0 || from === to) {
      this._applyAriaStart(config);
      config.onStart?.(from, to);
      const finalText = this._writeValue(to, config);
      this._applyAriaCompletion(config, finalText);
      config.onUpdate?.(this._currentValue, finalText, 1);
      config.onComplete?.(this._currentValue, finalText);
      this._activeResolve = null;
      this._activeConfig = null;
      resolveFn({ completed: true, value: this._currentValue, text: finalText });
      this._drainQueue();
      return controller;
    }

    const easingFn = resolveEasing(config.easing);

    const begin = () => {
      this._delayTimeout = null;
      if (this._isDestroyed || this._activeResolve !== resolveFn) {
        return;
      }

      this._applyAriaStart(config);
      config.onStart?.(from, to);
      const startText = this._writeValue(from, config);
      config.onUpdate?.(this._currentValue, startText, 0);

      const job = {
        startTime: now(),
        paused: false,
        pausedAt: 0,
        step: (frameTime) => {
          if (this._isDestroyed || this._activeJob !== job) {
            return false;
          }
          const elapsed = Math.max(0, frameTime - job.startTime);
          const rawProgress = Math.min(1, elapsed / duration);
          const eased = rawProgress >= 1 ? 1 : easingFn(rawProgress);
          const nextVal = rawProgress >= 1 ? to : from + (to - from) * eased;
          const text = this._writeValue(nextVal, config);
          config.onUpdate?.(this._currentValue, text, rawProgress);

          if (rawProgress >= 1) {
            this._activeJob = null;
            this._activeResolve = null;
            this._activeConfig = null;
            this._applyAriaCompletion(config, text);
            config.onComplete?.(this._currentValue, text);
            resolveFn({ completed: true, value: this._currentValue, text });
            this._drainQueue();
            return false;
          }
          return true;
        },
      };

      this._activeJob = job;
      sharedScheduler.add(job);
    };

    if (delay > 0) {
      // Ensure starting value is rendered while waiting for delay.
      this._writeValue(from, config);
      this._delayTimeout = setTimeout(begin, delay);
    } else {
      begin();
    }

    return controller;
  }

  _drainQueue() {
    if (this._isDestroyed || this._queue.length === 0) {
      return;
    }
    const next = this._queue.shift();
    if (!next || next.cancelled) {
      this._drainQueue();
      return;
    }
    const ctrl = this._runTransition(this._currentValue, next.to, {
      ...next.config,
      delay: next.config.delay ?? 0,
    });
    ctrl.promise.then(next.resolve);
  }
}

/** Resolves group target elements from a container + selector, selector, or iterable. */
function resolveGroupElements(containerOrTargets, selector) {
  let root = null;
  let elements = [];

  if (typeof containerOrTargets === 'string') {
    if (typeof document === 'undefined') {
      return { root: null, elements: [] };
    }
    if (selector) {
      root = document.querySelector(containerOrTargets);
      elements = root ? Array.from(root.querySelectorAll(selector)) : [];
    } else {
      const matched = Array.from(document.querySelectorAll(containerOrTargets));
      if (matched.length === 1) {
        const inner = Array.from(matched[0].querySelectorAll('[data-tf-stat]'));
        if (inner.length > 0) {
          root = matched[0];
          elements = inner;
        } else {
          elements = matched;
        }
      } else {
        elements = matched;
      }
    }
  } else if (containerOrTargets && containerOrTargets.nodeType === 1) {
    root = containerOrTargets;
    const query = selector || '[data-tf-stat]';
    elements = Array.from(root.querySelectorAll(query));
  } else if (containerOrTargets && typeof containerOrTargets[Symbol.iterator] === 'function') {
    elements = Array.from(containerOrTargets)
      .map((item) => resolveElement(item))
      .filter(Boolean);
  }

  return { root, elements };
}

/**
 * Orchestrates multiple statistical elements collectively with shared configuration,
 * per-element overrides, visibility triggers, and simultaneous/staggered/sequential modes.
 */
class TypeFlowStatGroup {
  constructor(containerOrTargets, config = {}) {
    const {
      selector,
      mode = 'staggered',
      stagger = DEFAULT_STAGGER,
      staggerDirection = 'forward',
      staggerSeed,
      trigger = 'immediate',
      replay = false,
      threshold = 0.1,
      rootMargin = '0px',
      values,
      itemConfig,
      ...sharedConfig
    } = config;

    const { root, elements } = resolveGroupElements(containerOrTargets, selector);
    this.root = root;
    this.mode = mode;
    this.stagger = Math.max(0, Number(stagger) || 0);
    this.staggerDirection = staggerDirection;
    this.staggerSeed = staggerSeed;
    this.trigger = trigger;
    this.replayOnVisible = Boolean(replay);
    this.threshold = threshold;
    this.rootMargin = rootMargin;

    this._destroyed = false;
    this._stopped = false;
    this._hasTriggeredOnce = false;
    this._unobserve = null;

    this.items = elements.map((el, index) => {
      const perItem = typeof itemConfig === 'function' ? itemConfig(el, index) || {} : {};
      const itemValue =
        Array.isArray(values) && values[index] !== undefined ? values[index] : undefined;
      return new TypeFlowStat(el, {
        ...sharedConfig,
        ...perItem,
        ...(itemValue !== undefined ? { to: itemValue } : {}),
        trigger: 'manual',
        autoStart: false,
        renderInitial: trigger === 'visible' || trigger === 'visible-once',
      });
    });

    this.promise = Promise.resolve({ completed: true, results: [] });

    if (this.items.length > 0) {
      if (this.trigger === 'visible' || this.trigger === 'visible-once') {
        this._attachVisibility();
      } else if (this.trigger === 'immediate') {
        this.promise = this.start().promise;
      }
    }
  }

  _attachVisibility() {
    const observeTarget = this.root || this.items[0]?.el;
    if (!observeTarget) {
      return;
    }
    this._unobserve = sharedVisibility.observe(
      observeTarget,
      { threshold: this.threshold, rootMargin: this.rootMargin },
      (isIntersecting) => {
        if (this._destroyed) {
          return;
        }
        if (isIntersecting) {
          if (!this._hasTriggeredOnce) {
            this._hasTriggeredOnce = true;
            if (this.trigger === 'visible-once' && this._unobserve) {
              this._unobserve();
              this._unobserve = null;
            }
            this.promise = this.start().promise;
          } else if (this.trigger === 'visible' && this.replayOnVisible) {
            this.promise = this.replay().promise;
          }
        } else if (this.items.some((item) => item.isAnimating)) {
          this.items.forEach((item) => {
            if (item.config.offscreen === 'pause') {
              item.pause();
            } else if (item.config.offscreen === 'complete') {
              item._completeImmediately();
            }
          });
        }
      }
    );
  }

  start(overrides = {}) {
    if (this._destroyed || this.items.length === 0) {
      return {
        stop: () => {},
        promise: Promise.resolve({ completed: !this._destroyed, results: [] }),
      };
    }

    this._stopped = false;
    const baseDelay = Math.max(0, Number(overrides.delay ?? 0) || 0);

    if (this.mode === 'sequential') {
      const order = computeStaggerOrder(this.items.length, this.staggerDirection, this.staggerSeed);
      const sortedIndices = this.items
        .map((_, idx) => idx)
        .sort((a, b) => order[a] - order[b]);

      const promise = (async () => {
        const results = new Array(this.items.length);
        let allCompleted = true;
        for (let i = 0; i < sortedIndices.length; i += 1) {
          if (this._stopped || this._destroyed) {
            allCompleted = false;
            break;
          }
          const idx = sortedIndices[i];
          const item = this.items[idx];
          const delay = (i === 0 ? baseDelay : 0) + (item.config.delay ?? 0);
          const res = await item.start({ ...overrides, delay }).promise;
          results[idx] = res;
          if (!res.completed) {
            allCompleted = false;
            break;
          }
        }
        return { completed: !this._stopped && allCompleted, results };
      })();

      this.promise = promise;
      return { stop: () => this.stop(), promise };
    }

    // 'simultaneous' or 'staggered'
    const slots =
      this.mode === 'staggered'
        ? computeStaggerOrder(this.items.length, this.staggerDirection, this.staggerSeed)
        : this.items.map(() => 0);

    const promises = this.items.map((item, idx) => {
      const itemDelay = baseDelay + (item.config.delay ?? 0) + slots[idx] * this.stagger;
      return item.start({ ...overrides, delay: itemDelay }).promise;
    });

    const promise = Promise.all(promises).then((results) => ({
      completed: !this._stopped && results.every((r) => r.completed),
      results,
    }));

    this.promise = promise;
    return { stop: () => this.stop(), promise };
  }

  replay(overrides = {}) {
    if (this._destroyed || this.items.length === 0) {
      return {
        stop: () => {},
        promise: Promise.resolve({ completed: !this._destroyed, results: [] }),
      };
    }
    return this.start({ ...overrides, from: undefined });
  }

  /**
   * Updates all items in the group with an array of new values (or a resolver function).
   * @param {number[] | ((item: TypeFlowStat, index: number) => number)} nextValues
   * @param {object} [overrides={}]
   */
  update(nextValues, overrides = {}) {
    if (this._destroyed || this.items.length === 0) {
      return {
        stop: () => {},
        promise: Promise.resolve({ completed: !this._destroyed, results: [] }),
      };
    }

    const promises = this.items.map((item, idx) => {
      const val = typeof nextValues === 'function' ? nextValues(item, idx) : nextValues?.[idx];
      if (val === undefined || val === null) {
        return Promise.resolve({
          completed: true,
          value: item.currentValue,
          text: item.formattedValue,
        });
      }
      return item.update(val, overrides).promise;
    });

    const promise = Promise.all(promises).then((results) => ({
      completed: !this._stopped && results.every((r) => r.completed),
      results,
    }));

    this.promise = promise;
    return { stop: () => this.stop(), promise };
  }

  stop() {
    this._stopped = true;
    this.items.forEach((item) => item.stop());
    return this;
  }

  destroy() {
    if (this._destroyed) {
      return this;
    }
    this._destroyed = true;
    this.stop();
    if (this._unobserve) {
      this._unobserve();
      this._unobserve = null;
    }
    this.items.forEach((item) => item.destroy());
    return this;
  }
}

/**
 * Factory shortcut for `new TypeFlowStat(target, config)`.
 *
 * @param {Element | string} target
 * @param {object} [config]
 * @returns {TypeFlowStat}
 */
export function Stat(target, config) {
  return new TypeFlowStat(target, config);
}

/**
 * Main TypeFlowStats facade mirroring TypeFlowEngine conventions.
 */
export const TypeFlowStats = {
  /**
   * One-shot numerical animation from `config.from` (default 0) to `to`.
   *
   * @param {Element | string} target
   * @param {number} to
   * @param {object} [config={}]
   * @returns {{ stop: () => void, promise: Promise<{ completed: boolean, value: number, text: string }>, stat: TypeFlowStat }}
   */
  animate(target, to, config = {}) {
    if (config.trigger === 'visible' || config.trigger === 'visible-once') {
      let settled = false;
      let resolvePending = null;
      const promise = new Promise((resolve) => {
        resolvePending = resolve;
      });
      const finish = (completed, value, text) => {
        if (settled) {
          return;
        }
        settled = true;
        resolvePending({ completed, value, text });
      };
      const userOnComplete = config.onComplete;
      const userOnInterrupt = config.onInterrupt;
      const stat = new TypeFlowStat(target, {
        ...config,
        to,
        onComplete: (value, text) => {
          userOnComplete?.(value, text);
          finish(true, value, text);
        },
        onInterrupt: (value, text) => {
          userOnInterrupt?.(value, text);
          finish(false, value, text);
        },
      });
      return {
        stop: () => {
          stat.stop();
          finish(false, stat.currentValue, stat.formattedValue);
        },
        promise,
        stat,
      };
    }
    const stat = new TypeFlowStat(target, {
      ...config,
      to,
      autoStart: false,
    });
    const ctrl = stat.start();
    return {
      stop: ctrl.stop,
      promise: ctrl.promise,
      stat,
    };
  },

  /** Creates a stateful `TypeFlowStat` instance. */
  create(target, config = {}) {
    return new TypeFlowStat(target, config);
  },

  /** Orchestrates a group of stat elements. */
  group(containerOrTargets, config = {}) {
    return new TypeFlowStatGroup(containerOrTargets, config);
  },

  /** Stops the active stat animation on `target`, if any. */
  stop(target) {
    const el = resolveElement(target);
    if (!el) {
      return;
    }
    const stat = activeElementStats.get(el);
    if (stat) {
      stat.stop();
    }
  },

  /** Stops all active stat animations. */
  stopAll() {
    for (const stat of Array.from(activeElementStats.values())) {
      stat.stop();
    }
  },

  /** Destroys all tracked stat instances and clears pools. */
  destroyAll() {
    for (const stat of Array.from(activeElementStats.values())) {
      stat.destroy();
    }
  },

  /** Returns true if `target` currently has an active stat animation. */
  isAnimating(target) {
    const el = resolveElement(target);
    if (!el) {
      return false;
    }
    return Boolean(activeElementStats.get(el)?.isAnimating);
  },

  /** Returns the number of currently active scheduled animation jobs. */
  getActiveCount() {
    return sharedScheduler.size;
  },

  /** Returns the number of active pooled IntersectionObservers. */
  getObserverPoolCount() {
    return sharedVisibility.poolCount;
  },

  parseNumericText,
  formatValue: formatStatValue,
  EASINGS,
};

/**
 * Optionally installs `engine.stat`, `engine.statGroup`, and (if `sequenceHelpers` is passed)
 * `seq.stat` onto caller-provided TypeFlow core objects without modifying core bundles.
 *
 * @param {object} engine
 * @param {object} [sequenceHelpers]
 * @returns {object}
 */
export function installStats(engine, sequenceHelpers) {
  if (!engine || typeof engine !== 'object') {
    throw new TypeError('TypeFlowStats: a TypeFlow engine instance is required.');
  }
  Object.defineProperty(engine, 'stat', {
    configurable: true,
    value: (target, to, config) => TypeFlowStats.animate(target, to, config),
  });
  Object.defineProperty(engine, 'statGroup', {
    configurable: true,
    value: (containerOrTargets, config) => TypeFlowStats.group(containerOrTargets, config),
  });
  if (sequenceHelpers && typeof sequenceHelpers === 'object') {
    Object.defineProperty(sequenceHelpers, 'stat', {
      configurable: true,
      value: (target, to, config) => ({
        kind: 'call',
        fn: async () => {
          await TypeFlowStats.animate(target, to, config).promise;
        },
      }),
    });
  }
  return engine;
}

export default TypeFlowStats;

if (typeof window !== 'undefined') {
  window.TypeFlowStats = TypeFlowStats;
  window.TypeFlowStat = TypeFlowStat;
  window.Stat = Stat;
}
