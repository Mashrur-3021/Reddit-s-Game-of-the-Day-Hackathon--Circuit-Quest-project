import { validateCircuit } from "../../engine/CircuitValidator.ts";
import type { Circuit, NodeId } from "../../engine/types.ts";
import { checkObjective, computeTruthTable } from "../objective.ts";
import { createRng } from "../random.ts";
import type { Rng } from "../random.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { ConnectionPuzzle, TruthTableObjective } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import {
  MAX_TREE_INPUTS,
  MAX_TREE_NOT_GATES,
  MIN_TREE_INPUTS,
  buildTreeCircuit,
} from "./treeCircuit.ts";

export const MIN_CONNECTION_INPUTS = MIN_TREE_INPUTS;
export const MAX_CONNECTION_INPUTS = MAX_TREE_INPUTS;
export const MAX_CONNECTION_NOT_GATES = MAX_TREE_NOT_GATES;
export const MAX_WRONG_WIRES = 3;

/** Random rewiring attempts per wrong-wire count before the next count is tried. */
const MAX_ATTEMPTS = 400;

export interface ConnectionTemplateOptions {
  /** Id given to the generated puzzle. */
  id: string;
  /** Same seed and options always give the same puzzle. Must be an integer. */
  seed: number;
  /** Number of INPUT nodes, 2 to 5. Default 3. */
  inputCount?: number;
  /** Number of NOT gates added on top of the inputCount - 1 two-input gates, 0 to 3. Default 1. */
  notGates?: number;
  /**
   * How many wires start plugged into the wrong source, 1 to 3. Default 1.
   * Best effort: if no wrong setup with exactly this many wrong wires is found,
   * the closest count that works is used.
   */
  wrongWires?: number;
}

export interface ConnectionBundle {
  puzzle: ConnectionPuzzle;
  solution: Circuit;
}

export type ConnectionTemplateResult =
  | { ok: true; bundle: ConnectionBundle }
  | { ok: false; errors: string[] };

function checkOptions(options: ConnectionTemplateOptions): string[] {
  const errors: string[] = [];
  const { id, seed, inputCount = 3, notGates = 1, wrongWires = 1 } = options;
  if (id.trim() === "") errors.push("Puzzle id must not be empty");
  if (!Number.isInteger(seed)) errors.push("seed must be an integer");
  if (
    !Number.isInteger(inputCount) ||
    inputCount < MIN_CONNECTION_INPUTS ||
    inputCount > MAX_CONNECTION_INPUTS
  ) {
    errors.push(
      `inputCount must be an integer from ${MIN_CONNECTION_INPUTS} to ${MAX_CONNECTION_INPUTS}`,
    );
  }
  if (!Number.isInteger(notGates) || notGates < 0 || notGates > MAX_CONNECTION_NOT_GATES) {
    errors.push(`notGates must be an integer from 0 to ${MAX_CONNECTION_NOT_GATES}`);
  }
  if (!Number.isInteger(wrongWires) || wrongWires < 1 || wrongWires > MAX_WRONG_WIRES) {
    errors.push(`wrongWires must be an integer from 1 to ${MAX_WRONG_WIRES}`);
  }
  return errors;
}

/** Counts to try, nearest the request first: 2 -> 2, 1, 3. */
function countsToTry(wanted: number): number[] {
  const counts = [wanted];
  for (let c = wanted - 1; c >= 1; c--) counts.push(c);
  for (let c = wanted + 1; c <= MAX_WRONG_WIRES; c++) counts.push(c);
  return counts;
}

/**
 * Plugs `count` randomly chosen wires into a different source (an INPUT or a gate).
 * Each wire keeps its destination gate and port, so every port stays filled.
 * Returns a circuit that is valid (no loops) but fails the objective, or undefined.
 */
function rewire(
  rng: Rng,
  solution: Circuit,
  objective: TruthTableObjective,
  count: number,
): Circuit | undefined {
  const sources = solution.nodes.filter((n) => n.kind !== "OUTPUT").map((n) => n.id);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const newSource = new Map<string, NodeId>();
    for (const connection of rng.shuffle(solution.connections).slice(0, count)) {
      const options = sources.filter((id) => id !== connection.from && id !== connection.to);
      if (options.length > 0) newSource.set(connection.id, rng.pick(options));
    }
    if (newSource.size !== count) continue;

    const candidate: Circuit = {
      ...solution,
      connections: solution.connections.map((c) =>
        newSource.has(c.id) ? { ...c, from: newSource.get(c.id)! } : c,
      ),
    };
    if (!validateCircuit(candidate).valid) continue;
    const result = checkObjective(candidate, objective);
    if (result.ok && !result.satisfied) return candidate;
  }
  return undefined;
}

/**
 * Solution-first CONNECTION puzzle: build a solved circuit, take its full truth table as the goal,
 * then plug some wires into the wrong source so the truth table no longer matches.
 * Nodes, gate types, input values and every wire's destination stay as they are.
 * The result is checked by validatePuzzleBundle before it is returned.
 */
export function generateConnectionPuzzle(
  options: ConnectionTemplateOptions,
): ConnectionTemplateResult {
  const optionErrors = checkOptions(options);
  if (optionErrors.length > 0) return { ok: false, errors: optionErrors };

  const { id, seed, inputCount = 3, notGates = 1, wrongWires = 1 } = options;
  const rng = createRng(seed);

  const solution = buildTreeCircuit(rng, inputCount, notGates);
  const inputIds = solution.nodes.filter((n) => n.kind === "INPUT").map((n) => n.id);
  const table = computeTruthTable(solution, "out", inputIds);
  if (!table.ok) return { ok: false, errors: table.errors };

  const objective: TruthTableObjective = {
    type: ObjectiveType.TRUTH_TABLE,
    outputId: "out",
    inputIds,
    rows: table.rows,
  };

  let initialCircuit: Circuit | undefined;
  for (const count of countsToTry(wrongWires)) {
    initialCircuit = rewire(rng, solution, objective, count);
    if (initialCircuit) break;
  }
  if (!initialCircuit) {
    return { ok: false, errors: ["No rewiring makes the generated circuit fail its truth table"] };
  }

  const bundle: ConnectionBundle = {
    puzzle: { id, type: PuzzleType.CONNECTION, initialCircuit, objective },
    solution,
  };

  const validation = validatePuzzleBundle(bundle);
  if (!validation.valid) return { ok: false, errors: validation.errors };
  return { ok: true, bundle };
}
