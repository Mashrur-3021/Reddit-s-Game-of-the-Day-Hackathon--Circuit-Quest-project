import assert from "node:assert/strict";
import { test } from "node:test";
import { switchExample } from "../fixtures/switchExample.ts";
import { PuzzleType } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import { generateSwitchPuzzle } from "./switchTemplate.ts";
import type { SwitchBundle } from "./switchTemplate.ts";

function generate(options: Parameters<typeof generateSwitchPuzzle>[0]): SwitchBundle {
  const result = generateSwitchPuzzle(options);
  assert.ok(result.ok, result.ok ? "" : result.errors.join("; "));
  return result.bundle;
}

test("every seed and size produces a valid SWITCH puzzle", () => {
  for (let inputCount = 2; inputCount <= 5; inputCount++) {
    for (let notGates = 0; notGates <= 3; notGates++) {
      for (let seed = 0; seed < 25; seed++) {
        const bundle = generate({ id: `p-${seed}`, seed, inputCount, notGates });
        assert.equal(bundle.puzzle.type, PuzzleType.SWITCH);
        const validation = validatePuzzleBundle(bundle);
        assert.deepEqual(validation.errors, [], `seed ${seed}, ${inputCount} inputs, ${notGates} NOT`);
      }
    }
  }
});

test("the same seed and options give the same puzzle", () => {
  const options = { id: "daily", seed: 20261204, inputCount: 4, notGates: 2 };
  assert.deepEqual(generate(options), generate(options));
});

test("different seeds give different puzzles", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    seen.add(JSON.stringify(generate({ id: "p", seed }).puzzle));
  }
  assert.ok(seen.size > 10);
});

test("circuit has the requested shape", () => {
  const { puzzle } = generate({ id: "p", seed: 5, inputCount: 4, notGates: 2 });
  const nodes = puzzle.initialCircuit.nodes;
  assert.equal(nodes.filter((n) => n.kind === "INPUT").length, 4);
  assert.equal(nodes.filter((n) => n.kind === "GATE").length, 4 - 1 + 2);
  assert.equal(nodes.filter((n) => n.kind === "OUTPUT").length, 1);
});

test("every input and every gate is used", () => {
  for (let seed = 0; seed < 25; seed++) {
    const { puzzle } = generate({ id: "p", seed, inputCount: 5, notGates: 3 });
    const sources = new Set(puzzle.initialCircuit.connections.map((c) => c.from));
    for (const node of puzzle.initialCircuit.nodes) {
      if (node.kind !== "OUTPUT") assert.ok(sources.has(node.id), `${node.id} is unused`);
    }
  }
});

test("defaults are 3 inputs and 1 NOT gate", () => {
  const { puzzle } = generate({ id: "p", seed: 1 });
  const nodes = puzzle.initialCircuit.nodes;
  assert.equal(nodes.filter((n) => n.kind === "INPUT").length, 3);
  assert.equal(nodes.filter((n) => n.kind === "GATE").length, 3);
});

test("bad options are rejected with clear errors", () => {
  const bad = [
    { id: "", seed: 1 },
    { id: "p", seed: 1.5 },
    { id: "p", seed: 1, inputCount: 1 },
    { id: "p", seed: 1, inputCount: 6 },
    { id: "p", seed: 1, inputCount: 2.5 },
    { id: "p", seed: 1, notGates: -1 },
    { id: "p", seed: 1, notGates: 4 },
  ];
  for (const options of bad) {
    const result = generateSwitchPuzzle(options);
    assert.equal(result.ok, false, JSON.stringify(options));
    if (!result.ok) assert.ok(result.errors.length > 0);
  }
});

test("the SWITCH fixture is a valid puzzle with a one-flip solution", () => {
  assert.deepEqual(validatePuzzleBundle(switchExample), { valid: true, errors: [] });
});
