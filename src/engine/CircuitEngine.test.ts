import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateCircuit } from "./CircuitEvaluator.ts";
import { validateCircuit } from "./CircuitValidator.ts";
import {
  addConnection,
  removeConnection,
  setGateType,
  setInputValue,
} from "./modifications.ts";
import { getGateInputCount } from "./GraphUtils.ts";
import { GateType } from "./types.ts";
import type { Circuit } from "./types.ts";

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

test("gate arity is consistent", () => {
  assert.equal(getGateInputCount(GateType.AND), 2);
  assert.equal(getGateInputCount(GateType.OR), 2);
  assert.equal(getGateInputCount(GateType.XOR), 2);
  assert.equal(getGateInputCount(GateType.NOT), 1);
});

test("AND/OR/XOR truth behavior", () => {
  const cases: Array<[GateType, boolean, boolean, boolean]> = [
    [GateType.AND, true, true, true],
    [GateType.AND, true, false, false],
    [GateType.OR, false, false, false],
    [GateType.OR, false, true, true],
    [GateType.XOR, true, false, true],
    [GateType.XOR, true, true, false],
  ];
  for (const [gate, a, b, expected] of cases) {
    const result = evaluateCircuit(twoInputOneOutput(gate, a, b));
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.values.get("out"), expected, `${gate} ${a} ${b}`);
    }
  }
});

test("NOT negates its single input", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "gate", kind: "GATE", label: "G", gateType: GateType.NOT },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in", to: "gate", toPort: 0 },
      { id: "c2", from: "gate", to: "out", toPort: 0 },
    ],
  };
  const result = evaluateCircuit(circuit);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.values.get("out"), false);
  }
});

test("multi-gate circuit evaluates in topological order", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "b", kind: "INPUT", label: "B", value: false },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "a", to: "g1", toPort: 0 },
      { id: "c2", from: "b", to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "a", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "out", toPort: 0 },
    ],
  };
  const result = evaluateCircuit(circuit);
  assert.ok(result.ok);
  if (result.ok) {
    // g1 = a AND b = false; g2 = g1 OR a = true
    assert.equal(result.values.get("out"), true);
  }
});

test("missing gate input is an explicit error", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "gate", kind: "GATE", label: "G", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "a", to: "gate", toPort: 0 },
      { id: "c2", from: "gate", to: "out", toPort: 0 },
    ],
  };
  const result = evaluateCircuit(circuit);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.includes("missing an input")));
  }
});

test("invalid port index is rejected", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "gate", kind: "GATE", label: "G", gateType: GateType.NOT },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "a", to: "gate", toPort: 1 },
      { id: "c2", from: "gate", to: "out", toPort: 0 },
    ],
  };
  const result = validateCircuit(circuit);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("invalid port")));
});

test("duplicate connection to same port is rejected", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "b", kind: "INPUT", label: "B", value: true },
      { id: "gate", kind: "GATE", label: "G", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "a", to: "gate", toPort: 0 },
      { id: "c2", from: "b", to: "gate", toPort: 0 },
      { id: "c3", from: "gate", to: "out", toPort: 0 },
    ],
  };
  const result = validateCircuit(circuit);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("already-occupied port")));
});

test("cycle is detected", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
    ],
    connections: [
      { id: "c1", from: "a", to: "g1", toPort: 0 },
      { id: "c2", from: "g1", to: "g2", toPort: 0 },
      { id: "c3", from: "g2", to: "g1", toPort: 1 },
    ],
  };
  const result = validateCircuit(circuit);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("cycle")));
});

test("unknown node reference is rejected", () => {
  const circuit: Circuit = {
    nodes: [{ id: "a", kind: "INPUT", label: "A", value: true }],
    connections: [{ id: "c1", from: "a", to: "ghost", toPort: 0 }],
  };
  const result = validateCircuit(circuit);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("missing destination node")));
});

test("setInputValue updates a switch", () => {
  const circuit = twoInputOneOutput(GateType.AND, false, false);
  const result = setInputValue(circuit, "in-a", true);
  assert.ok(result.ok);
  if (result.ok) {
    const evaluation = evaluateCircuit(result.circuit);
    assert.ok(evaluation.ok);
    if (evaluation.ok) {
      assert.equal(evaluation.values.get("out"), false);
    }
  }
});

test("setGateType enforces arity and rejects invalid wiring", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const toOr = setGateType(circuit, "gate", GateType.OR);
  assert.ok(toOr.ok);
  // NOT has arity 1 but the gate has two incoming wires -> invalid
  const toNot = setGateType(circuit, "gate", GateType.NOT);
  assert.equal(toNot.ok, false);
});

test("addConnection rejects a cycle-creating wire", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const result = addConnection(circuit, "out", "gate", 0);
  assert.equal(result.ok, false);
});

test("removeConnection removes an existing wire", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const result = removeConnection(circuit, "c1");
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.circuit.connections.length, 2);
  }
});