import { isCircuitShape, validateCircuit } from "../engine/CircuitValidator.ts";
import {
  replaceConnectionSource,
  setGateType,
  setInputValue,
} from "../engine/modifications.ts";
import { GateType, ObjectiveType, PuzzleType } from "../engine/types.ts";
import type { Circuit, CircuitNode, NodeId } from "../engine/types.ts";
import { checkObjective } from "./objective.ts";
import { getGateInputCount } from "../engine/GraphUtils.ts";
import type { Objective, Puzzle } from "./types.ts";

export interface PuzzleValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CircuitDiff {
  errors: string[];
  inputsChanged: NodeId[];
  gatesChanged: { id: NodeId; from: GateType; to: GateType }[];
  connectionsChanged: boolean;
  connectionSourcesChanged: number;
  destinationOrPortChanged: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPuzzleType(value: unknown): value is Puzzle["type"] {
  return Object.values(PuzzleType).some((type) => type === value);
}

function isObjectiveShape(value: unknown): value is Puzzle["objective"] {
  if (!isRecord(value)) return false;
  return (
    value.type === ObjectiveType.OUTPUT_STATE &&
    typeof value.outputId === "string" &&
    value.outputId.trim() !== "" &&
    typeof value.expected === "boolean"
  );
}

function isPuzzle(value: unknown): value is Puzzle {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isPuzzleType(value.type) &&
    isCircuitShape(value.initialCircuit) &&
    isObjectiveShape(value.objective)
  );
}

/** What changed between the starting circuit and the solved circuit. */
export function diffCircuits(initial: Circuit, solution: Circuit): CircuitDiff {
  const errors: string[] = [];
  const inputsChanged: NodeId[] = [];
  const gatesChanged: { id: NodeId; from: GateType; to: GateType }[] = [];

  const solutionById = new Map<NodeId, CircuitNode>(
    solution.nodes.map((n) => [n.id, n]),
  );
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
    if (
      node.kind === "GATE" &&
      other.kind === "GATE" &&
      node.gateType !== other.gateType
    ) {
      gatesChanged.push({ id: node.id, from: node.gateType, to: other.gateType });
      if (getGateInputCount(node.gateType) !== getGateInputCount(other.gateType)) {
        errors.push(`Solution changes gate ${node.id} to a gate with a different input count`);
      }
    }
  }
  for (const node of solution.nodes) {
    if (!initialIds.has(node.id)) errors.push(`Solution adds node ${node.id}`);
  }

  const initialConnsById = new Map(initial.connections.map((c) => [c.id, c]));
  const solutionConnsById = new Map(solution.connections.map((c) => [c.id, c]));
  let connectionIdsChanged = false;
  for (const connection of initial.connections) {
    if (!solutionConnsById.has(connection.id)) {
      errors.push(`Solution is missing connection ${connection.id}`);
      connectionIdsChanged = true;
    }
  }
  for (const connection of solution.connections) {
    if (!initialConnsById.has(connection.id)) {
      errors.push(`Solution adds connection ${connection.id}`);
      connectionIdsChanged = true;
    }
  }
  let destinationOrPortChanged = false;
  let connectionSourcesChanged = 0;
  for (const c of solution.connections) {
    const orig = initialConnsById.get(c.id);
    if (orig) {
      if (orig.from !== c.from) connectionSourcesChanged++;
      if (orig.to !== c.to || orig.toPort !== c.toPort) {
        destinationOrPortChanged = true;
      }
    }
  }

  const connectionsChanged =
    connectionSourcesChanged > 0 ||
    destinationOrPortChanged ||
    connectionIdsChanged;
  return {
    errors,
    inputsChanged,
    gatesChanged,
    connectionsChanged,
    connectionSourcesChanged,
    destinationOrPortChanged,
  };
}

/** The solution may change only what the puzzle's mechanic lets the player change. */
export function checkMechanic(puzzle: Puzzle, diff: CircuitDiff): string[] {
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
      for (const change of diff.gatesChanged) {
        expect(
          change.from !== GateType.NOT && change.to !== GateType.NOT,
          `GATE solution changes gate ${change.id} to/from NOT (no same-arity swap)`,
        );
      }
      break;
    case PuzzleType.CONNECTION:
      {
        expect(diff.connectionsChanged, "CONNECTION solution must change at least one connection");
        expect(
          diff.connectionSourcesChanged === 1,
          "CONNECTION solution must change exactly one connection source",
        );
        expect(
          !diff.destinationOrPortChanged,
          "CONNECTION solution must not change a connection destination or port",
        );
        expect(diff.inputsChanged.length === 0, "CONNECTION solution must not change any input value");
        expect(diff.gatesChanged.length === 0, "CONNECTION solution must not change any gate type");
      }
      break;
  }
  return errors;
}

/** All input nodes of a circuit. */
function inputIdsOf(circuit: Circuit): NodeId[] {
  return circuit.nodes
    .filter((node) => node.kind === "INPUT")
    .map((node) => node.id);
}

/** All binary (two-input) gates of a circuit. NOT gates are locked. */
function binaryGateIdsOf(circuit: Circuit): NodeId[] {
  return circuit.nodes
    .filter((node) => node.kind === "GATE" && node.gateType !== GateType.NOT)
    .map((node) => node.id);
}

const BINARY_GATES: readonly GateType[] = [GateType.AND, GateType.OR, GateType.XOR];

/** Every possible source node a wire can be moved to (any non-output node). */
function wireSourcesOf(circuit: Circuit): NodeId[] {
  return circuit.nodes.filter((node) => node.kind !== "OUTPUT").map((node) => node.id);
}

function trySwitchAssignments(
  circuit: Circuit,
  objective: Objective,
): { ok: true; achievable: boolean } | { ok: false; errors: string[] } {
  const ids = inputIdsOf(circuit);
  const total = 2 ** ids.length;
  for (let combo = 0; combo < total; combo++) {
    let next = circuit;
    let aborted = false;
    for (let i = 0; i < ids.length; i++) {
      const value = ((combo >> i) & 1) === 1;
      const result = setInputValue(next, ids[i]!, value);
      if (!result.ok) {
        aborted = true;
        break;
      }
      next = result.circuit;
    }
    if (aborted) continue;
    const result = checkObjective(next, objective);
    if (result.ok && result.satisfied) return { ok: true, achievable: true };
  }
  return { ok: true, achievable: false };
}

function tryGateAssignments(
  circuit: Circuit,
  objective: Objective,
): { ok: true; achievable: boolean } | { ok: false; errors: string[] } {
  const ids = binaryGateIdsOf(circuit);
  const total = BINARY_GATES.length ** ids.length;
  for (let index = 0; index < total; index++) {
    let next = circuit;
    let remaining = index;
    let aborted = false;
    for (const id of ids) {
      const gateType = BINARY_GATES[remaining % BINARY_GATES.length]!;
      remaining = Math.floor(remaining / BINARY_GATES.length);
      const result = setGateType(next, id, gateType);
      if (!result.ok) {
        aborted = true;
        break;
      }
      next = result.circuit;
    }
    if (aborted) continue;
    const result = checkObjective(next, objective);
    if (result.ok && result.satisfied) return { ok: true, achievable: true };
  }
  return { ok: true, achievable: false };
}

function tryWireMoves(
  circuit: Circuit,
  objective: Objective,
): { ok: true; achievable: boolean } | { ok: false; errors: string[] } {
  const sources = wireSourcesOf(circuit);
  for (const connection of circuit.connections) {
    for (const newSource of sources) {
      if (newSource === connection.from || newSource === connection.to) continue;
      const updated = replaceConnectionSource(circuit, connection.id, newSource);
      if (!updated.ok) continue;
      const result = checkObjective(updated.circuit, objective);
      if (result.ok && result.satisfied) return { ok: true, achievable: true };
    }
  }
  return { ok: true, achievable: false };
}

/**
 * Whether some edit the player is allowed to make reaches the objective.
 * Exhaustive but bounded: switch input combos (2^n), binary gate type combos (3^m),
 * or single-wire source moves. Designed puzzles are small enough for this.
 */
function objectiveAchievable(circuit: Circuit, puzzle: Puzzle): boolean {
  switch (puzzle.type) {
    case PuzzleType.SWITCH: {
      const r = trySwitchAssignments(circuit, puzzle.objective);
      if (!r.ok) return false;
      return r.achievable;
    }
    case PuzzleType.GATE: {
      const r = tryGateAssignments(circuit, puzzle.objective);
      if (!r.ok) return false;
      return r.achievable;
    }
    case PuzzleType.CONNECTION: {
      const r = tryWireMoves(circuit, puzzle.objective);
      if (!r.ok) return false;
      return r.achievable;
    }
  }
}

/**
 * Checks a puzzle on its own, without a known solution:
 * the starting circuit is valid, the objective points at a real output,
 * the puzzle is not already solved, and the objective is achievable.
 */
export function validatePuzzle(puzzle: unknown): PuzzleValidationResult {
  const errors: string[] = [];

  if (!isRecord(puzzle)) {
    return { valid: false, errors: ["Puzzle must be an object"] };
  }
  if (typeof puzzle.id !== "string" || puzzle.id.trim() === "") {
    errors.push("Puzzle id must not be empty");
  }
  if (!isPuzzleType(puzzle.type)) {
    errors.push(`Unknown puzzle type: ${String(puzzle.type)}`);
  }
  if (!isCircuitShape(puzzle.initialCircuit)) {
    errors.push("Initial circuit must contain valid node and connection structures");
  }
  if (!isObjectiveShape(puzzle.objective)) errors.push("Objective has an invalid shape");
  if (errors.length > 0 || !isPuzzle(puzzle)) return { valid: false, errors };

  const initial = validateCircuit(puzzle.initialCircuit);
  if (!initial.valid) {
    errors.push(...initial.errors.map((e) => `Initial circuit: ${e}`));
  } else {
    const read = checkObjective(puzzle.initialCircuit, puzzle.objective);
    if (!read.ok) {
      errors.push(...read.errors.map((e) => `Objective: ${e}`));
    } else if (read.satisfied) {
      errors.push("Puzzle is already solved by its initial circuit");
    }
  }

  if (errors.length === 0 && !objectiveAchievable(puzzle.initialCircuit, puzzle)) {
    errors.push("Objective is not achievable with the allowed player edits");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Checks a puzzle together with its known solution:
 * everything validatePuzzle checks, plus the solution meets the objective
 * and differs from the start only by the puzzle's own mechanic.
 */
export function validatePuzzleBundle(bundle: unknown): PuzzleValidationResult {
  if (!isRecord(bundle)) {
    return { valid: false, errors: ["Puzzle bundle must be an object"] };
  }

  const errors = [...validatePuzzle(bundle.puzzle).errors];
  if (!isPuzzle(bundle.puzzle)) return { valid: false, errors };
  if (!isCircuitShape(bundle.solution)) {
    errors.push("Solution must contain valid node and connection structures");
    return { valid: false, errors };
  }
  const puzzle = bundle.puzzle;
  const solution = bundle.solution;

  const solutionValid = validateCircuit(solution);
  if (!solutionValid.valid) {
    errors.push(...solutionValid.errors.map((e) => `Solution: ${e}`));
  } else {
    const solved = checkObjective(solution, puzzle.objective);
    if (!solved.ok) {
      errors.push(...solved.errors.map((e) => `Solution: ${e}`));
    } else if (!solved.satisfied) {
      errors.push("Solution does not satisfy the objective");
    }
  }

  const diff = diffCircuits(puzzle.initialCircuit, solution);
  errors.push(...diff.errors);
  errors.push(...checkMechanic(puzzle, diff));

  return { valid: errors.length === 0, errors };
}
