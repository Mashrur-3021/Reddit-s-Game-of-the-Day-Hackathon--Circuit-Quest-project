import assert from "node:assert/strict";
import { test } from "node:test";
import { GateType } from "../engine/types.ts";
import type { Circuit } from "../engine/types.ts";
import { checkObjective, computeTruthTable } from "./objective.ts";
import { ObjectiveType } from "./types.ts";
import type { OutputStateObjective, TruthTableObjective } from "./types.ts";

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

test("OUTPUT_STATE is satisfied when the output matches", () => {
  const objective: OutputStateObjective = {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  };
  const result = checkObjective(twoInputOneOutput(GateType.AND, true, true), objective);
  assert.deepEqual(result, { ok: true, satisfied: true, failedRows: [] });
});

test("OUTPUT_STATE is not satisfied when the output differs", () => {
  const objective: OutputStateObjective = {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  };
  const result = checkObjective(twoInputOneOutput(GateType.AND, true, false), objective);
  assert.deepEqual(result, { ok: true, satisfied: false, failedRows: [] });
});

test("TRUTH_TABLE is satisfied by a matching circuit", () => {
  const result = checkObjective(twoInputOneOutput(GateType.AND, false, false), andTable);
  assert.deepEqual(result, { ok: true, satisfied: true, failedRows: [] });
});

test("TRUTH_TABLE ignores the current switch positions", () => {
  const positions: Array<[boolean, boolean]> = [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ];
  for (const [a, b] of positions) {
    const result = checkObjective(twoInputOneOutput(GateType.AND, a, b), andTable);
    assert.ok(result.ok && result.satisfied, `inputs ${a} ${b}`);
  }
});

test("TRUTH_TABLE reports which rows fail", () => {
  const result = checkObjective(twoInputOneOutput(GateType.OR, false, false), andTable);
  assert.deepEqual(result, { ok: true, satisfied: false, failedRows: [1, 2] });
});

test("unknown or wrong-kind output is an error", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const ghost = checkObjective(circuit, { ...andTable, outputId: "ghost" });
  assert.equal(ghost.ok, false);
  const notOutput = checkObjective(circuit, { ...andTable, outputId: "gate" });
  assert.equal(notOutput.ok, false);
});

test("truth table input that is not an INPUT node is an error", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const result = checkObjective(circuit, { ...andTable, inputIds: ["in-a", "gate"] });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("not an INPUT node")));
  }
});

test("truth table row missing an input value is an error", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const result = checkObjective(circuit, {
    ...andTable,
    rows: [{ inputs: { "in-a": true }, expected: false }],
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("missing a value")));
  }
});

test("empty truth table is an error", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const result = checkObjective(circuit, { ...andTable, rows: [] });
  assert.equal(result.ok, false);
});

test("an invalid circuit is an error, not a failed objective", () => {
  const broken: Circuit = {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: true },
      { id: "gate", kind: "GATE", label: "G", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "gate", toPort: 0 },
      { id: "c3", from: "gate", to: "out", toPort: 0 },
    ],
  };
  const result = checkObjective(broken, andTable);
  assert.equal(result.ok, false);
});

test("computeTruthTable lists rows in binary order", () => {
  const result = computeTruthTable(twoInputOneOutput(GateType.XOR, false, false), "out", [
    "in-a",
    "in-b",
  ]);
  assert.ok(result.ok);
  if (result.ok) {
    assert.deepEqual(
      result.rows.map((r) => [r.inputs["in-a"], r.inputs["in-b"], r.expected]),
      [
        [false, false, false],
        [false, true, true],
        [true, false, true],
        [true, true, false],
      ],
    );
  }
});

test("a computed truth table is satisfied by its own circuit", () => {
  const circuit = twoInputOneOutput(GateType.OR, true, false);
  const table = computeTruthTable(circuit, "out", ["in-a", "in-b"]);
  assert.ok(table.ok);
  if (table.ok) {
    const objective: TruthTableObjective = {
      type: ObjectiveType.TRUTH_TABLE,
      outputId: "out",
      inputIds: ["in-a", "in-b"],
      rows: table.rows,
    };
    assert.deepEqual(checkObjective(circuit, objective), {
      ok: true,
      satisfied: true,
      failedRows: [],
    });
  }
});

test("computeTruthTable rejects bad input ids", () => {
  const result = computeTruthTable(twoInputOneOutput(GateType.AND, true, true), "out", ["gate"]);
  assert.equal(result.ok, false);
});
