/**
 * TypeFlow Caret — Interactive Cursor Positioning & Mid-String Editing.
 *
 * Provides a persistent, editable cursor bound to an element's text with
 * grapheme-aware navigation, character/word deletion, and animated insertion.
 *
 * @module
 */

/** Configuration options for creating a `TypeFlowCaret` instance. */
export interface TypeFlowCaretConfig {
  /** Initial text. Defaults to the target's current text content. */
  text?: string;
  /** Initial caret index in graphemes. Defaults to the end of the text. */
  position?: number;
  /** Cursor glyph. Empty string hides it. Default: `'|'`. */
  cursor?: string;
  /** Whether the cursor blinks while idle. Default: `true`. */
  cursorBlink?: boolean;
  /** Default ms per character for `insert()`. Default: `40`. */
  speed?: number;
  /** Instantly complete `insert()` instead of animating if the user prefers reduced motion. Default: `true`. */
  respectReducedMotion?: boolean;
}

/** Per-call configuration options for `TypeFlowCaret.insert()`. */
export interface TypeFlowCaretInsertConfig {
  /** Ms per character. Defaults to the speed passed to the constructor. */
  speed?: number;
  /** Override reduced-motion behavior for this insertion. */
  respectReducedMotion?: boolean;
  /** Invoked when animated insertion begins. */
  onStart?: () => void;
  /** Invoked with the full text when insertion finishes naturally. */
  onComplete?: (text: string) => void;
  /** Invoked when insertion is interrupted before completion. */
  onInterrupt?: () => void;
}

/** Settlement payload resolved by a `TypeFlowCaretController` promise. */
export interface TypeFlowCaretResult {
  /** `true` if insertion completed naturally, `false` if interrupted. */
  completed: boolean;
  /** Resulting plain-text content of the target element. */
  text: string;
}

/** Controller returned by `TypeFlowCaret.insert()` for cancellation and awaiting completion. */
export interface TypeFlowCaretController {
  /** Stops the in-flight insertion immediately. */
  stop: () => void;
  /** Resolves when the insertion completes or is interrupted. */
  promise: Promise<TypeFlowCaretResult>;
}

/** Persistent, editable cursor controller bound to a DOM element's text content. */
export class TypeFlowCaret {
  /** Binds an interactive caret to a DOM element or CSS selector. */
  constructor(target: Element | string, config?: TypeFlowCaretConfig);

  /** Current plain-text content, cursor excluded. */
  readonly text: string;
  /** Current caret index, in graphemes, from the start of the text. */
  readonly position: number;
  /** Total number of graphemes in the current text. */
  readonly length: number;

  /** Moves the caret to an absolute grapheme index, clamped to bounds. */
  jump(position: number): this;
  /** Moves the caret by a relative number of graphemes (positive = right, negative = left). */
  move(delta: number): this;
  /** Deletes one grapheme at the caret: `'backward'` (Backspace, default) or `'forward'` (Delete). */
  deleteChar(direction?: 'backward' | 'forward'): this;
  /** Deletes the whitespace-delimited word adjacent to the caret. */
  deleteWord(direction?: 'backward' | 'forward'): this;
  /** Types `text` at the current caret position, shifting following content to the right. */
  insert(text: string, config?: TypeFlowCaretInsertConfig): TypeFlowCaretController;
  /** Stops an in-flight `insert()`, if any. */
  stop(): this;
  /** Stops any in-flight `insert()` and clears the blink interval. */
  destroy(): this;
}

/** Factory form of `new TypeFlowCaret(target, config)`. */
export function Caret(target: Element | string, config?: TypeFlowCaretConfig): TypeFlowCaret;
