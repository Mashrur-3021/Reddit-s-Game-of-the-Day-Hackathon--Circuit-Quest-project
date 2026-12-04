import type { Circuit, Puzzle } from "../engine/types.ts";

export { ObjectiveType, PuzzleType } from "../engine/types.ts";
export type {
  GatePuzzle,
  ConnectionPuzzle,
  Objective,
  OutputStateObjective,
  Puzzle,
  PuzzleId,
  PuzzleObjective,
  SwitchPuzzle,
} from "../engine/types.ts";

/**
 * A puzzle together with one known solved circuit.
 * Used by templates, fixtures and tests. The game itself only needs `puzzle`.
 */
export type PuzzleBundle = {
  puzzle: Puzzle;
  solution: Circuit;
};
