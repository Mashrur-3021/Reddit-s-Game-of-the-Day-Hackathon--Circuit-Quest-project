import { getGateInputCount } from "../engine/GraphUtils.ts";
import type { Circuit, CircuitNode, NodeId } from "../engine/types.ts";
import { checkObjective } from "./objective.ts";
import { ObjectiveType, PuzzleType } from "./types.ts";
import type { Puzzle, PuzzleBundle } from "./types.ts";

export interface PuzzleValidationResult {
  valid: boolean;
  errors: string[];
}

/** The one objective kind each mechanic is allowed to use. */
const OBJECTIVE_FOR_PUZZLE: Record<PuzzleType, ObjectiveType> = {
  [PuzzleType.SWITCH]: ObjectiveType.OUTPUT_STATE,
  [PuzzleType.GATE]: ObjectiveType.TRUTH_TABLE,
  [PuzzleType.CONNECTION]: ObjectiveType.TRUTH_TABLE,
};

interface CircuitDiff {
  /** Problems that make the two circuits unrelated (nodes added, removed or retyped). */
  errors: string[];
  inputsChanged: NodeId[];
  gatesChanged: NodeId[];
  connectionsChanged: boolean;
}

function connectionKeys(circuit: Circuit): Set<string> {
  return new Set(circuit.connections.map((c) => `${c.from}->${c.to}:${c.toPort}`));
}

function sameSet(a: Set<string>, b: Set<string>): boolean {
  return a.size === b.size && [...a].every((key) => b.has(key));
}

/** What changed between the starting circuit and the solved circuit. */
function diffCircuits(initial: Circuit, solution: Circuit): CircuitDiff {
  const errors: string[] = [];
  const inputsChanged: NodeId[] = [];
  const gatesChanged: NodeId[] = [];

  const solutionById = new Map<NodeId, CircuitNode>(solution.nodes.map((n) => [n.id, n]));
  const initialIds = new Set(initial.nodes.map((n) => n.id));

  for (const node of initial.nodes) {
    const other = solutionById.get(node.id);
    if (!other) {
      errors.push(`Solution is missing node ${node.id}`);
      continue;
    }
    if (other.kind !== node.kind) {
      errors.push(`Solution changes the kind of node ${node.id}`);
      continue;
    }
    if (other.label !== node.label) {
      errors.push(`Solution changes the label of node ${node.id}`);
    }
    if (node.kind === "INPUT" && other.kind === "INPUT" && node.value !== other.value) {
      inputsChanged.push(node.id);
    }
    if (node.kind === "GATE" && other.kind === "GATE" && node.gateType !== other.gateType) {
      gatesChanged.push(node.id);
      if (getGateInputCount(node.gateType) !== getGateInputCount(other.gateType)) {
        errors.push(`Solution changes gate ${node.id} to a gate with a different input count`);
      }
    }
  }
  for (const node of solution.nodes) {
    if (!initialIds.has(node.id)) errors.push(`Solution adds node ${node.id}`);
  }

  const connectionsChanged = !sameSet(connectionKeys(initial), connectionKeys(solution));
  return { errors, inputsChanged, gatesChanged, connectionsChanged };
}

/** The solution may change only what the puzzle's mechanic lets the player change. */
function checkMechanic(puzzle: Puzzle, diff: CircuitDiff): string[] {
  const errors: string[] = [];
  const expect = (condition: boolean, message: string) => {
    if (!condition) errors.push(message);
  };

  switch (puzzle.type) {
    case PuzzleType.SWITCH:
      expect(diff.inputsChanged.length > 0, "SWITCH solution must flip at least one input");
      expect(diff.gatesChanged.length === 0, "SWITCH solution must not change any gate type");
      expect(!diff.connectionsChanged, "SWITCH solution must not change any connection");
      break;
    case PuzzleType.GATE:
      expect(diff.gatesChanged.length > 0, "GATE solution must change at least one gate type");
      expect(diff.inputsChanged.length === 0, "GATE solution must not change any input value");
      expect(!diff.connectionsChanged, "GATE solution must not change any connection");
      break;
    case PuzzleType.CONNECTION:
      expect(diff.connectionsChanged, "CONNECTION solution must change at least one connection");
      expect(diff.inputsChanged.length === 0, "CONNECTION solution must not change any input value");
      expect(diff.gatesChanged.length === 0, "CONNECTION solution must not change any gate type");
      break;
  }
  return errors;
}

/**
 * Checks a puzzle on its own, without a known solution:
 * the starting circuit is valid, the objective fits the mechanic and the circuit,
 * and the puzzle is not already solved.
 */
export function validatePuzzle(puzzle: Puzzle): PuzzleValidationResult {
  const errors: string[] = [];

  if (puzzle.id.trim() === "") errors.push("Puzzle id must not be empty");

  const expectedObjective = OBJECTIVE_FOR_PUZZLE[puzzle.type];
  if (!expectedObjective) {
    errors.push(`Unknown puzzle type: ${String(puzzle.type)}`);
  } else if (puzzle.objective.type !== expectedObjective) {
    errors.push(
      `${puzzle.type} puzzle must use a ${expectedObjective} objective, not ${puzzle.objective.type}`,
    );
  }

  // Also catches an invalid circuit, an unknown output and a malformed truth table.
  const initial = checkObjective(puzzle.initialCircuit, puzzle.objective);
  if (!initial.ok) {
    errors.push(...initial.errors.map((e) => `Initial circuit: ${e}`));
  } else if (initial.satisfied) {
    errors.push("Puzzle is already solved by its initial circuit");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Checks a puzzle together with its known solution:
 * everything validatePuzzle checks, plus the solution meets the objective
 * and differs from the start only by the puzzle's own mechanic.
 */
export function validatePuzzleBundle(bundle: PuzzleBundle): PuzzleValidationResult {
  const { puzzle, solution } = bundle;
  const errors = [...validatePuzzle(puzzle).errors];

  const solved = checkObjective(solution, puzzle.objective);
  if (!solved.ok) {
    errors.push(...solved.errors.map((e) => `Solution: ${e}`));
  } else if (!solved.satisfied) {
    errors.push("Solution does not satisfy the objective");
  }

  const diff = diffCircuits(puzzle.initialCircuit, solution);
  errors.push(...diff.errors);
  if (diff.errors.length === 0) errors.push(...checkMechanic(puzzle, diff));

  return { valid: errors.length === 0, errors };
}
