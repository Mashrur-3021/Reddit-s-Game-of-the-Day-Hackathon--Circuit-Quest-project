import type { Circuit } from "../engine/types.ts";
import { connectionExample } from "./fixtures/connectionExample.ts";
import { gateExample } from "./fixtures/gateExample.ts";
import { switchExample } from "./fixtures/switchExample.ts";
import { generateConnectionPuzzle } from "./templates/connectionTemplate.ts";
import { generateGatePuzzle } from "./templates/gateTemplate.ts";
import { generateSwitchPuzzle } from "./templates/switchTemplate.ts";
import { PuzzleType } from "./types.ts";
import type { Puzzle, PuzzleBundle } from "./types.ts";

/** GATE and CONNECTION show a truth table of 2^inputs rows; 4 inputs = 16 rows is the UI maximum. */
export const MAX_TABLE_INPUTS = 4;
export const DEFAULT_INPUT_COUNT = 3;
export const DEFAULT_NOT_GATES = 1;
export const DEFAULT_WRONG_PARTS = 1;

/** Menu entry for a curated puzzle. */
export interface PuzzleInfo {
  id: string;
  type: PuzzleType;
  title: string;
  inputCount: number;
}

/** Options each mechanic accepts when generating. Anything left out uses the default. */
export interface OptionsByType {
  [PuzzleType.SWITCH]: { inputCount?: number; notGates?: number };
  [PuzzleType.GATE]: { inputCount?: number; notGates?: number; wrongGates?: number };
  [PuzzleType.CONNECTION]: { inputCount?: number; notGates?: number; wrongWires?: number };
}

export type OptionsFor<T extends PuzzleType> = OptionsByType[T];

export type GeneratedPuzzleResult =
  | { ok: true; puzzle: Puzzle }
  | { ok: false; errors: string[] };

const CURATED: ReadonlyArray<{ title: string; bundle: PuzzleBundle }> = [
  { title: "Flip the switch", bundle: switchExample },
  { title: "Fix the gate", bundle: gateExample },
  { title: "Move the wire", bundle: connectionExample },
];

const ALLOWED_OPTIONS: Record<PuzzleType, readonly string[]> = {
  [PuzzleType.SWITCH]: ["inputCount", "notGates"],
  [PuzzleType.GATE]: ["inputCount", "notGates", "wrongGates"],
  [PuzzleType.CONNECTION]: ["inputCount", "notGates", "wrongWires"],
};

function countInputs(circuit: Circuit): number {
  return circuit.nodes.filter((node) => node.kind === "INPUT").length;
}

/** The scene gets its own copy, so changing it never touches the registry. */
function copyOf(puzzle: Puzzle): Puzzle {
  return structuredClone(puzzle);
}

/** Menu list of the curated puzzles, in display order. */
export function listPuzzles(): PuzzleInfo[] {
  return CURATED.map(({ title, bundle }) => ({
    id: bundle.puzzle.id,
    type: bundle.puzzle.type,
    title,
    inputCount: countInputs(bundle.puzzle.initialCircuit),
  }));
}

/** A curated puzzle by id, or undefined. The known solution is never included. */
export function getPuzzleById(id: string): Puzzle | undefined {
  const entry = CURATED.find(({ bundle }) => bundle.puzzle.id === id);
  return entry ? copyOf(entry.bundle.puzzle) : undefined;
}

/**
 * Generates a puzzle of one mechanic from a seed. The same type, seed and options
 * always give the same puzzle, so a daily seed gives everyone the same puzzle.
 * The known solution is never included.
 *
 * GATE and CONNECTION puzzles allow at most MAX_TABLE_INPUTS inputs so the truth table fits the screen.
 */
export function generatePuzzle<T extends PuzzleType>(
  type: T,
  seed: number,
  options?: OptionsFor<T>,
): GeneratedPuzzleResult {
  const given: Record<string, number | undefined> = { ...options };
  const unknown = Object.keys(given).filter((key) => !ALLOWED_OPTIONS[type].includes(key));
  if (unknown.length > 0) {
    return { ok: false, errors: unknown.map((key) => `Option ${key} does not apply to ${type}`) };
  }

  const inputCount = given.inputCount ?? DEFAULT_INPUT_COUNT;
  const notGates = given.notGates ?? DEFAULT_NOT_GATES;
  const prefix = `${type.toLowerCase()}-${seed}-i${inputCount}n${notGates}`;

  if (type !== PuzzleType.SWITCH && inputCount > MAX_TABLE_INPUTS) {
    return {
      ok: false,
      errors: [`${type} puzzles allow at most ${MAX_TABLE_INPUTS} inputs (truth table size)`],
    };
  }

  switch (type) {
    case PuzzleType.SWITCH: {
      const result = generateSwitchPuzzle({ id: prefix, seed, inputCount, notGates });
      return result.ok ? { ok: true, puzzle: result.bundle.puzzle } : result;
    }
    case PuzzleType.GATE: {
      const wrongGates = given.wrongGates ?? DEFAULT_WRONG_PARTS;
      const result = generateGatePuzzle({
        id: `${prefix}w${wrongGates}`,
        seed,
        inputCount,
        notGates,
        wrongGates,
      });
      return result.ok ? { ok: true, puzzle: result.bundle.puzzle } : result;
    }
    case PuzzleType.CONNECTION: {
      const wrongWires = given.wrongWires ?? DEFAULT_WRONG_PARTS;
      const result = generateConnectionPuzzle({
        id: `${prefix}w${wrongWires}`,
        seed,
        inputCount,
        notGates,
        wrongWires,
      });
      return result.ok ? { ok: true, puzzle: result.bundle.puzzle } : result;
    }
    default:
      return { ok: false, errors: [`Unknown puzzle type: ${String(type)}`] };
  }
}
