import { checkObjective } from '../../puzzles/objective.ts';
import { diffCircuits, checkMechanic } from '../../puzzles/validatePuzzle.ts';
import type { Puzzle } from '../../puzzles/types.ts';
import { isCircuitShape, validateCircuit } from '../../engine/CircuitValidator.ts';
import type { Circuit } from '../../engine/types.ts';

const STORAGE_PREFIX = 'circuit-quest:completion:v1:';
const RECORD_VERSION = 1;

export type CompletionRecord = {
  readonly puzzleId: string;
  readonly circuit: Circuit;
  readonly moves: number;
  readonly completedAt: number; // Unix timestamp (ms) when puzzle was completed
};

export type CompletionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function getLocalStorage(): CompletionStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function getStorageKey(puzzleId: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(puzzleId)}`;
}

function matchesPuzzleNodes(circuit: Circuit, puzzle: Puzzle): boolean {
  if (circuit.nodes.length !== puzzle.initialCircuit.nodes.length) return false;
  const expectedNodes = new Map(
    puzzle.initialCircuit.nodes.map((node) => [node.id, node.kind]),
  );
  return circuit.nodes.every((node) => expectedNodes.get(node.id) === node.kind);
}

function followsMechanicRules(circuit: Circuit, puzzle: Puzzle): boolean {
  const diff = diffCircuits(puzzle.initialCircuit, circuit);
  if (diff.errors.length > 0) return false;
  const mechanicErrors = checkMechanic(puzzle, diff);
  return mechanicErrors.length === 0;
}

export function saveCompletion(
  puzzle: Puzzle,
  circuit: Circuit,
  moves: number,
  storage: CompletionStorage | undefined = getLocalStorage(),
): boolean {
  if (
    !storage ||
    !Number.isInteger(moves) ||
    moves < 0 ||
    !isCircuitShape(circuit) ||
    !matchesPuzzleNodes(circuit, puzzle) ||
    !validateCircuit(circuit).valid ||
    !followsMechanicRules(circuit, puzzle)
  ) {
    return false;
  }
  const objective = checkObjective(circuit, puzzle.objective);
  if (!objective.ok || !objective.satisfied) return false;

  const record: CompletionRecord = {
    puzzleId: puzzle.id,
    circuit,
    moves,
    completedAt: Date.now(),
  };
  try {
    storage.setItem(
      getStorageKey(puzzle.id),
      JSON.stringify({ version: RECORD_VERSION, ...record }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadCompletion(
  puzzle: Puzzle,
  storage: CompletionStorage | undefined = getLocalStorage(),
): CompletionRecord | null {
  if (!storage) return null;

  let serialized: string | null;
  try {
    serialized = storage.getItem(getStorageKey(puzzle.id));
  } catch {
    return null;
  }
  if (!serialized) return null;

  try {
    const value: unknown = JSON.parse(serialized);
    if (
      typeof value !== 'object' ||
      value === null ||
      !('version' in value) ||
      value.version !== RECORD_VERSION ||
      !('puzzleId' in value) ||
      value.puzzleId !== puzzle.id ||
      !('moves' in value) ||
      typeof value.moves !== 'number' ||
      !Number.isInteger(value.moves) ||
      value.moves < 0 ||
      !('circuit' in value) ||
      !isCircuitShape(value.circuit) ||
      !matchesPuzzleNodes(value.circuit, puzzle) ||
      !validateCircuit(value.circuit).valid ||
      !followsMechanicRules(value.circuit, puzzle)
    ) {
      return null;
    }

    const record = value as { puzzleId: string; circuit: Circuit; moves: number; completedAt?: number };

    const objective = checkObjective(record.circuit, puzzle.objective);
    if (!objective.ok || !objective.satisfied) return null;

    return {
      puzzleId: record.puzzleId,
      circuit: record.circuit,
      moves: record.moves,
      completedAt: record.completedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearCompletion(
  puzzleId: string,
  storage: CompletionStorage | undefined = getLocalStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(getStorageKey(puzzleId));
    return true;
  } catch {
    return false;
  }
}
