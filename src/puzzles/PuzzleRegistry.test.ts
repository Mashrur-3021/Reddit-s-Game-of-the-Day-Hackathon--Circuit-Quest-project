import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getPuzzleById,
  getFixturePuzzle,
  listFixturePuzzles,
  listPuzzles,
  selectDailyPuzzle,
  PUZZLE_VERSION,
  templateCount,
} from "./PuzzleRegistry.ts";
import { PuzzleType } from "./types.ts";
import { validatePuzzle } from "./validatePuzzle.ts";
import { utcDateKey } from "./dailyPuzzle.ts";

test("the menu lists every designed template once", () => {
  const list = listPuzzles();
  assert.equal(list.length, templateCount());
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  for (const info of list) {
    assert.ok(info.title.length > 0);
    assert.ok(Object.values(PuzzleType).includes(info.type));
  }
});

test("the registry supports exactly three puzzle types and allows repeats", () => {
  const expectedTypes = [PuzzleType.SWITCH, PuzzleType.GATE, PuzzleType.CONNECTION].sort();
  const types = listPuzzles().map(({ type }) => type);

  assert.deepEqual(Object.values(PuzzleType).sort(), expectedTypes);
  assert.deepEqual([...new Set(types)].sort(), expectedTypes);
  assert.ok(types.length > new Set(types).size);
});

test("every listed puzzle can be loaded by id and is valid", () => {
  for (const info of listPuzzles()) {
    const puzzle = getPuzzleById(info.id);
    assert.ok(puzzle, info.id);
    assert.equal(puzzle.type, info.type);
    assert.deepEqual(validatePuzzle(puzzle), { valid: true, errors: [] });
  }
});

test("the registry loads one valid fixture for each mechanic", () => {
  const fixtures = listFixturePuzzles();
  assert.deepEqual(
    fixtures.map(({ type }) => type).sort(),
    [PuzzleType.SWITCH, PuzzleType.GATE, PuzzleType.CONNECTION].sort(),
  );

  for (const info of fixtures) {
    const puzzle = getPuzzleById(info.id);
    assert.ok(puzzle, info.id);
    assert.equal(puzzle.type, info.type);
    assert.deepEqual(validatePuzzle(puzzle), { valid: true, errors: [] });
    assert.deepEqual(getFixturePuzzle(info.type), puzzle);
  }
});

test("daily selection only returns puzzles from the registry collection", () => {
  const registeredIds = new Set(listPuzzles().map(({ id }) => id));

  for (let day = 0; day < 40; day++) {
    const date = new Date(Date.UTC(2026, 0, 1 + day));
    const { puzzle } = selectDailyPuzzle(date, PUZZLE_VERSION);
    assert.ok(registeredIds.has(puzzle.id), puzzle.id);
  }
});

test("an unknown id gives undefined", () => {
  assert.equal(getPuzzleById("nope"), undefined);
});

test("each call returns a fresh copy", () => {
  const first = getPuzzleById("tmpl-switch-relay");
  assert.ok(first);
  const node = first.initialCircuit.nodes[0]!;
  if (node.kind === "INPUT") node.value = !node.value;
  const second = getPuzzleById("tmpl-switch-relay");
  assert.notDeepEqual(first, second);
  assert.deepEqual(second, getPuzzleById("tmpl-switch-relay"));
});

test("the solution is never handed out", () => {
  for (const info of listPuzzles()) {
    const puzzle = getPuzzleById(info.id)!;
    assert.deepEqual(Object.keys(puzzle).sort(), ["id", "initialCircuit", "objective", "type"]);
  }
});

test("PUZZLE_VERSION is exposed", () => {
  assert.equal(PUZZLE_VERSION, 1);
});

test("daily puzzle is deterministic for the same UTC date and version", () => {
  const d1 = new Date(Date.UTC(2026, 11, 4));
  const d2 = new Date(Date.UTC(2026, 11, 4));
  const a = selectDailyPuzzle(d1, PUZZLE_VERSION);
  const b = selectDailyPuzzle(d2, PUZZLE_VERSION);
  assert.deepEqual(a.puzzle, b.puzzle);
  assert.equal(a.date, "2026-12-04");
  assert.equal(a.version, PUZZLE_VERSION);
});

test("daily puzzle changes across UTC dates", () => {
  const seen = new Set<string>();
  for (let day = 0; day < 40; day++) {
    const d = new Date(Date.UTC(2026, 0, 1 + day));
    const p = selectDailyPuzzle(d, PUZZLE_VERSION);
    seen.add(p.puzzle.id);
  }
  assert.ok(seen.size > 1, `expected multiple distinct daily puzzles, got ${seen.size}`);
});

void test("daily puzzle rejects unsupported generator versions", () => {
  const d = new Date(Date.UTC(2026, 11, 4));
  assert.throws(() => selectDailyPuzzle(d, 2), /Unsupported daily puzzle version: 2/);
});

void test("daily puzzle uses the UTC date of the same instant", () => {
  const utc = new Date("2026-12-04T23:48:00Z");
  const daily = selectDailyPuzzle(utc, PUZZLE_VERSION);
  assert.equal(daily.date, "2026-12-04");
  assert.equal(daily.date, utcDateKey(utc));
});

test("daily puzzle puzzle is a valid Puzzle (no solution leaked)", () => {
  const p = selectDailyPuzzle(new Date(Date.UTC(2026, 11, 4)), PUZZLE_VERSION);
  assert.deepEqual(Object.keys(p.puzzle).sort(), ["id", "initialCircuit", "objective", "type"]);
  assert.deepEqual(validatePuzzle(p.puzzle), { valid: true, errors: [] });
});
