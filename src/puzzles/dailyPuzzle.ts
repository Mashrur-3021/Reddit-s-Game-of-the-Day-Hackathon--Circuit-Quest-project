import type { Puzzle } from "./types.ts";
import { TEMPLATES } from "./templates/designedTemplates.ts";
import { validatePuzzleBundle } from "./validatePuzzle.ts";

/** Current version used by callers selecting the daily challenge. */
export const PUZZLE_GENERATOR_VERSION = 1;

const DAILY_PUZZLE_IDS_BY_VERSION: Readonly<Record<number, readonly string[]>> = {
  1: [
    "tmpl-switch-relay",
    "tmpl-switch-alarm",
    "tmpl-switch-lamp",
    "tmpl-gate-decoder",
    "tmpl-gate-mute",
    "tmpl-wire-wiring",
    "tmpl-wire-reroute",
  ],
};

export interface DailyPuzzle {
  /** The puzzle handed to the player (the known solution is never included). */
  readonly puzzle: Puzzle;
  /** The UTC date this puzzle is valid for (YYYY-MM-DD). */
  readonly date: string;
  /** The puzzle-generator version used to select this puzzle. */
  readonly version: number;
}

/** The UTC calendar date for this instant, in YYYY-MM-DD form. */
export function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Version-one selection hash. Keep unchanged to preserve historical selections. */
function hashStringV1(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Selects a daily puzzle by UTC date and a supported generator version.
 * Each version pins its ordered puzzle IDs; keep old IDs and puzzle definitions
 * unchanged, and add a new version entry rather than editing historical entries.
 */
export function selectDailyPuzzle(date: Date, version: number): DailyPuzzle {
  const key = utcDateKey(date);
  const puzzleIds = DAILY_PUZZLE_IDS_BY_VERSION[version];
  if (!Number.isSafeInteger(version) || !puzzleIds) {
    throw new Error(`Unsupported daily puzzle version: ${version}`);
  }

  const index = Math.abs(hashStringV1(`${key}:${version}:1`)) % puzzleIds.length;
  const puzzleId = puzzleIds[index];
  const template = TEMPLATES.find(({ bundle }) => bundle.puzzle.id === puzzleId);
  if (!template) {
    throw new Error(`Daily puzzle "${puzzleId}" for version ${version} is missing from the registry`);
  }
  const bundle = template.bundle;

  const validation = validatePuzzleBundle(bundle);
  if (!validation.valid) {
    throw new Error(
      `Designed template "${template.title}" failed validation: ${validation.errors.join("; ")}`,
    );
  }

  return {
    puzzle: structuredClone(bundle.puzzle),
    date: key,
    version,
  };
}
