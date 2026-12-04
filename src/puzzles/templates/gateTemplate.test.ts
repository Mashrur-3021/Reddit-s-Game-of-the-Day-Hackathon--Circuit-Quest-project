import assert from "node:assert/strict";
import { test } from "node:test";
import { gateExample } from "../fixtures/gateExample.ts";
import { PuzzleType } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import { generateGatePuzzle } from "./gateTemplate.ts";
import type { GateBundle } from "./gateTemplate.ts";

function generate(options: Parameters<typeof generateGatePuzzle>[0]): GateBundle {
  const result = generateGatePuzzle(options);
  assert.ok(result.ok, result.ok ? "" : result.errors.join("; "));
  return result.bundle;
}

/** Number of gates whose type differs between the start and the solution. */
function wrongGateCount(bundle: GateBundle): number {
  let count = 0;
  for (const node of bundle.puzzle.initialCircuit.nodes) {
    const solved = bundle.solution.nodes.find((n) => n.id === node.id);
    if (node.kind === "GATE" && solved?.kind === "GATE" && node.gateType !== solved.gateType) {
      count++;
    }
  }
  return count;
}

test("every seed and size produces a valid GATE puzzle", () => {
  for (let inputCount = 2; inputCount <= 5; inputCount++) {
    for (let notGates = 0; notGates <= 3; notGates++) {
      for (let seed = 0; seed < 15; seed++) {
        const bundle = generate({ id: `p-${seed}`, seed, inputCount, notGates });
        assert.equal(bundle.puzzle.type, PuzzleType.GATE);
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
  const options = { id: "daily", seed: 20261204, inputCount: 4, notGates: 2, wrongGates: 2 };
  assert.deepEqual(generate(options), generate(options));
});

test("different seeds give different puzzles", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    seen.add(JSON.stringify(generate({ id: "p", seed }).puzzle));
  }
  assert.ok(seen.size > 10);
});

test("wrongGates 1 gives exactly one wrong gate", () => {
  for (let seed = 0; seed < 25; seed++) {
    assert.equal(wrongGateCount(generate({ id: "p", seed, inputCount: 5, notGates: 2 })), 1);
  }
});

test("wrongGates asks for more wrong gates", () => {
  for (let seed = 0; seed < 25; seed++) {
    const count = wrongGateCount(generate({ id: "p", seed, inputCount: 5, wrongGates: 3 }));
    assert.ok(count >= 1 && count <= 4, `seed ${seed} gave ${count}`);
  }
  const total = Array.from({ length: 25 }, (_, seed) =>
    wrongGateCount(generate({ id: "p", seed, inputCount: 5, wrongGates: 3 })),
  ).reduce((sum, n) => sum + n, 0);
  assert.ok(total > 25 * 2, "most puzzles should have close to 3 wrong gates");
});

test("NOT gates, wiring and inputs are never changed", () => {
  for (let seed = 0; seed < 25; seed++) {
    const { puzzle, solution } = generate({ id: "p", seed, inputCount: 4, notGates: 3, wrongGates: 3 });
    assert.deepEqual(puzzle.initialCircuit.connections, solution.connections);
    for (const node of puzzle.initialCircuit.nodes) {
      const solved = solution.nodes.find((n) => n.id === node.id);
      if (node.kind !== "GATE") assert.deepEqual(node, solved);
      else if (node.gateType === "NOT") assert.deepEqual(node, solved);
    }
  }
});

test("two inputs means a single two-input gate to get wrong", () => {
  const bundle = generate({ id: "p", seed: 9, inputCount: 2, notGates: 0 });
  assert.equal(wrongGateCount(bundle), 1);
});

test("bad options are rejected with clear errors", () => {
  const bad = [
    { id: "", seed: 1 },
    { id: "p", seed: 1.5 },
    { id: "p", seed: 1, inputCount: 1 },
    { id: "p", seed: 1, inputCount: 6 },
    { id: "p", seed: 1, notGates: -1 },
    { id: "p", seed: 1, notGates: 4 },
    { id: "p", seed: 1, wrongGates: 0 },
    { id: "p", seed: 1, inputCount: 3, wrongGates: 3 },
    { id: "p", seed: 1, wrongGates: 1.5 },
  ];
  for (const options of bad) {
    const result = generateGatePuzzle(options);
    assert.equal(result.ok, false, JSON.stringify(options));
    if (!result.ok) assert.ok(result.errors.length > 0);
  }
});

test("the GATE fixture is a valid puzzle with a one-gate solution", () => {
  assert.deepEqual(validatePuzzleBundle(gateExample), { valid: true, errors: [] });
});
