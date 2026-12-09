/**
 * TypeFlow Stats — TypeScript definitions
 * @module @staticcanvas/typeflow/stats
 * @license MIT
 */

export type StatEasingName =
  | 'linear'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInOutQuad'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeOutQuart'
  | 'easeOutExpo';

export type StatEasingFn = (t: number) => number;
export type StatEasing = StatEasingName | StatEasingFn;

export type StatFormatStyle = 'decimal' | 'currency' | 'percent' | 'compact';
export type StatTrigger = 'immediate' | 'visible' | 'visible-once' | 'manual';
export type StatOffscreenPolicy = 'continue' | 'pause' | 'complete';
export type StatUpdateStrategy = 'interrupt' | 'queue' | 'instant';
export type StatGroupMode = 'simultaneous' | 'sequential' | 'staggered';
export type StatStaggerDirection = 'forward' | 'reverse' | 'center' | 'random';

export interface StatFormatConfig {
  /** Number format style via native Intl.NumberFormat. Default: 'decimal'. */
  format?: StatFormatStyle;
  /** BCP 47 locale string (e.g. 'en-US', 'de-DE'). Defaults to runtime locale. */
  locale?: string;
  /** ISO 4217 currency code when `format` is 'currency'. Default: 'USD'. */
  currency?: string;
  /** Currency display style ('symbol' | 'narrowSymbol' | 'code' | 'name'). */
  currencyDisplay?: 'symbol' | 'narrowSymbol' | 'code' | 'name';
  /** Compact notation display ('short' | 'long') when `format` is 'compact'. */
  compactDisplay?: 'short' | 'long';
  /** Fixed decimal places (sets both minimumFractionDigits and maximumFractionDigits). */
  decimals?: number;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  /** Whether to include locale thousands separators. Default: true (or inferred from DOM). */
  useGrouping?: boolean;
  /** Sign display strategy ('auto' | 'never' | 'always' | 'exceptZero' | 'negative'). */
  signDisplay?: 'auto' | 'never' | 'always' | 'exceptZero' | 'negative';
  /** Literal string prepended to the formatted number. */
  prefix?: string;
  /** Literal string appended to the formatted number. */
  suffix?: string;
  /** Custom formatting callback. Overrides Intl.NumberFormat when provided. */
  formatter?: (value: number, context: { value: number; config: StatFormatConfig }) => string;
}

export interface TypeFlowStatConfig extends StatFormatConfig {
  /** Starting numeric value. Default: 0. */
  from?: number;
  /** Target numeric value. If omitted, inferred from target element's textContent or data-tf-to. */
  to?: number;
  /** Alias for `to`. */
  value?: number;
  /** Animation duration in milliseconds. Default: 800. */
  duration?: number;
  /** Rate-based speed in numeric units per second (used when `duration` is not set). */
  speed?: number;
  /** Minimum duration in ms when computing duration from `speed`. */
  minDuration?: number;
  /** Maximum duration in ms when computing duration from `speed`. */
  maxDuration?: number;
  /** Easing preset name or custom (t: number) => number function. Default: 'easeOutCubic'. */
  easing?: StatEasing;
  /** Delay before starting the animation in milliseconds. Default: 0. */
  delay?: number;
  /** When the animation should trigger. Default: 'immediate'. */
  trigger?: StatTrigger;
  /** Replay animation on subsequent viewport re-entries when trigger is 'visible'. Default: false. */
  replay?: boolean;
  /** Behavior when element leaves viewport mid-animation. Default: 'continue'. */
  offscreen?: StatOffscreenPolicy;
  /** IntersectionObserver threshold. Default: 0.1. */
  threshold?: number | number[];
  /** IntersectionObserver rootMargin. Default: '0px'. */
  rootMargin?: string;
  /** Behavior when `update()` is called during an active animation. Default: 'interrupt'. */
  updateStrategy?: StatUpdateStrategy;
  /** Maximum pending updates when `updateStrategy` is 'queue'. Default: 1. */
  maxQueue?: number;
  /** Immediately render final value when user prefers reduced motion. Default: true. */
  respectReducedMotion?: boolean;
  /** aria-live politeness applied only on completion (never mid-frame). */
  ariaLive?: 'off' | 'polite' | 'assertive';
  /** Automatically start when trigger is 'immediate'. Default: true. */
  autoStart?: boolean;
  /** Render the initial `from` value immediately before trigger fires. */
  renderInitial?: boolean;
  onStart?: (from: number, to: number) => void;
  onUpdate?: (value: number, text: string, progress: number) => void;
  onComplete?: (value: number, text: string) => void;
  onInterrupt?: (value: number, text: string) => void;
}

export interface TypeFlowStatResult {
  completed: boolean;
  value: number;
  text: string;
}

export interface TypeFlowStatController {
  stop: () => void;
  promise: Promise<TypeFlowStatResult>;
}

export interface TypeFlowStatAnimateController extends TypeFlowStatController {
  stat: TypeFlowStat;
}

export interface TypeFlowStatGroupConfig extends TypeFlowStatConfig {
  /** Child selector queried inside the container element. Default: '[data-tf-stat]'. */
  selector?: string;
  /** Orchestration mode. Default: 'staggered'. */
  mode?: StatGroupMode;
  /** Offset delay in ms between items in 'staggered' mode. Default: 100. */
  stagger?: number;
  /** Ordering for staggered and sequential modes. Default: 'forward'. */
  staggerDirection?: StatStaggerDirection;
  /** Optional seed for deterministic 'random' stagger order. */
  staggerSeed?: string | number;
  /** Optional array of target values mapped by index to matched elements. */
  values?: number[];
  /** Optional per-element configuration resolver. */
  itemConfig?: (el: Element, index: number) => Partial<TypeFlowStatConfig> | undefined;
}

export interface TypeFlowStatGroupResult {
  completed: boolean;
  results: TypeFlowStatResult[];
}

export interface TypeFlowStatGroupController {
  readonly items: TypeFlowStat[];
  readonly root: Element | null;
  promise: Promise<TypeFlowStatGroupResult>;
  start: (overrides?: Partial<TypeFlowStatConfig>) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  replay: (overrides?: Partial<TypeFlowStatConfig>) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  update: (
    nextValues: number[] | ((item: TypeFlowStat, index: number) => number | undefined | null),
    overrides?: Partial<TypeFlowStatConfig>
  ) => {
    stop: () => void;
    promise: Promise<TypeFlowStatGroupResult>;
  };
  stop: () => TypeFlowStatGroupController;
  destroy: () => TypeFlowStatGroupController;
}

export interface ParsedNumericText {
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  useGrouping: boolean;
}

export declare const EASINGS: Readonly<Record<StatEasingName, StatEasingFn>>;

export declare function parseNumericText(rawText: string): ParsedNumericText | null;
export declare function formatStatValue(value: number, config?: StatFormatConfig): string;

export declare class TypeFlowStat {
  readonly el: Element;
  readonly config: TypeFlowStatConfig;
  readonly currentValue: number;
  readonly targetValue: number;
  readonly formattedValue: string;
  readonly isAnimating: boolean;
  readonly isPaused: boolean;
  readonly isDestroyed: boolean;

  constructor(target: Element | string, config?: TypeFlowStatConfig);

  start(overrides?: Partial<TypeFlowStatConfig>): TypeFlowStatController;
  replay(overrides?: Partial<TypeFlowStatConfig>): TypeFlowStatController;
  update(
    nextValue: number,
    overrides?: Partial<TypeFlowStatConfig> & { force?: boolean }
  ): TypeFlowStatController;
  pause(): this;
  resume(): this;
  stop(): this;
  destroy(): this;
}

export declare function Stat(target: Element | string, config?: TypeFlowStatConfig): TypeFlowStat;

export declare const TypeFlowStats: {
  animate(
    target: Element | string,
    to: number,
    config?: TypeFlowStatConfig
  ): TypeFlowStatAnimateController;
  create(target: Element | string, config?: TypeFlowStatConfig): TypeFlowStat;
  group(
    containerOrTargets: Element | Element[] | NodeList | string,
    config?: TypeFlowStatGroupConfig
  ): TypeFlowStatGroupController;
  stop(target: Element | string): void;
  stopAll(): void;
  destroyAll(): void;
  isAnimating(target: Element | string): boolean;
  getActiveCount(): number;
  getObserverPoolCount(): number;
  parseNumericText: typeof parseNumericText;
  formatValue: typeof formatStatValue;
  EASINGS: typeof EASINGS;
};

export declare function installStats<T extends object>(
  engine: T,
  sequenceHelpers?: object
): T & {
  stat: typeof TypeFlowStats.animate;
  statGroup: typeof TypeFlowStats.group;
};

export default TypeFlowStats;
