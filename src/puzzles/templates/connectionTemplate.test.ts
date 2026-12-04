import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionExample } from "../fixtures/connectionExample.ts";
import { PuzzleType } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import { generateConnectionPuzzle } from "./connectionTemplate.ts";
import type { ConnectionBundle } from "./connectionTemplate.ts";

function generate(options: Parameters<typeof generateConnectionPuzzle>[0]): ConnectionBundle {
  const result = generateConnectionPuzzle(options);
  assert.ok(result.ok, result.ok ? "" : result.errors.join("; "));
  return result.bundle;
}

/** Number of wires plugged into a different source than in the solution. */
function wrongWireCount(bundle: ConnectionBundle): number {
  let count = 0;
  for (const connection of bundle.puzzle.initialCircuit.connections) {
    const solved = bundle.solution.connections.find((c) => c.id === connection.id);
    if (solved && solved.from !== connection.from) count++;
  }
  return count;
}

test("every seed and size produces a valid CONNECTION puzzle", () => {
  for (let inputCount = 2; inputCount <= 5; inputCount++) {
    for (let notGates = 0; notGates <= 3; notGates++) {
      for (let seed = 0; seed < 15; seed++) {
        const bundle = generate({ id: `p-${seed}`, seed, inputCount, notGates });
        assert.equal(bundle.puzzle.type, PuzzleType.CONNECTION);
        const validation = validatePuzzleBundle(bundle);
        assert.deepEqual(validation.errors, [], `seed ${seed}, ${inputCount} inputs, ${notGates} NOT`);
      }
    }
  }
});

test("the objective is the full truth table", () => {
  const { puzzle } = generate({ id: "p", seed: 3, inputCount: 4 });
  assert.equal(puzzle.objective.inputIds.length, 4);
  assert.equal(puzzle.objective.rows.length, 16);
});

test("the same seed and options give the same puzzle", () => {
  const options = { id: "daily", seed: 20261204, inputCount: 4, notGates: 2, wrongWires: 2 };
  assert.deepEqual(generate(options), generate(options));
});

test("different seeds give different puzzles", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    seen.add(JSON.stringify(generate({ id: "p", seed }).puzzle));
  }
  assert.ok(seen.size > 10);
});

test("wrongWires sets how many wires start in the wrong place", () => {
  for (const wrongWires of [1, 2, 3]) {
    for (let seed = 0; seed < 25; seed++) {
      const bundle = generate({ id: "p", seed, inputCount: 4, notGates: 1, wrongWires });
      assert.equal(wrongWireCount(bundle), wrongWires, `seed ${seed}, wrongWires ${wrongWires}`);
    }
  }
});

test("only the source of a wire changes", () => {
  for (let seed = 0; seed < 25; seed++) {
    const { puzzle, solution } = generate({ id: "p", seed, inputCount: 5, notGates: 3, wrongWires: 3 });
    assert.deepEqual(puzzle.initialCircuit.nodes, solution.nodes);
    assert.equal(puzzle.initialCircuit.connections.length, solution.connections.length);
    for (const connection of puzzle.initialCircuit.connections) {
      const solved = solution.connections.find((c) => c.id === connection.id);
      assert.equal(connection.to, solved?.to);
      assert.equal(connection.toPort, solved?.toPort);
    }
  }
});

test("the smallest puzzle (2 inputs, no NOT) works", () => {
  const bundle = generate({ id: "p", seed: 9, inputCount: 2, notGates: 0 });
  assert.equal(wrongWireCount(bundle), 1);
});

test("bad options are rejected with clear errors", () => {
  const bad = [
    { id: "", seed: 1 },
    { id: "p", seed: 1.5 },
    { id: "p", seed: 1, inputCount: 1 },
    { id: "p", seed: 1, inputCount: 6 },
    { id: "p", seed: 1, notGates: -1 },
    { id: "p", seed: 1, notGates: 4 },
    { id: "p", seed: 1, wrongWires: 0 },
    { id: "p", seed: 1, wrongWires: 4 },
    { id: "p", seed: 1, wrongWires: 1.5 },
  ];
  for (const options of bad) {
    const result = generateConnectionPuzzle(options);
    assert.equal(result.ok, false, JSON.stringify(options));
    if (!result.ok) assert.ok(result.errors.length > 0);
  }
});

test("the CONNECTION fixture is a valid puzzle with a one-wire solution", () => {
  assert.deepEqual(validatePuzzleBundle(connectionExample), { valid: true, errors: [] });
});
