/**
 * TypeFlow WebAudio — Procedural Audio Synthesis for Typing Interfaces.
 *
 * Synthesizes zero-asset mechanical switch clicks, teletype strikes, and cyber
 * synth keystroke effects using the native Web Audio API.
 *
 * @module
 */

/** Built-in procedural audio profile names and aliases. */
export type WebAudioProfile =
  | 'mechanical-blue'
  | 'clicky'
  | 'mechanical-red'
  | 'mechanical-brown'
  | 'tactile'
  | 'mechanical'
  | 'teletype'
  | 'vintage'
  | 'typewriter'
  | 'cyber-synth'
  | 'synth'
  | 'neon'
  | 'terminal-8bit'
  | '8bit'
  | 'beep'
  | 'bubble'
  | 'pop';

/** Per-strike playback options for Web Audio keystroke synthesis. */
export interface WebAudioPlayOptions {
  /** Character being typed or erased (optional contextual hint). */
  char?: string;
  /** Stereo pan position from `-1` (left) to `1` (right). */
  pan?: number;
  /** Fractional random pitch jitter applied to oscillator frequency. */
  pitchVariance?: number;
  /** Envelope selection for typing vs. erasing actions. */
  action?: 'type' | 'erase';
  /** Suppress keystrokes when `prefers-reduced-motion` is active. Default: `false`. */
  respectReducedMotion?: boolean;
}

/** Callable keystroke audio hook compatible with TypeFlow's `audio` option. */
export interface KeystrokeAudioCallback {
  /** Synthesizes one keystroke strike using the bound profile and options. */
  (): void;
  /** Stops and disconnects voices created by this callback only. */
  stop(): void;
}

/** Single oscillator/filter/gain voice layer within an `AudioPreset`. */
export interface AudioPresetLayer {
  /** Web Audio oscillator waveform type. */
  oscillator: OscillatorType;
  /** Start and end frequencies in Hz for the pitch envelope. */
  frequency: { start: number; end: number };
  /** Start and end gain amplitudes for the volume envelope. */
  gain: { start: number; end: number };
  /** Layer duration in seconds. */
  duration: number;
  /** Optional biquad filter configuration, or `null` for unfiltered output. */
  filter: { type: BiquadFilterType; frequency: number; q: number } | null;
  /** Base detune and random variance in cents. */
  detune: { base: number; variance: number };
}

/** Schema-v1 procedural audio preset definition with separate type and erase envelopes. */
export interface AudioPreset {
  /** Schema version identifier (must be `1`). */
  version: 1;
  /** Voice layer arrays for `'type'` and `'erase'` actions. */
  actions: { type: AudioPresetLayer[]; erase: AudioPresetLayer[] };
}

/** Current schema version number for procedural audio presets (`1`). */
export const AUDIO_PRESET_SCHEMA_VERSION: 1;

/** Frozen map of built-in procedural audio presets keyed by canonical name. */
export const AUDIO_PRESETS: Readonly<Record<string, AudioPreset>>;

/** Frozen map of profile aliases resolving to canonical preset names. */
export const AUDIO_PRESET_ALIASES: Readonly<Record<string, string>>;

/** Validates and freezes a custom `AudioPreset` configuration object. */
export function validateAudioPreset(config: AudioPreset): Readonly<AudioPreset>;

/** Singleton procedural Web Audio synthesizer and preset registry for TypeFlow. */
export class TypeFlowWebAudio {
  /** Shared browser `AudioContext`, created lazily after user activation. */
  static ctx: AudioContext | null;
  /** Whether global audio output is currently muted. */
  static isMuted: boolean;
  /** Global master output gain from `0` to `1`. */
  static volume: number;
  /** Maximum number of concurrent active audio voices. */
  static maxPolyphony: number;

  /** Lazily initializes and returns the shared `AudioContext`, or `null` if unavailable. */
  static getContext(): AudioContext | null;
  /** Sets the global master output volume (clamped to `[0, 1]`). */
  static setVolume(volume: number): void;
  /** Toggles or explicitly sets the global mute state. */
  static mute(force?: boolean): void;
  /** Synthesizes a single sound event for the given profile and options. */
  static play(profile?: WebAudioProfile | string, options?: WebAudioPlayOptions): void;
  /** Registers a validated custom preset under `name` and returns its normalized key. */
  static registerAudioPreset(
    name: string,
    config: AudioPreset,
    options?: { overwrite?: boolean }
  ): string;
  /** Removes a custom registered preset by name; returns `true` if removed. */
  static removeAudioPreset(name: string): boolean;
  /** Restores the preset registry to the built-in defaults. */
  static resetAudioPresets(): void;
  /** Retrieves a built-in or custom preset by name or alias, or `null` if unknown. */
  static getAudioPreset(name: string): Readonly<AudioPreset> | null;
  /** Stops and disconnects a scoped set of active voice handles. */
  static stopVoices(voices: Set<unknown>): void;
  /** Immediately stops all currently active voices across all callbacks. */
  static stopAll(): void;
  /** Stops all active voices and closes the shared `AudioContext`. */
  static destroy(): Promise<void>;
}

/** Creates a scoped `KeystrokeAudioCallback` bound to a profile and playback options. */
export function createKeystrokeAudio(
  profile?: WebAudioProfile | string,
  options?: WebAudioPlayOptions
): KeystrokeAudioCallback;
