import type { Circuit } from "../engine/types.ts";
import { connectionExample } from "./fixtures/connectionExample.ts";
import { gateExample } from "./fixtures/gateExample.ts";
import { switchExample } from "./fixtures/switchExample.ts";
import { TEMPLATES, templateByIndex, templateCount } from "./templates/designedTemplates.ts";
import { PuzzleType } from "./types.ts";
import type { Puzzle } from "./types.ts";
import { selectDailyPuzzle, type DailyPuzzle, PUZZLE_GENERATOR_VERSION } from "./dailyPuzzle.ts";

export { selectDailyPuzzle, type DailyPuzzle, PUZZLE_GENERATOR_VERSION };

const FIXTURES = [
  { title: "Reactor Power", bundle: switchExample },
  { title: "Parity Check", bundle: gateExample },
  { title: "Cooling Interlock", bundle: connectionExample },
] as const;

/** Menu entry for a puzzle. Players never choose size, gate count, or mechanic. */
export interface PuzzleInfo {
  readonly id: string;
  readonly type: PuzzleType;
  readonly title: string;
}

/** A puzzle together with one known solved circuit. The game itself only needs `puzzle`. */
export interface PuzzleBundle {
  readonly puzzle: Puzzle;
  readonly solution: Circuit;
}

/** Menu list of the designed templates, in display order. */
export function listPuzzles(): PuzzleInfo[] {
  return TEMPLATES.map(({ title, bundle }) => ({
    id: bundle.puzzle.id,
    type: bundle.puzzle.type,
    title,
  }));
}

/** The mechanic-specific example fixtures, in display order. */
export function listFixturePuzzles(): PuzzleInfo[] {
  return FIXTURES.map(({ title, bundle }) => ({
    id: bundle.puzzle.id,
    type: bundle.puzzle.type,
    title,
  }));
}

/** A fixture puzzle for the requested mechanic, or undefined. */
export function getFixturePuzzle(type: PuzzleType): Puzzle | undefined {
  const entry = FIXTURES.find(({ bundle }) => bundle.puzzle.type === type);
  return entry ? structuredClone(entry.bundle.puzzle) : undefined;
}

/** A registered puzzle by id, or undefined. The known solution is never included. */
export function getPuzzleById(id: string): Puzzle | undefined {
  const entry = TEMPLATES.find(({ bundle }) => bundle.puzzle.id === id);
  if (entry) return structuredClone(entry.bundle.puzzle);
  const fixture = FIXTURES.find(({ bundle }) => bundle.puzzle.id === id);
  return fixture ? structuredClone(fixture.bundle.puzzle) : undefined;
}

/** The puzzle-generator version used for daily selection. */
export const PUZZLE_VERSION = PUZZLE_GENERATOR_VERSION;

export { templateCount, templateByIndex };
