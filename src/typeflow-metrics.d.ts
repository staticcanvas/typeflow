/**
 * TypeFlow Metrics — Real-time Performance HUD & Diagnostic Tooltip.
 *
 * Mounts an accessible, zero-CLS floating diagnostic badge tracking FPS, active
 * animations, typed/erased character counts, DOM mutations, and uptime.
 *
 * @module
 */

/** Configuration options for mounting or constructing `TypeFlowMetrics`. */
export interface TypeFlowMetricsOptions {
  /** Viewport corner where the floating HUD badge is anchored. Default: `'bottom-right'`. */
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  /** Whether to open the expanded diagnostic modal initially. Default: `false`. */
  detailed?: boolean;
  /** Whether to automatically observe global DOM mutations and animations. Default: `true`. */
  autoTrack?: boolean;
  /** Metric polling interval in milliseconds. Default: `250`. */
  updateInterval?: number;
  /** CSS `z-index` applied to the floating HUD container. Default: `99999`. */
  zIndex?: number;
}

/** Point-in-time telemetry snapshot returned by `TypeFlowMetrics`. */
export interface TypeFlowMetricsSnapshot {
  /** ISO-8601 timestamp when the snapshot was captured. */
  timestamp: string;
  /** Measured frames per second. */
  fps: number;
  /** Number of currently active TypeFlow animation controllers. */
  activeInstances: number;
  /** Lifetime count of typed characters/units. */
  totalTyped: number;
  /** Lifetime count of erased characters/units. */
  totalErased: number;
  /** Total observed DOM mutations. */
  domMutations: number;
  /** Total count of interrupted animations. */
  interruptions: number;
  /** Elapsed uptime in seconds since metrics tracking started. */
  uptimeSeconds: number;
}

/** Floating diagnostic HUD and programmatic telemetry tracker for TypeFlow. */
export class TypeFlowMetrics {
  /** Active singleton `TypeFlowMetrics` instance, or `null` if unmounted. */
  static instance: TypeFlowMetrics | null;
  /** Mounts the singleton floating HUD badge into the document. */
  static mount(options?: TypeFlowMetricsOptions): TypeFlowMetrics;
  /** Unmounts the singleton HUD badge and stops all listeners. */
  static unmount(): void;
  /** Returns the current telemetry snapshot from the mounted singleton, or `null`. */
  static getStats(): TypeFlowMetricsSnapshot | null;

  /** Creates a new `TypeFlowMetrics` tracker instance. */
  constructor(options?: TypeFlowMetricsOptions);
  /** Toggles or explicitly sets the expanded diagnostic modal visibility. */
  toggleModal(forceState?: boolean): void;
  /** Increments the lifetime typed unit counter. */
  recordTyped(count?: number): void;
  /** Increments the lifetime erased unit counter. */
  recordErased(count?: number): void;
  /** Increments the interrupted animation counter. */
  recordInterruption(): void;
  /** Resets all tracked counters and history back to zero. */
  resetStats(): void;
  /** Copies the current JSON telemetry snapshot to the clipboard. */
  copyStats(): void;
  /** Captures and returns a point-in-time `TypeFlowMetricsSnapshot`. */
  getSnapshot(): TypeFlowMetricsSnapshot;
  /** Unmounts DOM nodes, cancels frame loops, and disconnects observers. */
  destroy(): void;
}
