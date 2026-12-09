/**
 * TypeFlow ExtChars — Extended Unicode Glyph Presets & Scramble Pools.
 *
 * Supplies curated ancient scripts, mathematical symbols, Katakana, Braille,
 * box-drawing frames, and glitch diacritics for scramble reveals.
 *
 * @module
 */

/** Built-in extended Unicode glyph pools keyed by preset name. */
export const EXT_CHARSETS: {
  /** Egyptian hieroglyphic symbols. */
  hieroglyphs: string;
  /** Elder and Anglo-Saxon runic characters. */
  runic: string;
  /** Celtic Ogham script glyphs. */
  ogham: string;
  /** Coptic alphabet glyphs. */
  coptic: string;
  /** Half-width Katakana glyphs. */
  katakana: string;
  /** Cybernetic binary, operator, and Katakana mix. */
  cyberMatrix: string;
  /** Unicode block drawing elements. */
  blocks: string;
  /** Terminal box-drawing borders and junctions. */
  boxDrawing: string;
  /** Mathematical and set theory operators. */
  mathSymbols: string;
  /** Braille pattern characters. */
  braille: string;
  /** Astronomical and planetary symbols. */
  astronomical: string;
  /** Geometric shape glyphs. */
  geometric: string;
  /** Combining Zalgo diacritic characters. */
  glitch: string;
};

/** Registry and combinator utilities for extended Unicode scramble charsets. */
export class TypeFlowExtChars {
  /** Mutable map of built-in and custom registered glyph pools. */
  static charsets: Record<string, string>;
  /** Returns the glyph string for a named preset, falling back to `cyberMatrix`. */
  static getCharset(name: string): string;
  /** Registers or overrides a named custom glyph pool. */
  static registerCharset(name: string, glyphs: string): void;
  /** Concatenates multiple named glyph presets into a single scramble string. */
  static combineCharsets(...names: string[]): string;
  /** Returns a single random glyph from a preset name or raw glyph string. */
  static randomGlyph(charsetOrName: string): string;
}

/** Convenience helper returning the glyph string for a named extended preset. */
export function getExtendedCharset(name: string): string;
