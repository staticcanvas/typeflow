/**
 * TypeFlow Keystroke — Human Cadence, Finger Distance & Typo Simulation Engine.
 *
 * Models physical QWERTY keyboard travel distance, progressive typing fatigue,
 * and realistic adjacent-key typo injection with automatic backspace correction.
 *
 * @module
 */

/** Configuration options for computing biomechanical inter-keystroke delays. */
export interface KeystrokeDelayOptions {
  /** Base typing interval in milliseconds. Default: `45`. */
  baseSpeed?: number;
  /** Current character index used to apply progressive fatigue deceleration. */
  fatigueIndex?: number;
  /** Fatigue multiplier per character index. */
  fatigueRate?: number;
}

/** Configuration options for generating humanized typing actions with typos. */
export interface HumanizeOptions {
  /** Probability (`0`–`1`) of injecting an adjacent-key typo on a character. */
  errorRate?: number;
  /** Pause duration in ms before recognizing and backspacing a typo. */
  hesitationMs?: number;
}

/** Single atomic action produced by `TypeFlowKeystroke.humanize()`. */
export interface HumanizeAction {
  /** Action kind: type a character, erase characters, or pause. */
  type: 'type' | 'erase' | 'pause';
  /** Character to type when `type === 'type'`. */
  char?: string;
  /** Number of characters to erase when `type === 'erase'`. */
  count?: number;
  /** Pause duration in milliseconds when `type === 'pause'`. */
  duration?: number;
  /** `true` when this `'type'` action represents an injected typo. */
  isTypo?: boolean;
}

/** Calculates Euclidean physical distance in key units between two QWERTY keys. */
export function calculateKeyDistance(keyA: string, keyB: string): number;

/** Static helpers for biomechanical typing rhythm and typo simulation. */
export class TypeFlowKeystroke {
  /** Computes a natural delay in milliseconds between `prevChar` and `nextChar`. */
  static getDelay(prevChar: string, nextChar: string, options?: KeystrokeDelayOptions): number;
  /** Converts plain text into a sequence of typing, typo, pause, and erase actions. */
  static humanize(text: string, options?: HumanizeOptions): HumanizeAction[];
}
