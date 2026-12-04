import { setGateType } from "../../engine/modifications.ts";
import type { Circuit, GateType, NodeId } from "../../engine/types.ts";
import { checkObjective, computeTruthTable } from "../objective.ts";
import { createRng } from "../random.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { GatePuzzle, TruthTableObjective } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import {
  BINARY_GATES,
  MAX_TREE_INPUTS,
  MAX_TREE_NOT_GATES,
  MIN_TREE_INPUTS,
  buildTreeCircuit,
} from "./treeCircuit.ts";

export const MIN_GATE_INPUTS = MIN_TREE_INPUTS;
export const MAX_GATE_INPUTS = MAX_TREE_INPUTS;
export const MAX_GATE_NOT_GATES = MAX_TREE_NOT_GATES;

export interface GateTemplateOptions {
  /** Id given to the generated puzzle. */
  id: string;
  /** Same seed and options always give the same puzzle. Must be an integer. */
  seed: number;
  /** Number of INPUT nodes, 2 to 5. Default 3. */
  inputCount?: number;
  /** Number of NOT gates added on top of the inputCount - 1 two-input gates, 0 to 3. Default 1. */
  notGates?: number;
  /**
   * How many two-input gates start with the wrong type, 1 to inputCount - 1. Default 1.
   * Best effort: if no wrong setup with exactly this many wrong gates fails the truth table,
   * the closest count that does is used.
   */
  wrongGates?: number;
}

export interface GateBundle {
  puzzle: GatePuzzle;
  solution: Circuit;
}

export type GateTemplateResult =
  | { ok: true; bundle: GateBundle }
  | { ok: false; errors: string[] };

interface Candidate {
  circuit: Circuit;
  changes: number;
}

function checkOptions(options: GateTemplateOptions): string[] {
  const errors: string[] = [];
  const { id, seed, inputCount = 3, notGates = 1, wrongGates = 1 } = options;
  const inputCountOk =
    Number.isInteger(inputCount) && inputCount >= MIN_GATE_INPUTS && inputCount <= MAX_GATE_INPUTS;
  if (id.trim() === "") errors.push("Puzzle id must not be empty");
  if (!Number.isInteger(seed)) errors.push("seed must be an integer");
  if (!inputCountOk) {
    errors.push(`inputCount must be an integer from ${MIN_GATE_INPUTS} to ${MAX_GATE_INPUTS}`);
  }
  if (!Number.isInteger(notGates) || notGates < 0 || notGates > MAX_GATE_NOT_GATES) {
    errors.push(`notGates must be an integer from 0 to ${MAX_GATE_NOT_GATES}`);
  }
  if (inputCountOk && (!Number.isInteger(wrongGates) || wrongGates < 1 || wrongGates > inputCount - 1)) {
    errors.push(`wrongGates must be an integer from 1 to ${inputCount - 1}`);
  }
  return errors;
}

/**
 * Every way to give the two-input gates different types from the solution,
 * keeping only those that fail the objective.
 * NOT gates never change: it is the only one-input gate, so no same-arity swap exists.
 */
function findWrongSetups(
  solution: Circuit,
  objective: TruthTableObjective,
  binaryGateIds: NodeId[],
): Candidate[] {
  const solved = new Map<NodeId, GateType>();
  for (const node of solution.nodes) {
    if (node.kind === "GATE") solved.set(node.id, node.gateType);
  }

  const candidates: Candidate[] = [];
  const total = BINARY_GATES.length ** binaryGateIds.length;
  for (let index = 0; index < total; index++) {
    let circuit = solution;
    let changes = 0;
    let remaining = index;
    let valid = true;
    for (const id of binaryGateIds) {
      const gateType = BINARY_GATES[remaining % BINARY_GATES.length]!;
      remaining = Math.floor(remaining / BINARY_GATES.length);
      if (gateType === solved.get(id)) continue;
      const next = setGateType(circuit, id, gateType);
      if (!next.ok) {
        valid = false;
        break;
      }
      circuit = next.circuit;
      changes++;
    }
    if (!valid || changes === 0) continue;
    const result = checkObjective(circuit, objective);
    if (result.ok && !result.satisfied) candidates.push({ circuit, changes });
  }
  return candidates;
}

/**
 * Solution-first GATE puzzle: build a solved circuit, take its full truth table as the goal,
 * then change the type of some two-input gates (AND, OR, XOR swapped among themselves)
 * so the truth table no longer matches. Wiring and input values stay as they are.
 * The result is checked by validatePuzzleBundle before it is returned.
 */
export function generateGatePuzzle(options: GateTemplateOptions): GateTemplateResult {
  const optionErrors = checkOptions(options);
  if (optionErrors.length > 0) return { ok: false, errors: optionErrors };

  const { id, seed, inputCount = 3, notGates = 1, wrongGates = 1 } = options;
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

  const binaryGateIds = solution.nodes
    .filter((n) => n.kind === "GATE" && n.gateType !== "NOT")
    .map((n) => n.id);

  // Shuffle first so ties are broken by the seed, then prefer the count closest to the request.
  const wrongSetups = rng
    .shuffle(findWrongSetups(solution, objective, binaryGateIds))
    .sort((a, b) => Math.abs(a.changes - wrongGates) - Math.abs(b.changes - wrongGates));
  const chosen = wrongSetups[0];
  if (!chosen) {
    return { ok: false, errors: ["No gate change makes the generated circuit fail its truth table"] };
  }

  const bundle: GateBundle = {
    puzzle: {
      id,
      type: PuzzleType.GATE,
      initialCircuit: chosen.circuit,
      objective,
    },
    solution,
  };

  const validation = validatePuzzleBundle(bundle);
  if (!validation.valid) return { ok: false, errors: validation.errors };
  return { ok: true, bundle };
}
