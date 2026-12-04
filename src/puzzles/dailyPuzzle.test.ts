import assert from "node:assert/strict";
import { test } from "node:test";
import { selectDailyPuzzle, PUZZLE_GENERATOR_VERSION, utcDateKey } from "./dailyPuzzle.ts";
import { templateCount } from "./templates/designedTemplates.ts";
import type { DailyPuzzle } from "./dailyPuzzle.ts";
import { validatePuzzle } from "./validatePuzzle.ts";

test("utcDateKey returns YYYY-MM-DD in UTC regardless of local time", () => {
  assert.equal(utcDateKey(new Date(Date.UTC(2026, 11, 4))), "2026-12-04");
  assert.equal(utcDateKey(new Date(Date.UTC(2026, 0, 1))), "2026-01-01");
  assert.equal(utcDateKey(new Date(Date.UTC(2026, 11, 31))), "2026-12-31");
});

void test("utcDateKey changes at the UTC midnight boundary", () => {
  assert.equal(utcDateKey(new Date("2026-12-04T23:59:59.999Z")), "2026-12-04");
  assert.equal(utcDateKey(new Date("2026-12-05T00:00:00.000Z")), "2026-12-05");
});

test("selectDailyPuzzle returns a DailyPuzzle with date and version", () => {
  const d = new Date(Date.UTC(2026, 11, 4));
  const result: DailyPuzzle = selectDailyPuzzle(d, PUZZLE_GENERATOR_VERSION);
  assert.equal(result.date, "2026-12-04");
  assert.equal(result.version, PUZZLE_GENERATOR_VERSION);
  assert.ok(result.puzzle);
  assert.ok(result.puzzle.id);
  assert.ok(result.puzzle.initialCircuit);
  assert.ok(result.puzzle.objective);
});

test("the same UTC date and version always give the same puzzle", () => {
  const d1 = new Date(Date.UTC(2026, 11, 4));
  const d2 = new Date(Date.UTC(2026, 11, 4));
  const a = selectDailyPuzzle(d1, PUZZLE_GENERATOR_VERSION);
  const b = selectDailyPuzzle(d2, PUZZLE_GENERATOR_VERSION);
  assert.deepEqual(a, b);
});

void test("version one keeps its historical selection independent of the current version", () => {
  const date = new Date("2026-12-04T15:48:00.000Z");
  assert.equal(selectDailyPuzzle(date, 1).puzzle.id, "tmpl-gate-decoder");
});

test("different UTC dates give (mostly) different puzzles", () => {
  const seen = new Set<string>();
  for (let day = 0; day < 30; day++) {
    const d = new Date(Date.UTC(2026, 0, 1 + day));
    seen.add(selectDailyPuzzle(d, PUZZLE_GENERATOR_VERSION).puzzle.id);
  }
  assert.ok(seen.size > 1, `expected variety across days, got ${seen.size}`);
});

void test("an unsupported daily puzzle version is rejected", () => {
  const d = new Date(Date.UTC(2026, 11, 4));
  assert.throws(() => selectDailyPuzzle(d, 2), /Unsupported daily puzzle version: 2/);
});

test("every daily puzzle is valid and not already solved", () => {
  for (let day = 0; day < templateCount() * 3; day++) {
    const d = new Date(Date.UTC(2026, 0, 1 + day));
    const p = selectDailyPuzzle(d, PUZZLE_GENERATOR_VERSION);
    assert.deepEqual(validatePuzzle(p.puzzle), { valid: true, errors: [] }, p.puzzle.id);
  }
});
