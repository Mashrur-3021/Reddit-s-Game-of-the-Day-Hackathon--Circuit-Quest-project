import type { Circuit, NodeId } from "../engine/types.ts";

/** Exactly one mechanic per puzzle. */
export const PuzzleType = {
  SWITCH: "SWITCH",
  GATE: "GATE",
  CONNECTION: "CONNECTION",
} as const;

export type PuzzleType = (typeof PuzzleType)[keyof typeof PuzzleType];

export const ObjectiveType = {
  OUTPUT_STATE: "OUTPUT_STATE",
  TRUTH_TABLE: "TRUTH_TABLE",
} as const;

export type ObjectiveType = (typeof ObjectiveType)[keyof typeof ObjectiveType];

/** The output must show `expected` for the circuit as it currently stands. */
export interface OutputStateObjective {
  type: typeof ObjectiveType.OUTPUT_STATE;
  outputId: NodeId;
  expected: boolean;
}

/** One row of a truth table: a value for every listed input, and the expected output. */
export interface TruthTableRow {
  inputs: Record<NodeId, boolean>;
  expected: boolean;
}

/** The output must match `expected` for every row, whatever the INPUT nodes currently hold. */
export interface TruthTableObjective {
  type: typeof ObjectiveType.TRUTH_TABLE;
  outputId: NodeId;
  inputIds: NodeId[];
  rows: TruthTableRow[];
}

export type Objective = OutputStateObjective | TruthTableObjective;

interface PuzzleBase {
  id: string;
  initialCircuit: Circuit;
}

/** Player flips input switches until the output matches. */
export interface SwitchPuzzle extends PuzzleBase {
  type: typeof PuzzleType.SWITCH;
  objective: OutputStateObjective;
}

/** Player changes gate types (same arity only) until the circuit matches the truth table. */
export interface GatePuzzle extends PuzzleBase {
  type: typeof PuzzleType.GATE;
  objective: TruthTableObjective;
}

/** Player rewires connections until the circuit matches the truth table. */
export interface ConnectionPuzzle extends PuzzleBase {
  type: typeof PuzzleType.CONNECTION;
  objective: TruthTableObjective;
}

export type Puzzle = SwitchPuzzle | GatePuzzle | ConnectionPuzzle;

/**
 * A puzzle together with one known solved circuit.
 * Used by generators, fixtures and tests. The game itself only needs `puzzle`.
 */
export interface PuzzleBundle {
  puzzle: Puzzle;
  solution: Circuit;
}
