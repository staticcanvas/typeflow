/**
 * TypeFlow Parallel — Experimental opt-in parallel step orchestration.
 *
 * Adds bounded-concurrency parallel step execution onto a caller-provided
 * `TypeFlowEngine` without increasing the core bundle size.
 *
 * @module
 */

import type { TypeFlowEngine, TypeFlowResult, TypeFlowStep } from './typeflow.js';

/** Configuration options for parallel step execution. */
export interface TypeFlowParallelConfig {
  /** Maximum number of steps executed concurrently. Defaults to all steps. */
  concurrency?: number;
  /** Settlement policy when a step fails or is interrupted. Default: `'all-settled'`. */
  settlement?: 'fail-fast' | 'all-settled';
  /** Default target element or selector for child steps that omit `target`. */
  target?: HTMLElement | string;
}

/** Step descriptor accepted by `parallel()`, supporting nested parallel groups. */
export type TypeFlowParallelStep =
  | TypeFlowStep
  | { kind: 'parallel'; steps: TypeFlowParallelStep[]; options?: TypeFlowParallelConfig };

/** Per-step settlement record returned in `TypeFlowParallelResult.results`. */
export type TypeFlowParallelStepResult =
  | { status: 'fulfilled' | 'interrupted'; value: TypeFlowResult | TypeFlowParallelResult }
  | { status: 'rejected'; reason: unknown };

/** Aggregate result resolved when a parallel step group settles. */
export interface TypeFlowParallelResult extends TypeFlowResult {
  /** Empty string for aggregate parallel results. */
  text: '';
  /** Ordered settlement results matching the input step indices. */
  results: TypeFlowParallelStepResult[];
}

/** Controller returned by `parallel()` for cancellation and awaiting settlement. */
export interface TypeFlowParallelController {
  /** Stops all active child controllers and pending waits immediately. */
  stop(): void;
  /** Resolves with the aggregate `TypeFlowParallelResult` once all workers settle. */
  promise: Promise<TypeFlowParallelResult>;
}

/** `TypeFlowEngine` augmented with the experimental `parallel()` method. */
export interface ExperimentalTypeFlowEngine extends TypeFlowEngine {
  /** Executes multiple TypeFlow steps concurrently with bounded concurrency. */
  parallel(
    steps: TypeFlowParallelStep[],
    options?: TypeFlowParallelConfig
  ): TypeFlowParallelController;
}

/** Constructs a nested `'parallel'` step descriptor. */
export function parallelStep(
  steps: TypeFlowParallelStep[],
  options?: TypeFlowParallelConfig
): TypeFlowParallelStep;

/** Creates a standalone `parallel()` runner bound to a `TypeFlowEngine` instance. */
export function createParallel(engine: TypeFlowEngine): ExperimentalTypeFlowEngine['parallel'];

/** Installs `engine.parallel` (and optionally `seq.parallel`) onto caller-provided objects. */
export function installParallel(
  engine: TypeFlowEngine,
  sequenceHelpers?: object
): ExperimentalTypeFlowEngine;
