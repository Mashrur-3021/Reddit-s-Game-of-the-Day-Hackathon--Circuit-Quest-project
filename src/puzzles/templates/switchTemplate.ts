import { evaluateCircuit } from "../../engine/CircuitEvaluator.ts";
import { setInputValue } from "../../engine/modifications.ts";
import type { Circuit, NodeId } from "../../engine/types.ts";
import { createRng } from "../random.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { SwitchPuzzle } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import {
  MAX_TREE_INPUTS,
  MAX_TREE_NOT_GATES,
  MIN_TREE_INPUTS,
  buildTreeCircuit,
} from "./treeCircuit.ts";

export const MIN_SWITCH_INPUTS = MIN_TREE_INPUTS;
export const MAX_SWITCH_INPUTS = MAX_TREE_INPUTS;
export const MAX_SWITCH_NOT_GATES = MAX_TREE_NOT_GATES;

export interface SwitchTemplateOptions {
  /** Id given to the generated puzzle. */
  id: string;
  /** Same seed and options always give the same puzzle. Must be an integer. */
  seed: number;
  /** Number of INPUT switches, 2 to 5. Default 3. */
  inputCount?: number;
  /** Number of NOT gates added on top of the inputCount - 1 two-input gates, 0 to 3. Default 1. */
  notGates?: number;
}

export interface SwitchBundle {
  puzzle: SwitchPuzzle;
  solution: Circuit;
}

export type SwitchTemplateResult =
  | { ok: true; bundle: SwitchBundle }
  | { ok: false; errors: string[] };

function outputOf(circuit: Circuit): boolean | undefined {
  const result = evaluateCircuit(circuit);
  return result.ok ? result.values.get("out") : undefined;
}

/** Flips the chosen inputs of the solved circuit. */
function flipInputs(circuit: Circuit, ids: NodeId[]): Circuit | undefined {
  let current = circuit;
  for (const id of ids) {
    const node = current.nodes.find((n) => n.id === id);
    if (!node || node.kind !== "INPUT") return undefined;
    const next = setInputValue(current, id, !node.value);
    if (!next.ok) return undefined;
    current = next.circuit;
  }
  return current;
}

function checkOptions(options: SwitchTemplateOptions): string[] {
  const errors: string[] = [];
  const { id, seed, inputCount = 3, notGates = 1 } = options;
  if (id.trim() === "") errors.push("Puzzle id must not be empty");
  if (!Number.isInteger(seed)) errors.push("seed must be an integer");
  if (
    !Number.isInteger(inputCount) ||
    inputCount < MIN_SWITCH_INPUTS ||
    inputCount > MAX_SWITCH_INPUTS
  ) {
    errors.push(`inputCount must be an integer from ${MIN_SWITCH_INPUTS} to ${MAX_SWITCH_INPUTS}`);
  }
  if (!Number.isInteger(notGates) || notGates < 0 || notGates > MAX_SWITCH_NOT_GATES) {
    errors.push(`notGates must be an integer from 0 to ${MAX_SWITCH_NOT_GATES}`);
  }
  return errors;
}

/**
 * Solution-first SWITCH puzzle: build a solved circuit, read its output as the goal,
 * then flip some inputs so the output no longer matches.
 * The result is checked by validatePuzzleBundle before it is returned.
 */
export function generateSwitchPuzzle(options: SwitchTemplateOptions): SwitchTemplateResult {
  const optionErrors = checkOptions(options);
  if (optionErrors.length > 0) return { ok: false, errors: optionErrors };

  const { id, seed, inputCount = 3, notGates = 1 } = options;
  const rng = createRng(seed);

  const solution = buildTreeCircuit(rng, inputCount, notGates);
  const expected = outputOf(solution);
  if (expected === undefined) {
    return { ok: false, errors: ["Generated solution circuit could not be evaluated"] };
  }

  // Try every non-empty set of flips in random order until the output changes.
  const inputIds = solution.nodes.filter((n) => n.kind === "INPUT").map((n) => n.id);
  const masks = rng.shuffle(Array.from({ length: 2 ** inputCount - 1 }, (_, i) => i + 1));
  let initialCircuit: Circuit | undefined;
  for (const mask of masks) {
    const flipped = flipInputs(
      solution,
      inputIds.filter((_, position) => ((mask >> position) & 1) === 1),
    );
    if (flipped && outputOf(flipped) !== expected) {
      initialCircuit = flipped;
      break;
    }
  }
  if (!initialCircuit) {
    return { ok: false, errors: ["No input flips change the output of the generated circuit"] };
  }

  const bundle: SwitchBundle = {
    puzzle: {
      id,
      type: PuzzleType.SWITCH,
      initialCircuit,
      objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected },
    },
    solution,
  };

  const validation = validatePuzzleBundle(bundle);
  if (!validation.valid) return { ok: false, errors: validation.errors };
  return { ok: true, bundle };
}
