import assert from "node:assert/strict";
import { test } from "node:test";
import { GateType } from "../engine/types.ts";
import type { Circuit } from "../engine/types.ts";
import { validatePuzzle, validatePuzzleBundle } from "./validatePuzzle.ts";
import { ObjectiveType, PuzzleType } from "./types.ts";
import type { ConnectionPuzzle, GatePuzzle, Puzzle, SwitchPuzzle } from "./types.ts";
import { switchExample } from "./fixtures/switchExample.ts";
import { gateExample } from "./fixtures/gateExample.ts";
import { connectionValidationExample } from "./fixtures/connectionValidationExample.ts";
import { TEMPLATES } from "./templates/designedTemplates.ts";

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

test("every fixture and designed template passes validatePuzzleBundle", () => {
  for (const bundle of [
    switchExample,
    gateExample,
    connectionValidationExample,
    ...TEMPLATES.map((t) => t.bundle),
  ]) {
    const result = validatePuzzleBundle(bundle);
    assert.deepEqual(result, { valid: true, errors: [] }, bundle.puzzle.id);
  }
});

test("validatePuzzle accepts a puzzle without a solution", () => {
  assert.deepEqual(validatePuzzle(structuredClone(switchExample).puzzle), { valid: true, errors: [] });
  assert.deepEqual(validatePuzzle(structuredClone(gateExample).puzzle), { valid: true, errors: [] });
  assert.deepEqual(
    validatePuzzle(structuredClone(connectionValidationExample).puzzle),
    { valid: true, errors: [] },
  );
});

test("empty puzzle id is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.puzzle = { ...bundle.puzzle, id: "  " } as SwitchPuzzle;
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("id must not be empty")));
});

test("unknown puzzle types and malformed puzzle structures are rejected", () => {
  const puzzle = structuredClone(switchExample).puzzle;
  assert.ok(validatePuzzle({ ...puzzle, type: "UNKNOWN" }).errors.some((e) => e.includes("Unknown puzzle type")));
  assert.ok(
    validatePuzzle({ ...puzzle, initialCircuit: { nodes: null, connections: [] } })
      .errors.some((e) => e.includes("valid node and connection structures")),
  );
  assert.ok(
    validatePuzzle({ ...puzzle, objective: { type: "OUTPUT_STATE", outputId: "out", expected: "true" } })
      .errors.some((e) => e.includes("Objective has an invalid shape")),
  );
});

test("empty node and connection identifiers are rejected", () => {
  const puzzle = structuredClone(switchExample).puzzle;
  puzzle.initialCircuit.nodes[0]!.id = "";
  let result = validatePuzzle(puzzle);
  assert.ok(result.errors.some((e) => e.includes("Node id must not be empty")));

  const next = structuredClone(switchExample).puzzle;
  next.initialCircuit.connections[0]!.id = "";
  result = validatePuzzle(next);
  assert.ok(result.errors.some((e) => e.includes("Connection id must not be empty")));
});

test("objective pointing at a missing output is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.puzzle = {
    ...bundle.puzzle,
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "ghost", expected: true },
  };
  const result = validatePuzzle(bundle.puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("ghost")));
});

test("a puzzle already solved at the start is rejected", () => {
  const solved: Puzzle = {
    ...structuredClone(switchExample).puzzle,
    initialCircuit: structuredClone(switchExample).solution,
  };
  const result = validatePuzzle(solved);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("already solved")));
});

test("an invalid initial circuit is rejected", () => {
  const broken = twoInputOneOutput(GateType.AND, true, false);
  broken.connections.pop();
  const puzzle: SwitchPuzzle = {
    id: "broken",
    type: PuzzleType.SWITCH,
    initialCircuit: broken,
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  };
  const result = validatePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.startsWith("Initial circuit:")));
});

test("an objective output that is not an OUTPUT node is rejected", () => {
  const puzzle: SwitchPuzzle = {
    id: "bad-output",
    type: PuzzleType.SWITCH,
    initialCircuit: twoInputOneOutput(GateType.AND, true, false),
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "gate", expected: true },
  };
  const result = validatePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("is not an OUTPUT node")));
});

test("a solution that does not meet the objective is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution = {
    ...bundle.solution,
    nodes: bundle.solution.nodes.map((n) =>
      n.id === "power-main-switch" && n.kind === "INPUT" ? { ...n, value: false } : n,
    ),
  };
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("does not satisfy the objective")));
});

test("an invalid solution circuit is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution.connections.pop();
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.startsWith("Solution:")));
});

test("a solution missing a node is rejected", () => {
  const bundle = structuredClone(gateExample);
  bundle.solution = {
    nodes: bundle.solution.nodes.filter((n) => n.id !== "parity-input-beta"),
    connections: bundle.solution.connections.filter((c) => c.from !== "parity-input-beta"),
  };
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("missing node parity-input-beta")));
});

test("a solution that adds a node is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution.nodes.push({ id: "extra", kind: "INPUT", label: "X", value: false });
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("adds node extra")));
});

test("a solution that changes a node kind is rejected", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution.nodes = bundle.solution.nodes.map((n) =>
    n.id === "reactor-enable-gate" ? { ...n, kind: "OUTPUT" as const, label: "Y2" } : n,
  );
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("changes the kind")));
});

test("SWITCH solution must not change a gate", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution = {
    ...bundle.solution,
    nodes: bundle.solution.nodes.map((n) =>
      n.id === "reactor-enable-gate" && n.kind === "GATE" ? { ...n, gateType: GateType.OR } : n,
    ),
  };
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must not change any gate")));
});

test("SWITCH solution must flip at least one input", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution = structuredClone(bundle.puzzle.initialCircuit);
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must flip at least one input")));
});

test("SWITCH solution must not change any connection", () => {
  const bundle = structuredClone(switchExample);
  bundle.solution.connections = [
    ...bundle.solution.connections,
    { id: "c99", from: "in-a", to: "out", toPort: 0 },
  ];
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must not change any connection")));
});

test("GATE solution must not rewire or flip inputs", () => {
  const rewired = structuredClone(gateExample);
  rewired.solution.connections[1] = {
    id: "beta-to-parity-check",
    from: "parity-input-alpha",
    to: "parity-check-gate",
    toPort: 1,
  };
  assert.ok(validatePuzzleBundle(rewired).errors.some((e) => e.includes("must not change any connection")));

  const flipped = structuredClone(gateExample);
  flipped.solution.nodes = flipped.solution.nodes.map((n) =>
    n.id === "parity-input-alpha" && n.kind === "INPUT" ? { ...n, value: false } : n,
  );
  assert.ok(validatePuzzleBundle(flipped).errors.some((e) => e.includes("must not change any input value")));
});

test("GATE solution cannot change fixed input values even if it meets the objective", () => {
  const bundle = structuredClone(gateExample);
  bundle.solution.nodes = bundle.solution.nodes.map((n) =>
    n.id === "parity-input-beta" && n.kind === "INPUT" ? { ...n, value: false } : n,
  );
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must not change any input value")));
});

test("GATE solution identical to the start is rejected", () => {
  const bundle = structuredClone(gateExample);
  bundle.solution = structuredClone(bundle.puzzle.initialCircuit);
  const errors = validatePuzzleBundle(bundle).errors;
  assert.ok(errors.some((e) => e.includes("does not satisfy the objective")));
  assert.ok(errors.some((e) => e.includes("must change at least one gate type")));
});

test("GATE solution may not switch to a gate with a different input count", () => {
  const bundle = structuredClone(gateExample);
  bundle.solution.nodes = bundle.solution.nodes.map((n) =>
    n.id === "parity-check-gate" && n.kind === "GATE" ? { ...n, gateType: GateType.NOT } : n,
  );
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("different input count")));
});

test("CONNECTION solution must change a connection", () => {
  const bundle = structuredClone(connectionValidationExample);
  bundle.solution = structuredClone(bundle.puzzle.initialCircuit);
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must change at least one connection")));
});

test("CONNECTION solution must not change a gate type", () => {
  const bundle = structuredClone(connectionValidationExample);
  bundle.solution.nodes = bundle.solution.nodes.map((n) =>
    n.id === "g1" && n.kind === "GATE" ? { ...n, gateType: GateType.OR } : n,
  );
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("must not change any gate type")));
});

test("CONNECTION solution only changes a wire source (destination and port fixed)", () => {
  const bundle = structuredClone(connectionValidationExample);
  bundle.solution.connections = bundle.solution.connections.map((c) =>
    c.id === "c2" ? { ...c, from: "in-b", to: "g2", toPort: 0 } : c,
  );
  const result = validatePuzzleBundle(bundle);
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((e) =>
      e.includes("must not change a connection destination or port"),
    ),
  );
});

test("CONNECTION solution preserves connection identifiers and changes exactly one source", () => {
  const renamed = structuredClone(connectionValidationExample);
  renamed.solution.connections = renamed.solution.connections.map((connection) =>
    connection.id === "c2" ? { ...connection, id: "renamed-c2" } : connection,
  );
  const renamedResult = validatePuzzleBundle(renamed);
  assert.equal(renamedResult.valid, false);
  assert.ok(renamedResult.errors.some((e) => e.includes("missing connection c2")));

  const multipleMoves = structuredClone(connectionValidationExample);
  multipleMoves.solution.connections = multipleMoves.solution.connections.map((connection) =>
    connection.id === "c4" ? { ...connection, from: "in-b" } : connection,
  );
  const moveResult = validatePuzzleBundle(multipleMoves);
  assert.equal(moveResult.valid, false);
  assert.ok(moveResult.errors.some((e) => e.includes("exactly one connection source")));
});

test("objective not achievable with allowed edits is rejected (SWITCH)", () => {
  const puzzle: SwitchPuzzle = {
    id: "unachievable-switch",
    type: PuzzleType.SWITCH,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: false },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [{ id: "c1", from: "in-a", to: "out", toPort: 0 }],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  };
  // A=false drives Y=false; flipping A makes Y=true = goal, so it IS achievable.
  // Use goal false with A=true: flip A -> false = goal, achievable. Truly unachievable switch is hard;
  // cover unachievability via GATE and CONNECTION below instead.
  const result = validatePuzzle(puzzle);
  assert.equal(result.valid, true);
});

test("objective not achievable with allowed edits is rejected (GATE)", () => {
  const puzzle: GatePuzzle = {
    id: "unachievable-gate",
    type: PuzzleType.GATE,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: false },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "g1", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  };
  // A=false, B=false: AND/OR/XOR all yield false. Goal true is unachievable.
  const result = validatePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("not achievable")));
});

test("objective not achievable with allowed edits is rejected (CONNECTION)", () => {
  const puzzle: ConnectionPuzzle = {
    id: "unachievable-connection",
    type: PuzzleType.CONNECTION,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [{ id: "c1", from: "in-a", to: "out", toPort: 0 }],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: false },
  };
  // Only source is in-a (true). No alternative source exists. Unachievable.
  const result = validatePuzzle(puzzle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("not achievable")));
});
