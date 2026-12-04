import assert from "node:assert/strict";
import { test } from "node:test";
import { GateType } from "../engine/types.ts";
import type { Circuit } from "../engine/types.ts";
import { validatePuzzle, validatePuzzleBundle } from "./validatePuzzle.ts";
import { ObjectiveType, PuzzleType } from "./types.ts";
import type {
  ConnectionPuzzle,
  GatePuzzle,
  PuzzleBundle,
  SwitchPuzzle,
  TruthTableObjective,
} from "./types.ts";

function twoInputOneOutput(gateType: GateType, a: boolean, b: boolean): Circuit {
  return {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: a },
      { id: "in-b", kind: "INPUT", label: "B", value: b },
      { id: "gate", kind: "GATE", label: "G", gateType },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "gate", toPort: 0 },
      { id: "c2", from: "in-b", to: "gate", toPort: 1 },
      { id: "c3", from: "gate", to: "out", toPort: 0 },
    ],
  };
}

const andTable: TruthTableObjective = {
  type: ObjectiveType.TRUTH_TABLE,
  outputId: "out",
  inputIds: ["in-a", "in-b"],
  rows: [
    { inputs: { "in-a": false, "in-b": false }, expected: false },
    { inputs: { "in-a": false, "in-b": true }, expected: false },
    { inputs: { "in-a": true, "in-b": false }, expected: false },
    { inputs: { "in-a": true, "in-b": true }, expected: true },
  ],
};

function switchBundle(): PuzzleBundle {
  const puzzle: SwitchPuzzle = {
    id: "switch-1",
    type: PuzzleType.SWITCH,
    initialCircuit: twoInputOneOutput(GateType.AND, true, false),
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  };
  return { puzzle, solution: twoInputOneOutput(GateType.AND, true, true) };
}

function gateBundle(): PuzzleBundle {
  const puzzle: GatePuzzle = {
    id: "gate-1",
    type: PuzzleType.GATE,
    initialCircuit: twoInputOneOutput(GateType.OR, false, false),
    objective: andTable,
  };
  return { puzzle, solution: twoInputOneOutput(GateType.AND, false, false) };
}

/** Both gate ports start wired to A (A AND A); the solution rewires port 1 to B. */
function connectionBundle(): PuzzleBundle {
  const initialCircuit = twoInputOneOutput(GateType.AND, false, false);
  initialCircuit.connections[1] = { id: "c2", from: "in-a", to: "gate", toPort: 1 };
  const puzzle: ConnectionPuzzle = {
    id: "connection-1",
    type: PuzzleType.CONNECTION,
    initialCircuit,
    objective: andTable,
  };
  return { puzzle, solution: twoInputOneOutput(GateType.AND, false, false) };
}

function errorsOf(bundle: PuzzleBundle): string[] {
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  return result.errors;
}

test("a valid SWITCH, GATE and CONNECTION bundle each pass", () => {
  for (const bundle of [switchBundle(), gateBundle(), connectionBundle()]) {
    assert.deepEqual(validatePuzzleBundle(bundle), { valid: true, errors: [] });
  }
});

test("validatePuzzle accepts a puzzle without a solution", () => {
  assert.deepEqual(validatePuzzle(gateBundle().puzzle), { valid: true, errors: [] });
});

test("empty puzzle id is rejected", () => {
  const bundle = switchBundle();
  bundle.puzzle = { ...bundle.puzzle, id: "  " } as SwitchPuzzle;
  assert.ok(errorsOf(bundle).some((e) => e.includes("id must not be empty")));
});

test("objective kind must fit the mechanic", () => {
  const bundle = gateBundle();
  const wrong = {
    ...bundle.puzzle,
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  } as unknown as GatePuzzle;
  const result = validatePuzzle(wrong);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must use a TRUTH_TABLE objective")));
});

test("a puzzle already solved at the start is rejected", () => {
  const bundle = switchBundle();
  bundle.puzzle = {
    ...bundle.puzzle,
    initialCircuit: twoInputOneOutput(GateType.AND, true, true),
  } as SwitchPuzzle;
  assert.ok(errorsOf(bundle).some((e) => e.includes("already solved")));
});

test("an invalid initial circuit is rejected", () => {
  const bundle = switchBundle();
  const broken = twoInputOneOutput(GateType.AND, true, false);
  broken.connections.pop();
  bundle.puzzle = { ...bundle.puzzle, initialCircuit: broken } as SwitchPuzzle;
  assert.ok(errorsOf(bundle).some((e) => e.startsWith("Initial circuit:")));
});

test("an objective pointing at a missing output is rejected", () => {
  const bundle = switchBundle();
  bundle.puzzle = {
    ...bundle.puzzle,
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "ghost", expected: true },
  } as SwitchPuzzle;
  assert.ok(errorsOf(bundle).some((e) => e.includes("ghost")));
});

test("a solution that does not meet the objective is rejected", () => {
  const bundle = switchBundle();
  bundle.solution = twoInputOneOutput(GateType.AND, false, false);
  assert.ok(errorsOf(bundle).some((e) => e.includes("does not satisfy the objective")));
});

test("an invalid solution circuit is rejected", () => {
  const bundle = switchBundle();
  bundle.solution.connections.pop();
  assert.ok(errorsOf(bundle).some((e) => e.startsWith("Solution:")));
});

test("a solution missing a node is rejected", () => {
  const bundle = gateBundle();
  bundle.solution = {
    nodes: bundle.solution.nodes.filter((n) => n.id !== "in-b"),
    connections: bundle.solution.connections.filter((c) => c.from !== "in-b"),
  };
  assert.ok(errorsOf(bundle).some((e) => e.includes("missing node in-b")));
});

test("a solution that adds a node is rejected", () => {
  const bundle = switchBundle();
  bundle.solution.nodes.push({ id: "extra", kind: "INPUT", label: "X", value: false });
  assert.ok(errorsOf(bundle).some((e) => e.includes("adds node extra")));
});

test("SWITCH solution must not change a gate", () => {
  const bundle = switchBundle();
  bundle.solution = twoInputOneOutput(GateType.OR, true, false);
  assert.ok(errorsOf(bundle).some((e) => e.includes("must not change any gate")));
});

test("SWITCH solution must flip an input", () => {
  const bundle = switchBundle();
  bundle.puzzle = {
    ...bundle.puzzle,
    initialCircuit: twoInputOneOutput(GateType.OR, false, false),
  } as SwitchPuzzle;
  bundle.solution = twoInputOneOutput(GateType.OR, false, false);
  const errors = errorsOf(bundle);
  assert.ok(errors.some((e) => e.includes("must flip at least one input")));
});

test("GATE solution must not rewire or flip inputs", () => {
  const rewired = gateBundle();
  rewired.solution = connectionBundle().solution;
  rewired.solution.connections[1] = { id: "c2", from: "in-a", to: "gate", toPort: 1 };
  assert.ok(errorsOf(rewired).some((e) => e.includes("must not change any connection")));

  const flipped = gateBundle();
  flipped.solution = twoInputOneOutput(GateType.AND, true, false);
  assert.ok(errorsOf(flipped).some((e) => e.includes("must not change any input value")));
});

test("GATE solution identical to the start is rejected", () => {
  const bundle = gateBundle();
  bundle.solution = structuredClone(bundle.puzzle.initialCircuit);
  const errors = errorsOf(bundle);
  assert.ok(errors.some((e) => e.includes("does not satisfy the objective")));
  assert.ok(errors.some((e) => e.includes("must change at least one gate type")));
});

test("GATE solution may not switch to a gate with a different input count", () => {
  const bundle = gateBundle();
  bundle.solution = twoInputOneOutput(GateType.NOT, false, false);
  assert.ok(errorsOf(bundle).some((e) => e.includes("different input count")));
});

test("CONNECTION solution must change a connection", () => {
  const bundle = connectionBundle();
  bundle.solution = structuredClone(bundle.puzzle.initialCircuit);
  assert.ok(errorsOf(bundle).some((e) => e.includes("must change at least one connection")));
});

test("CONNECTION solution must not change a gate type", () => {
  const bundle = connectionBundle();
  bundle.solution = twoInputOneOutput(GateType.OR, false, false);
  assert.ok(errorsOf(bundle).some((e) => e.includes("must not change any gate type")));
});
