/**
 * TypeFlow Stats — Statistical & Numerical Animations extension.
 *
 * Provides performant, presentation-agnostic, in-place numerical interpolation
 * with native `Intl.NumberFormat` localization, shared `requestAnimationFrame`
 * scheduling, pooled `IntersectionObserver` triggers, live dashboard updates,
 * and group orchestration.
 *
 * @module
 */

/** Built-in easing preset names supported by `TypeFlowStats`. */
export type StatEasingName =
  | 'linear'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInOutQuad'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeOutQuart'
  | 'easeOutExpo';

/** Custom easing function mapping normalized progress `t` in `[0, 1]` to eased progress. */
export type StatEasingFn = (t: number) => number;

/** Easing preset name or custom easing callback. */
export type StatEasing = StatEasingName | StatEasingFn;

/** Built-in `Intl.NumberFormat` display style presets. */
export type StatFormatStyle = 'decimal' | 'currency' | 'percent' | 'compact';

/** Lifecycle trigger determining when a stat animation begins. */
export type StatTrigger = 'immediate' | 'visible' | 'visible-once' | 'manual';

/** Behavior when an actively animating stat element scrolls out of the viewport. */
export type StatOffscreenPolicy = 'continue' | 'pause' | 'complete';

/** Strategy applied when `update()` is called while a stat animation is already in flight. */
export type StatUpdateStrategy = 'interrupt' | 'queue' | 'instant';

/** Execution mode for `TypeFlowStats.group()` orchestration. */
export type StatGroupMode = 'simultaneous' | 'sequential' | 'staggered';

/** Ordering strategy for staggered and sequential group execution. */
export type StatStaggerDirection = 'forward' | 'reverse' | 'center' | 'random';

/** Number formatting and localization options for statistical values. */
export interface StatFormatConfig {
  /** Number format style via native `Intl.NumberFormat`. Default: `'decimal'`. */
  format?: StatFormatStyle;
  /** BCP 47 locale string (e.g. `'en-US'`, `'de-DE'`). Defaults to runtime locale. */
  locale?: string;
  /** ISO 4217 currency code when `format` is `'currency'`. Default: `'USD'`. */
  currency?: string;
  /** Currency display style (`'symbol' | 'narrowSymbol' | 'code' | 'name'`). */
  currencyDisplay?: 'symbol' | 'narrowSymbol' | 'code' | 'name';
  /** Compact notation display (`'short' | 'long'`) when `format` is `'compact'`. */
  compactDisplay?: 'short' | 'long';
  /** Fixed decimal places (sets both `minimumFractionDigits` and `maximumFractionDigits`). */
  decimals?: number;
  /** Minimum fraction digits passed to `Intl.NumberFormat`. */
  minimumFractionDigits?: number;
  /** Maximum fraction digits passed to `Intl.NumberFormat`. */
  maximumFractionDigits?: number;
  /** Whether to include locale thousands separators. Default: `true` (or inferred from DOM). */
  useGrouping?: boolean;
  /** Sign display strategy (`'auto' | 'never' | 'always' | 'exceptZero' | 'negative'`). */
  signDisplay?: 'auto' | 'never' | 'always' | 'exceptZero' | 'negative';
  /** Literal string prepended to the formatted number. */
  prefix?: string;
  /** Literal string appended to the formatted number. */
  suffix?: string;
  /** Custom formatting callback. Overrides `Intl.NumberFormat` when provided. */
  formatter?: (value: number, context: { value: number; config: StatFormatConfig }) => string;
}

/** Configuration options for a single `TypeFlowStat` animation instance. */
export interface TypeFlowStatConfig extends StatFormatConfig {
  /** Starting numeric value. Default: `0`. */
  from?: number;
  /** Target numeric value. If omitted, inferred from target element's `textContent` or `data-tf-to`. */
  to?: number;
  /** Alias for `to`. */
  value?: number;
  /** Animation duration in milliseconds. Default: `800`. */
  duration?: number;
  /** Rate-based speed in numeric units per second (used when `duration` is not set). */
  speed?: number;
  /** Minimum duration in ms when computing duration from `speed`. */
  minDuration?: number;
  /** Maximum duration in ms when computing duration from `speed`. */
  maxDuration?: number;
  /** Easing preset name or custom `(t: number) => number` function. Default: `'easeOutCubic'`. */
  easing?: StatEasing;
  /** Delay before starting the animation in milliseconds. Default: `0`. */
  delay?: number;
  /** When the animation should trigger. Default: `'immediate'`. */
  trigger?: StatTrigger;
  /** Replay animation on subsequent viewport re-entries when trigger is `'visible'`. Default: `false`. */
  replay?: boolean;
  /** Behavior when element leaves viewport mid-animation. Default: `'continue'`. */
  offscreen?: StatOffscreenPolicy;
  /** `IntersectionObserver` threshold. Default: `0.1`. */
  threshold?: number | number[];
  /** `IntersectionObserver` rootMargin. Default: `'0px'`. */
  rootMargin?: string;
  /** Behavior when `update()` is called during an active animation. Default: `'interrupt'`. */
  updateStrategy?: StatUpdateStrategy;
  /** Maximum pending updates when `updateStrategy` is `'queue'`. Default: `1`. */
  maxQueue?: number;
  /** Immediately render final value when user prefers reduced motion. Default: `true`. */
  respectReducedMotion?: boolean;
  /** `aria-live` politeness applied only on completion (never mid-frame). */
  ariaLive?: 'off' | 'polite' | 'assertive';
  /** Automatically start when trigger is `'immediate'`. Default: `true`. */
  autoStart?: boolean;
  /** Render the initial `from` value immediately before trigger fires. */
  renderInitial?: boolean;
  /** Invoked when a transition starts. */
  onStart?: (from: number, to: number) => void;
  /** Invoked on each animation tick with the interpolated value, formatted text, and progress. */
  onUpdate?: (value: number, text: string, progress: number) => void;
  /** Invoked when the transition reaches its target value. */
  onComplete?: (value: number, text: string) => void;
  /** Invoked when the transition is interrupted before reaching its target value. */
  onInterrupt?: (value: number, text: string) => void;
}

/** Settlement payload resolved by a `TypeFlowStatController` promise. */
export interface TypeFlowStatResult {
  /** `true` if the animation completed naturally, `false` if interrupted. */
  completed: boolean;
  /** Final numeric value when settled. */
  value: number;
  /** Final formatted text rendered into the element. */
  text: string;
}

/** Handle returned by `TypeFlowStat` transition methods for cancellation and awaiting settlement. */
export interface TypeFlowStatController {
  /** Stops the active animation immediately. */
  stop: () => void;
  /** Resolves with the settlement result when finished or interrupted. */
  promise: Promise<TypeFlowStatResult>;
}

/** Controller returned by `TypeFlowStats.animate()`, exposing the underlying `TypeFlowStat` instance. */
export interface TypeFlowStatAnimateController extends TypeFlowStatController {
  /** Underlying stateful `TypeFlowStat` controller bound to the target element. */
  stat: TypeFlowStat;
}

/** Configuration options for orchestrating multiple stat elements via `TypeFlowStats.group()`. */
export interface TypeFlowStatGroupConfig extends TypeFlowStatConfig {
  /** Child selector queried inside the container element. Default: `'[data-tf-stat]'`. */
  selector?: string;
  /** Orchestration mode. Default: `'staggered'`. */
  mode?: StatGroupMode;
  /** Offset delay in ms between items in `'staggered'` mode. Default: `100`. */
  stagger?: number;
  /** Ordering for staggered and sequential modes. Default: `'forward'`. */
  staggerDirection?: StatStaggerDirection;
  /** Optional seed for deterministic `'random'` stagger order. */
  staggerSeed?: string | number;
  /** Optional array of target values mapped by index to matched elements. */
  values?: number[];
  /** Optional per-element configuration resolver. */
  itemConfig?: (el: Element, index: number) => Partial<TypeFlowStatConfig> | undefined;
}

/** Aggregate settlement result resolved by a `TypeFlowStatGroupController`. */
export interface TypeFlowStatGroupResult {
  /** `true` if every item in the group completed without interruption. */
  completed: boolean;
  /** Individual settlement results corresponding to each item in the group. */
  results: TypeFlowStatResult[];
}

/** Controller returned by `TypeFlowStats.group()` for collective playback and live updates. */
export interface TypeFlowStatGroupController {
  /** Child `TypeFlowStat` instances managed by this group. */
  readonly items: TypeFlowStat[];
  /** Container element observed for group visibility triggers, if applicable. */
  readonly root: Element | null;
  /** Promise for the most recently triggered group run. */
  promise: Promise<TypeFlowStatGroupResult>;
  /** Starts all items according to the configured group orchestration mode. */
  start: (overrides?: Partial<TypeFlowStatConfig>) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  /** Replays all items in the group from their initial values. */
  replay: (overrides?: Partial<TypeFlowStatConfig>) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  /** Smoothly updates all items in the group to new target values. */
  update: (
    nextValues: number[] | ((item: TypeFlowStat, index: number) => number | undefined | null),
    overrides?: Partial<TypeFlowStatConfig>
  ) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  /** Stops all active animations within the group. */
  stop: () => TypeFlowStatGroupController;
  /** Stops all animations, disconnects observers, and destroys every child item. */
  destroy: () => TypeFlowStatGroupController;
}

/** Parsed numeric components inferred from formatted DOM text by `parseNumericText()`. */
export interface ParsedNumericText {
  /** Extracted finite numeric value. */
  value: number;
  /** Number of decimal digits detected in the source string. */
  decimals: number;
  /** Leading non-numeric prefix (e.g. `'$'`). */
  prefix: string;
  /** Trailing non-numeric suffix (e.g. `'%'`, `' ms'`). */
  suffix: string;
  /** Whether thousands separators were detected in the source string. */
  useGrouping: boolean;
}

/** Frozen map of built-in easing functions keyed by `StatEasingName`. */
export declare const EASINGS: Readonly<Record<StatEasingName, StatEasingFn>>;

/** Extracts a numeric value, decimal precision, prefix, suffix, and grouping flag from formatted text. */
export declare function parseNumericText(rawText: string): ParsedNumericText | null;

/** Formats a numeric value using cached `Intl.NumberFormat` options or a custom `formatter` callback. */
export declare function formatStatValue(value: number, config?: StatFormatConfig): string;

/** Stateful numerical animation controller bound to a single DOM element. */
export declare class TypeFlowStat {
  /** Target DOM element updated in place. */
  readonly el: Element;
  /** Resolved configuration for this stat instance. */
  readonly config: TypeFlowStatConfig;
  /** Currently displayed interpolated numeric value. */
  readonly currentValue: number;
  /** Destination numeric value of the active or most recent transition. */
  readonly targetValue: number;
  /** Most recently rendered formatted string. */
  readonly formattedValue: string;
  /** `true` while an animation frame job or start delay is active. */
  readonly isAnimating: boolean;
  /** `true` while the active animation job is paused. */
  readonly isPaused: boolean;
  /** `true` after `destroy()` has been called. */
  readonly isDestroyed: boolean;

  /** Creates a stateful `TypeFlowStat` bound to a DOM element or CSS selector. */
  constructor(target: Element | string, config?: TypeFlowStatConfig);

  /** Starts animating from `from` to `to` with optional per-run overrides. */
  start(overrides?: Partial<TypeFlowStatConfig>): TypeFlowStatController;
  /** Replays the animation from its initial `from` value to its current `targetValue`. */
  replay(overrides?: Partial<TypeFlowStatConfig>): TypeFlowStatController;
  /** Transitions smoothly from the currently displayed value to `nextValue`. */
  update(
    nextValue: number,
    overrides?: Partial<TypeFlowStatConfig> & { force?: boolean }
  ): TypeFlowStatController;
  /** Pauses an in-flight animation while preserving elapsed progress. */
  pause(): this;
  /** Resumes a paused animation from where it left off. */
  resume(): this;
  /** Stops the active animation and clears any queued updates. */
  stop(): this;
  /** Stops animation, disconnects visibility observers, and releases references. */
  destroy(): this;
}

/** Factory shortcut for `new TypeFlowStat(target, config)`. */
export declare function Stat(target: Element | string, config?: TypeFlowStatConfig): TypeFlowStat;

/** Main facade for one-shot stat animations, stateful instances, group orchestration, and diagnostics. */
export declare const TypeFlowStats: {
  /** Animates `target` from `config.from` (default `0`) to `to`. */
  animate(
    target: Element | string,
    to: number,
    config?: TypeFlowStatConfig
  ): TypeFlowStatAnimateController;
  /** Creates a persistent `TypeFlowStat` instance. */
  create(target: Element | string, config?: TypeFlowStatConfig): TypeFlowStat;
  /** Orchestrates a collection or container of stat elements collectively. */
  group(
    containerOrTargets: Element | Element[] | NodeList | string,
    config?: TypeFlowStatGroupConfig
  ): TypeFlowStatGroupController;
  /** Stops the active stat animation on `target`, if any. */
  stop(target: Element | string): void;
  /** Stops all active stat animations across the document. */
  stopAll(): void;
  /** Destroys all tracked stat instances and clears observer pools. */
  destroyAll(): void;
  /** Returns `true` if `target` currently has an active stat animation. */
  isAnimating(target: Element | string): boolean;
  /** Returns the number of currently active jobs in the shared scheduler. */
  getActiveCount(): number;
  /** Returns the number of currently active pooled `IntersectionObserver` instances. */
  getObserverPoolCount(): number;
  /** Parses formatted numeric text into structured components. */
  parseNumericText: typeof parseNumericText;
  /** Formats a numeric value according to `StatFormatConfig`. */
  formatValue: typeof formatStatValue;
  /** Built-in easing preset functions. */
  EASINGS: typeof EASINGS;
};

/** Optionally installs `engine.stat`, `engine.statGroup`, and `seq.stat` onto caller-provided core objects. */
export declare function installStats<T extends object>(
  engine: T,
  sequenceHelpers?: object
): T & {
  stat: typeof TypeFlowStats.animate;
  statGroup: typeof TypeFlowStats.group;
};

/** Default export aliasing `TypeFlowStats`. */
export default TypeFlowStats;
