/**
 * TypeFlow Debug — Diagnostic Tracing and LogCAD Integration.
 *
 * Connects TypeFlow animation lifecycles to `@staticcanvas/logcad` or styled
 * console groups with bounded in-memory event history and JSON export.
 *
 * @module
 */

/** Configuration options for enabling `TypeFlowDebug`. */
export interface TypeFlowDebugOptions {
  /** Route log entries through `@staticcanvas/logcad` when available. */
  logcad?: boolean;
  /** Emit styled entries to the browser developer console. */
  console?: boolean;
  /** Maximum number of log entries retained in memory. */
  maxHistory?: number;
  /** Record per-frame diagnostic trace events. */
  traceFrames?: boolean;
}

/** Single structured diagnostic log entry stored by `TypeFlowDebug`. */
export interface TypeFlowDebugEntry {
  /** ISO-8601 timestamp when the event was recorded. */
  timestamp: string;
  /** Severity level of the diagnostic message. */
  level: 'info' | 'warn' | 'error' | 'debug' | 'trace';
  /** Human-readable diagnostic message. */
  message: string;
  /** Structured metadata payload associated with the event. */
  data: Record<string, unknown>;
}

/** Static diagnostic logger and animation controller tracer for TypeFlow. */
export class TypeFlowDebug {
  /** Whether diagnostic logging is currently enabled. */
  static enabled: boolean;
  /** Active debug configuration options. */
  static options: TypeFlowDebugOptions;
  /** Bounded array of recorded diagnostic entries. */
  static history: TypeFlowDebugEntry[];

  /** Enables diagnostic logging with optional configuration overrides. */
  static enable(options?: TypeFlowDebugOptions): void;
  /** Disables diagnostic logging. */
  static disable(): void;
  /** Records a structured diagnostic log entry when debugging is enabled. */
  static log(
    level: 'info' | 'warn' | 'error' | 'debug' | 'trace',
    message: string,
    data?: Record<string, unknown>
  ): void;
  /** Attaches lifecycle tracing to a TypeFlow controller and returns it unchanged. */
  static trace<T>(controller: T, label?: string): T;
  /** Returns the recorded diagnostic log history. */
  static getHistory(): TypeFlowDebugEntry[];
  /** Clears all recorded entries from in-memory history. */
  static clearHistory(): void;
  /** Serializes the diagnostic history as a formatted JSON string. */
  static exportLog(): string;
}
