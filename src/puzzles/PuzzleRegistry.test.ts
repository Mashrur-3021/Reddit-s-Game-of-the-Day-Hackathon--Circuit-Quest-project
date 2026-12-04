import assert from "node:assert/strict";
import { test } from "node:test";
import { generatePuzzle, getPuzzleById, listPuzzles } from "./PuzzleRegistry.ts";
import { PuzzleType } from "./types.ts";
import type { Puzzle } from "./types.ts";
import { validatePuzzle } from "./validatePuzzle.ts";

function generated(...args: Parameters<typeof generatePuzzle>): Puzzle {
  const result = generatePuzzle(...args);
  assert.ok(result.ok, result.ok ? "" : result.errors.join("; "));
  return result.puzzle;
}

test("the menu lists one curated puzzle per mechanic", () => {
  const list = listPuzzles();
  assert.deepEqual(
    list.map((p) => p.type),
    [PuzzleType.SWITCH, PuzzleType.GATE, PuzzleType.CONNECTION],
  );
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  for (const info of list) {
    assert.ok(info.title.length > 0);
    assert.equal(info.inputCount, 3);
  }
});

test("every listed puzzle can be loaded by id and is valid", () => {
  for (const info of listPuzzles()) {
    const puzzle = getPuzzleById(info.id);
    assert.ok(puzzle, info.id);
    assert.equal(puzzle.type, info.type);
    assert.deepEqual(validatePuzzle(puzzle), { valid: true, errors: [] });
  }
});

test("an unknown id gives undefined", () => {
  assert.equal(getPuzzleById("nope"), undefined);
});

test("each call returns a fresh copy", () => {
  const first = getPuzzleById("fixture-switch-1");
  assert.ok(first);
  const node = first.initialCircuit.nodes[0]!;
  if (node.kind === "INPUT") node.value = !node.value;
  const second = getPuzzleById("fixture-switch-1");
  assert.notDeepEqual(first, second);
  assert.deepEqual(second, getPuzzleById("fixture-switch-1"));
});

test("the solution is never handed out", () => {
  const puzzles: Puzzle[] = [
    ...listPuzzles().map((info) => getPuzzleById(info.id)!),
    generated(PuzzleType.SWITCH, 1),
    generated(PuzzleType.GATE, 1),
    generated(PuzzleType.CONNECTION, 1),
  ];
  for (const puzzle of puzzles) {
    assert.deepEqual(Object.keys(puzzle).sort(), ["id", "initialCircuit", "objective", "type"]);
  }
});

test("generated puzzles of each mechanic are valid", () => {
  for (const type of [PuzzleType.SWITCH, PuzzleType.GATE, PuzzleType.CONNECTION]) {
    for (let seed = 0; seed < 10; seed++) {
      const puzzle = generated(type, seed);
      assert.equal(puzzle.type, type);
      assert.deepEqual(validatePuzzle(puzzle), { valid: true, errors: [] });
    }
  }
});

test("the same type, seed and options give the same puzzle", () => {
  assert.deepEqual(
    generated(PuzzleType.GATE, 20261204, { inputCount: 4, wrongGates: 2 }),
    generated(PuzzleType.GATE, 20261204, { inputCount: 4, wrongGates: 2 }),
  );
});

test("ids are readable and differ when options differ", () => {
  assert.equal(generated(PuzzleType.SWITCH, 7).id, "switch-7-i3n1");
  assert.equal(generated(PuzzleType.GATE, 7).id, "gate-7-i3n1w1");
  assert.equal(generated(PuzzleType.CONNECTION, 7).id, "connection-7-i3n1w1");
  assert.notEqual(
    generated(PuzzleType.GATE, 7, { inputCount: 4 }).id,
    generated(PuzzleType.GATE, 7).id,
  );
});

test("GATE and CONNECTION stop at 4 inputs (16 rows)", () => {
  for (const type of [PuzzleType.GATE, PuzzleType.CONNECTION]) {
    const ok = generated(type, 3, { inputCount: 4 });
    assert.equal(ok.objective.type, "TRUTH_TABLE");
    if (ok.objective.type === "TRUTH_TABLE") assert.equal(ok.objective.rows.length, 16);

    const tooBig = generatePuzzle(type, 3, { inputCount: 5 });
    assert.equal(tooBig.ok, false);
    if (!tooBig.ok) assert.ok(tooBig.errors[0]!.includes("at most 4 inputs"));
  }
});

test("SWITCH may use 5 inputs because it has no truth table", () => {
  const puzzle = generated(PuzzleType.SWITCH, 3, { inputCount: 5 });
  assert.equal(puzzle.initialCircuit.nodes.filter((n) => n.kind === "INPUT").length, 5);
});

test("an option that does not belong to the mechanic is rejected", () => {
  // @ts-expect-error wrongGates is not a SWITCH option
  const result = generatePuzzle(PuzzleType.SWITCH, 1, { wrongGates: 1 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.errors[0]!.includes("wrongGates"));
});

test("template errors are passed through", () => {
  const result = generatePuzzle(PuzzleType.GATE, 1.5);
  assert.equal(result.ok, false);
  const badNots = generatePuzzle(PuzzleType.SWITCH, 1, { notGates: 9 });
  assert.equal(badNots.ok, false);
});
