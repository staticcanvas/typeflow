/**
 * TypeFlow — Lightweight, zero-dependency typewriter and text animation engine.
 *
 * Supports character, word, scramble, fade-trail, spatial word-motion, morphing,
 * streaming, and orchestrated sequences for plain text and sanitized HTML.
 *
 * @module
 */

/** Configuration options for `TypeFlow.type()`, `erase()`, `morph()`, `stream()`, and `stagger()`. */
export interface TypeFlowConfig {
  /** Ms per character/word. Default: 50 (type) / 25 (erase) */
  speed?: number;
  /** Ms before the animation starts. Default: 0 */
  delay?: number;
  /** +/- ms randomization per character/word for a more natural feel. Default: 0 */
  speedVariance?: number;
  /** Automatically add micro-pauses at punctuation (. , ! ?) and word boundaries. Default: false */
  naturalCadence?: boolean;
  /** Granularity of typing and erasing. Default: 'grapheme' */
  granularity?: 'grapheme' | 'word';
  /** Cursor character. Empty string disables it. Default: '|' */
  cursor?: string;
  /** Blink the cursor once typing completes. Default: true. (Ignored by erase.) */
  cursorBlink?: boolean;
  /** Interpret `text` as sanitized HTML instead of plain text. Default: false */
  html?: boolean;
  /** 'replace' clears the target first; 'append' types after existing content. Default: 'replace' */
  mode?: 'replace' | 'append';
  /** Reveal direction for typing: 'left' (standard LTR), 'right' (RTL), 'center' (middle-outward expand). Default: 'left' */
  direction?: 'left' | 'right' | 'center';
  /**
   * Reveal style for typing. Default: 'char'
   * - 'word-fade'      renders the final layout, then fades words into place
   * - 'float-in-top'   words fade in while sliding down from above
   * - 'float-in-bottom' words fade in while sliding up from below
   * - 'float-in-left'  words fade in while sliding in from the left
   * - 'float-in-right' words fade in while sliding in from the right
   * - 'zoom-in-space'  words fade in while scaling up from depth (perspective transform)
   */
  typeStyle?:
    | 'char'
    | 'word'
    | 'scramble'
    | 'fade-trail'
    | 'word-fade'
    | 'float-in-top'
    | 'float-in-bottom'
    | 'float-in-left'
    | 'float-in-right'
    | 'zoom-in-space';
  /** Word reveal/erase order used by `word-fade` and the spatial word-motion styles. Default: 'left-to-right'. */
  wordOrder?: 'left-to-right' | 'right-to-left' | 'random';
  /** Stable-layout strategy used by `word-fade` and the spatial word-motion styles. Default: 'opacity'. */
  wordLayout?: 'opacity' | 'placeholder';
  /** Opacity/transform transition duration for each word in milliseconds. Default: 280. */
  wordFadeDuration?: number;
  /** Delay between consecutive word transitions in milliseconds. Defaults to `speed`. */
  wordStagger?: number;
  /** Optional seed for reproducible random word ordering. */
  wordSeed?: string | number;
  /** Translate distance in pixels for `float-in-*` word-motion styles. Default: 24. */
  wordMotionDistance?: number;
  /** translateZ depth in pixels for the `zoom-in-space` word-motion style. Default: 160. */
  wordMotionDepth?: number;
  /** Starting scale (0-1) for the `zoom-in-space` word-motion style. Default: 0.82. */
  wordMotionScale?: number;
  /** CSS perspective in pixels applied to the target element for `zoom-in-space`. Default: 600. */
  wordMotionPerspective?: number;
  /** CSS timing function for `float-in-*` and `zoom-in-space` word transitions. Default: 'ease'. */
  wordMotionEasing?: string;
  /** Soft trailing opacity gradient length in characters (e.g. 3) or boolean during reveal/erase. */
  trailFade?: number | boolean;
  /** Lowest opacity used by trailing fade characters. Default: 0.18. */
  trailMinOpacity?: number;
  /** Built-in scramble charset preset name. */
  scrambleCharset?:
    | 'matrix'
    | 'ascii'
    | 'ascii-extended'
    | 'blocks'
    | 'binary'
    | 'hex'
    | 'braille'
    | 'runic'
    | 'cyber';
  /** Custom scramble glyph characters when typeStyle or eraseStyle is 'scramble'. */
  scrambleGlyphs?: string;
  /** Number of scramble iterations per unit before settling. Default: 2 */
  scrambleRounds?: number;
  /** CSS color applied to the active scramble glyph. */
  scrambleColor?: string;
  /** CSS gradient applied to the active scramble glyph. Overrides scrambleColor. */
  scrambleGradient?: string;
  /** Zero-dependency Web Audio synthesizer sound effect or custom audio callback. */
  audio?: 'mechanical' | 'beep' | 'synth' | boolean | (() => void);
  /** Extra tags allowed in html mode, merged with the safe default list. */
  allowedTags?: string[];
  /** Extra attributes allowed per tag, merged with the safe default map. */
  allowedAttributes?: Record<string, string[]>;
  /** Custom sanitizer. Receives raw HTML, must return safe HTML. Overrides the built-in sanitizer. */
  sanitizer?: (html: string) => string;
  /** Instantly complete instead of animating if the user prefers reduced motion. Default: true */
  respectReducedMotion?: boolean;
  /** aria-live region setting applied to the target for the duration of typing. */
  ariaLive?: 'off' | 'polite' | 'assertive';
  /**
   * Erase-only: which direction/technique to erase with. Default: 'end'
   * - 'end'        backspace-style, removes from the right
   * - 'start'      removes from the left, tail stays until the end
   * - 'center'     shrinks inward toward center
   * - 'scramble'   scrambles characters into glyphs before clearing
   * - 'fade-trail' dissolves trailing characters with a soft opacity ramp
   * - 'instant'    clears immediately, no animation
   * - 'fade'       CSS opacity fade-out, then clears
   * - 'word-fade'  fades words without changing their layout positions
   * - 'float-in-*' fades words out while sliding them top/bottom/left/right
   * - 'zoom-in-space' fades words out while shrinking them back into depth
   */
  eraseStyle?:
    | 'end'
    | 'start'
    | 'center'
    | 'scramble'
    | 'fade-trail'
    | 'instant'
    | 'fade'
    | 'word-fade'
    | 'float-in-top'
    | 'float-in-bottom'
    | 'float-in-left'
    | 'float-in-right'
    | 'zoom-in-space';
  /** Erase-only: duration in ms for eraseStyle 'fade'. Default: 250 */
  duration?: number;
  /**
   * Erase-only: if the target was built with mode: 'append', preserve that
   * original prefix and only erase what was typed after it. Default: true
   */
  preserveBaseline?: boolean;
  /** Invoked when the animation starts. */
  onStart?: () => void;
  /** Invoked with the final text when the animation finishes naturally. */
  onComplete?: (text: string) => void;
  /** Invoked when the animation is stopped before completion. */
  onInterrupt?: () => void;
}

/** Settlement payload resolved by a `TypeFlowController` promise. */
export interface TypeFlowResult {
  /** false if stop() was called before the animation finished. */
  completed: boolean;
  /** Final rendered text content when settled. */
  text: string;
}

/** Handle returned by TypeFlow animation methods for cancellation and awaiting completion. */
export interface TypeFlowController {
  /** Stop the animation immediately, leaving whatever has been typed/erased so far. */
  stop: () => void;
  /** Always resolves — check `completed` to distinguish finish vs. interruption. Never rejects on interrupt. */
  promise: Promise<TypeFlowResult>;
}

/** Controller returned by `TypeFlow.stream()` for incremental token ingestion. */
export interface TypeFlowStreamController {
  /** Pushes a new chunk / token into the sequential typing buffer. */
  push: (chunk: string) => void;
  /** Halts streaming and active typing immediately. */
  stop: () => void;
  /** Halts streaming and clears element text content. */
  clear: () => void;
}

/** Discriminated step descriptor accepted by `TypeFlow.sequence()`. */
export type TypeFlowStep =
  | { kind: 'type'; target?: HTMLElement | string; text: string; config?: TypeFlowConfig }
  | { kind: 'erase'; target?: HTMLElement | string; config?: TypeFlowConfig }
  | { kind: 'pause'; duration: number }
  | { kind: 'visible'; target?: HTMLElement | string; threshold?: number }
  | { kind: 'call'; fn: () => void | Promise<void> };

/** Configuration options for `TypeFlow.sequence()`. */
export interface TypeFlowSequenceConfig {
  /** Number of times to run the sequence. Use Infinity to loop forever. Default: 1 */
  repeat?: number;
  /**
   * Default target used by any step that omits its own `target` — handy
   * when a sequence types/erases on a single element. Steps can still
   * override this individually for multi-element sequences.
   */
  target?: HTMLElement | string;
}

/** Configuration options for `TypeFlow.rotate()`. */
export interface TypeFlowRotateConfig {
  /** Config applied to each typing step in the rotation. */
  typeConfig?: TypeFlowConfig;
  /** Config applied to each erasing step in the rotation. */
  eraseConfig?: TypeFlowConfig;
  /** Ms to hold each word before erasing it. Default: 1200 */
  holdDuration?: number;
  /** Ms to wait between erasing one word and typing the next. Default: 200 */
  pauseBetween?: number;
  /** Number of full rotation cycles. Default: `Infinity`. */
  repeat?: number;
}

/** Core TypeFlow animation engine managing typing, erasing, morphing, streaming, and sequences. */
export declare class TypeFlowEngine {
  /** Types text or sanitized HTML into target element. */
  type(target: HTMLElement | string, text: string, config?: TypeFlowConfig): TypeFlowController;
  /** Erases the target's current content. */
  erase(target: HTMLElement | string, config?: TypeFlowConfig): TypeFlowController;
  /** Smart Diff Morphing: calculates common prefix, erases mismatched suffix, and types new text. */
  morph(
    target: HTMLElement | string,
    nextText: string,
    options?: TypeFlowConfig
  ): TypeFlowController;
  /** Creates a real-time streaming chunk ingestion controller for LLM/SSE token streams. */
  stream(
    target: HTMLElement | string,
    options?: TypeFlowConfig & { onChunk?: (chunk: string, fullText: string) => void }
  ): TypeFlowStreamController;
  /** Returns a complete configuration object for an animation preset profile. */
  preset(
    name: 'cyberpunk' | 'terminal' | 'writer' | 'matrix' | 'blocks' | 'subtle',
    overrides?: TypeFlowConfig
  ): TypeFlowConfig;
  /** Runs type / erase / pause / visible / call steps in order. */
  sequence(steps: TypeFlowStep[], seqConfig?: TypeFlowSequenceConfig): TypeFlowController;
  /** QoL shortcut for the rotating text pattern. */
  rotate(
    target: HTMLElement | string,
    words: string[],
    config?: TypeFlowRotateConfig
  ): TypeFlowController;
  /** Staggers typing across multiple DOM elements with an offset delay between each item. */
  stagger(
    targets: HTMLElement[] | NodeList | string,
    textOrTexts?: string | string[] | ((el: HTMLElement, index: number) => string),
    config?: TypeFlowConfig & { stagger?: number }
  ): TypeFlowController;
  /** Observes dynamically added DOM elements matching childSelector. */
  watch(
    container: HTMLElement | string,
    childSelector: string,
    callback: (el: HTMLElement) => void
  ): { disconnect: () => void };
  /** Measures candidate phrases and locks target dimensions to prevent layout shift. */
  fit(target: HTMLElement | string, candidates: string[]): void;
  /** Stops the active animation for target element. */
  stop(target: HTMLElement | string): void;
  /** Stops all active TypeFlow animations. */
  stopAll(): void;
  /** Returns true if target element currently has an active animation. */
  isTyping(target: HTMLElement | string): boolean;
}

/** Shared default `TypeFlowEngine` singleton instance. */
export declare const TypeFlow: TypeFlowEngine;

/** Default export aliasing the shared `TypeFlow` engine instance. */
export default TypeFlow;

/** Step builder helpers for constructing `TypeFlow.sequence()` step arrays. */
export declare const seq: {
  /** Creates a `'type'` sequence step. */
  type: (target?: HTMLElement | string, text?: string, config?: TypeFlowConfig) => TypeFlowStep;
  /** Creates an `'erase'` sequence step. */
  erase: (target?: HTMLElement | string, config?: TypeFlowConfig) => TypeFlowStep;
  /** Creates a `'pause'` sequence step lasting `duration` milliseconds. */
  pause: (duration: number) => TypeFlowStep;
  /** Creates a `'visible'` step that waits until `target` intersects the viewport. */
  visible: (target?: HTMLElement | string, threshold?: number) => TypeFlowStep;
  /** Creates a `'call'` step that executes an arbitrary sync or async callback. */
  call: (fn: () => void | Promise<void>) => TypeFlowStep;
};

/** Minimal React hook interface accepted by `createTypeFlowReact` and `createTypeFlowSequenceReact`. */
export interface ReactLike {
  /** React `useRef` hook. */
  useRef: <T>(initial: T | null) => { current: T | null };
  /** React `useEffect` hook. */
  useEffect: (fn: () => void | (() => void), deps: unknown[]) => void;
}

/** Creates a `useTypeFlow(text, config)` React hook bound to the provided React module. */
export declare function createTypeFlowReact(
  React: ReactLike
): <T extends HTMLElement = HTMLElement>(
  text: string,
  config?: TypeFlowConfig
) => { current: T | null };

/** Creates a `useTypeFlowSequence(buildSteps, deps)` React hook bound to the provided React module. */
export declare function createTypeFlowSequenceReact(
  React: ReactLike
): (buildSteps: () => TypeFlowStep[], deps: unknown[]) => void;

/** Minimal Vue 3 Composition API interface accepted by `createTypeFlowVue` and `createTypeFlowSequenceVue`. */
export interface VueLike {
  /** Vue `ref` helper. */
  ref: <T>(initial: T | null) => { value: T | null };
  /** Vue `watch` helper. */
  watch: (source: unknown, cb: () => void, opts?: { immediate?: boolean }) => void;
  /** Vue `onBeforeUnmount` lifecycle hook. */
  onBeforeUnmount: (cb: () => void) => void;
}

/** Creates a Vue 3 composable returning a template ref animated by TypeFlow. */
export declare function createTypeFlowVue(
  Vue: VueLike
): <T extends HTMLElement = HTMLElement>(
  getText: () => string,
  config?: TypeFlowConfig
) => { value: T | null };

/** Creates a Vue 3 composable that runs a TypeFlow sequence and cleans up on unmount. */
export declare function createTypeFlowSequenceVue(
  Vue: VueLike
): (buildSteps: () => TypeFlowStep[]) => () => void;

/** Creates a Svelte `use:typeflow` action for reactive text typing and cleanup. */
export declare function createTypeFlowSvelte(): (
  node: HTMLElement,
  params: { text: string; config?: TypeFlowConfig } | string
) => {
  update: (newParams: { text: string; config?: TypeFlowConfig } | string) => void;
  destroy: () => void;
};

/** Minimal Solid.js reactivity interface accepted by `createTypeFlowSolid`. */
export interface SolidLike {
  /** Solid `createSignal` primitive. */
  createSignal: <T>(value: T) => [() => T, (v: T) => T];
  /** Solid `createEffect` primitive. */
  createEffect: (fn: () => void) => void;
  /** Solid `onCleanup` lifecycle hook. */
  onCleanup: (fn: () => void) => void;
}

/** Creates a Solid.js ref callback factory that animates an element with TypeFlow. */
export declare function createTypeFlowSolid(
  Solid: SolidLike
): <T extends HTMLElement = HTMLElement>(
  getText: () => string,
  config?: TypeFlowConfig
) => (element: T) => void;

/** Minimal Alpine.js interface accepted by `createTypeFlowAlpine`. */
export interface AlpineLike {
  /** Registers a custom Alpine directive. */
  directive: (
    name: string,
    handler: (
      el: HTMLElement,
      directive: { expression: string; modifiers: string[] },
      utilities: {
        evaluateLater: <T>(exp: string) => (callback: (val: T) => void) => void;
        effect: (fn: () => void) => void;
        cleanup: (fn: () => void) => void;
      }
    ) => void
  ) => void;
}

/** Registers the `x-typeflow` directive on an Alpine.js instance. */
export declare function createTypeFlowAlpine(Alpine: AlpineLike): void;

/** Registers the `<type-flow>` Custom Element on the given `CustomElementRegistry`. */
export declare function defineTypeFlowElement(
  customElementsRegistry?: CustomElementRegistry | null
): void;
