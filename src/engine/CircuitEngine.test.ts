import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateCircuit } from "./CircuitEvaluator.ts";
import { validateCircuit } from "./CircuitValidator.ts";
import {
  addConnection,
  cycleGateType,
  removeConnection,
  replaceConnectionDestination,
  replaceConnectionSource,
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

test("cycleGateType follows the shared binary gate cycle and rejects unary gates", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const toOr = cycleGateType(circuit, "gate");
  assert.ok(toOr.ok);
  if (!toOr.ok) return;
  const gateType = (target: Circuit): GateType | undefined => {
    const gate = target.nodes.find((node) => node.id === "gate");
    return gate?.kind === "GATE" ? gate.gateType : undefined;
  };
  assert.equal(gateType(toOr.circuit), GateType.OR);

  const toXor = cycleGateType(toOr.circuit, "gate");
  assert.ok(toXor.ok);
  if (!toXor.ok) return;
  assert.equal(gateType(toXor.circuit), GateType.XOR);

  const toAnd = cycleGateType(toXor.circuit, "gate");
  assert.ok(toAnd.ok);
  if (!toAnd.ok) return;
  assert.equal(gateType(toAnd.circuit), GateType.AND);

  const unaryCircuit: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "not", kind: "GATE", label: "Not", gateType: GateType.NOT },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "in-not", from: "in", to: "not", toPort: 0 },
      { id: "not-out", from: "not", to: "out", toPort: 0 },
    ],
  };
  const unaryResult = cycleGateType(unaryCircuit, "not");
  assert.equal(unaryResult.ok, false);
  if (!unaryResult.ok) {
    assert.match(unaryResult.errors[0] ?? "", /same input count/);
  }
});

test("AND/OR/XOR evaluate every input combination", () => {
  const cases: Array<[GateType, boolean, boolean, boolean]> = [
    [GateType.AND, true, true, true],
    [GateType.AND, true, false, false],
    [GateType.AND, false, true, false],
    [GateType.AND, false, false, false],
    [GateType.OR, true, true, true],
    [GateType.OR, true, false, true],
    [GateType.OR, false, false, false],
    [GateType.OR, false, true, true],
    [GateType.XOR, true, false, true],
    [GateType.XOR, true, true, false],
    [GateType.XOR, false, true, true],
    [GateType.XOR, false, false, false],
  ];
  for (const [gate, a, b, expected] of cases) {
    const result = evaluateCircuit(twoInputOneOutput(gate, a, b));
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.values.get("out"), expected, `${gate} ${a} ${b}`);
    }
  }
});

test("NOT negates both input values", () => {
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

  const falseInput = setInputValue(circuit, "in", false);
  assert.ok(falseInput.ok);
  if (falseInput.ok) {
    const falseResult = evaluateCircuit(falseInput.circuit);
    assert.ok(falseResult.ok);
    if (falseResult.ok) {
      assert.equal(falseResult.values.get("out"), true);
    }
  }
});

test("multi-gate circuit evaluates in topological order", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "out", kind: "OUTPUT", label: "Y" },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "b", kind: "INPUT", label: "B", value: false },
      { id: "a", kind: "INPUT", label: "A", value: true },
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

test("multiple outputs are keyed by their stable node IDs", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "output-a", kind: "OUTPUT", label: "First" },
      { id: "output-b", kind: "OUTPUT", label: "Second" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "output-a", toPort: 0 },
      { id: "c2", from: "in-b", to: "output-b", toPort: 0 },
    ],
  };
  const result = evaluateCircuit(circuit);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.values.get("output-a"), true);
    assert.equal(result.values.get("output-b"), false);
  }
});

test("disconnected input nodes are evaluated without affecting outputs", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, false);
  circuit.nodes.push(
    { id: "unused", kind: "INPUT", label: "Unused", value: true },
    { id: "unused-not", kind: "GATE", label: "Unused NOT", gateType: GateType.NOT },
  );
  circuit.connections.push({ id: "c4", from: "unused", to: "unused-not", toPort: 0 });

  const result = evaluateCircuit(circuit);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.values.get("unused"), true);
    assert.equal(result.values.get("unused-not"), false);
    assert.equal(result.values.get("out"), false);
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

test("invalid circuits are rejected before evaluation", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, false);
  circuit.connections[0]!.from = "missing-input";

  const result = evaluateCircuit(circuit);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((error) => error.includes("missing source node: missing-input")));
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

test("a complete circuit passes validation", () => {
  const result = validateCircuit(twoInputOneOutput(GateType.AND, true, false));
  assert.deepEqual(result, { valid: true, errors: [] });
});

test("duplicate node and connection ids are rejected", () => {
  const duplicateNode = twoInputOneOutput(GateType.AND, true, false);
  duplicateNode.nodes.push({ id: "in-a", kind: "INPUT", label: "A2", value: false });
  assert.ok(validateCircuit(duplicateNode).errors.some((e) => e.includes("Duplicate node id: in-a")));

  const duplicateConnectionId = twoInputOneOutput(GateType.AND, true, false);
  duplicateConnectionId.connections[1]!.id = "c1";
  assert.ok(
    validateCircuit(duplicateConnectionId).errors.some((e) => e.includes("Duplicate connection id: c1")),
  );
});

test("invalid connection endpoints and directions are reported", () => {
  const missingSource = twoInputOneOutput(GateType.AND, true, false);
  missingSource.connections[0]!.from = "ghost";
  assert.ok(
    validateCircuit(missingSource).errors.some((e) => e.includes("missing source node: ghost")),
  );

  const invalidSource = twoInputOneOutput(GateType.AND, true, false);
  invalidSource.connections[0]!.from = "out";
  assert.ok(
    validateCircuit(invalidSource).errors.some((e) => e.includes("source is an OUTPUT node")),
  );

  const invalidDestination = twoInputOneOutput(GateType.AND, true, false);
  invalidDestination.connections[0]!.to = "in-a";
  assert.ok(
    validateCircuit(invalidDestination).errors.some((e) => e.includes("destination is an INPUT node")),
  );
});

test("duplicate wires, self-connections, and missing gate inputs are rejected", () => {
  const duplicateWire = twoInputOneOutput(GateType.AND, true, false);
  duplicateWire.connections.push({ id: "c4", from: "in-a", to: "gate", toPort: 0 });
  assert.ok(validateCircuit(duplicateWire).errors.some((e) => e.includes("duplicates an existing connection")));

  const selfConnection = twoInputOneOutput(GateType.AND, true, false);
  selfConnection.connections[0] = { id: "c1", from: "gate", to: "gate", toPort: 0 };
  assert.ok(validateCircuit(selfConnection).errors.some((e) => e.includes("self-connection")));

  const missingGateInput = twoInputOneOutput(GateType.AND, true, false);
  missingGateInput.connections = missingGateInput.connections.filter((connection) => connection.id !== "c2");
  assert.ok(
    validateCircuit(missingGateInput).errors.some((e) => e.includes("missing an input at port 1")),
  );
});

test("circuits require at least one input and output and outputs require an input wire", () => {
  const missingInput = twoInputOneOutput(GateType.AND, true, false);
  missingInput.nodes = missingInput.nodes.filter((node) => node.kind !== "INPUT");
  assert.ok(validateCircuit(missingInput).errors.some((e) => e.includes("at least one INPUT node")));

  const missingOutput = twoInputOneOutput(GateType.AND, true, false);
  missingOutput.nodes = missingOutput.nodes.filter((node) => node.kind !== "OUTPUT");
  assert.ok(validateCircuit(missingOutput).errors.some((e) => e.includes("at least one OUTPUT node")));

  const unconnectedOutput: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [],
  };
  assert.ok(
    validateCircuit(unconnectedOutput).errors.some((e) => e.includes("Output node out is missing an input")),
  );
});

test("setInputValue updates a switch", () => {
  const circuit = twoInputOneOutput(GateType.AND, false, false);
  const result = setInputValue(circuit, "in-a", true);
  assert.ok(result.ok);
  assert.deepEqual(circuit, twoInputOneOutput(GateType.AND, false, false));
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
  if (!toNot.ok) {
    assert.ok(toNot.errors.some((error) => error.includes("same arity")));
  }
  assert.deepEqual(circuit, twoInputOneOutput(GateType.AND, true, true));
});

test("addConnection accepts a complete valid connection", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [],
  };
  const result = addConnection(circuit, "in", "out", 0);
  assert.ok(result.ok);
  if (result.ok) {
    assert.deepEqual(result.circuit.connections, [
      { id: "conn-in-out-0", from: "in", to: "out", toPort: 0 },
    ]);
  }
  assert.deepEqual(circuit.connections, []);
});

test("addConnection rejects invalid ports and cycle-creating wires without mutation", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const original = {
    nodes: circuit.nodes.map((node) => ({ ...node })),
    connections: circuit.connections.map((connection) => ({ ...connection })),
  };
  const invalidPort = addConnection(circuit, "in-a", "out", 1);
  assert.equal(invalidPort.ok, false);
  if (!invalidPort.ok) {
    assert.ok(invalidPort.errors.some((error) => error.includes("invalid port")));
  }

  const occupiedPort = addConnection(circuit, "in-a", "gate", 0);
  assert.equal(occupiedPort.ok, false);
  if (!occupiedPort.ok) {
    assert.ok(occupiedPort.errors.some((error) => error.includes("already-occupied")));
  }

  const cycleCircuit: Circuit = {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "gate-a", kind: "GATE", label: "GA", gateType: GateType.AND },
      { id: "gate-b", kind: "GATE", label: "GB", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "gate-a", toPort: 0 },
      { id: "c2", from: "in-b", to: "gate-a", toPort: 1 },
      { id: "c3", from: "gate-a", to: "gate-b", toPort: 0 },
      { id: "c4", from: "in-b", to: "gate-b", toPort: 1 },
      { id: "c5", from: "gate-b", to: "out", toPort: 0 },
    ],
  };
  const incomplete = removeConnection(cycleCircuit, "c1");
  assert.ok(incomplete.ok);
  if (!incomplete.ok) return;
  const cycle = addConnection(incomplete.circuit, "gate-b", "gate-a", 0);
  assert.equal(cycle.ok, false);
  if (!cycle.ok) {
    assert.ok(cycle.errors.some((error) => error.includes("contains a cycle")));
  }
  assert.equal(cycleCircuit.connections.length, 5);
  assert.deepEqual(circuit, original);
});

test("removeConnection allows an incomplete circuit without mutating its input", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const original = {
    nodes: circuit.nodes.map((node) => ({ ...node })),
    connections: circuit.connections.map((connection) => ({ ...connection })),
  };
  const removed = removeConnection(circuit, "c1");
  assert.ok(removed.ok);
  if (removed.ok) {
    assert.deepEqual(
      removed.circuit.connections.map((connection) => connection.id),
      ["c2", "c3"],
    );
    assert.ok(validateCircuit(removed.circuit).errors.some((error) => error.includes("missing an input")));

    const reconnected = addConnection(removed.circuit, "in-a", "gate", 0);
    assert.ok(reconnected.ok);
    if (reconnected.ok) {
      assert.equal(validateCircuit(reconnected.circuit).valid, true);
      assert.ok(evaluateCircuit(reconnected.circuit).ok);
    }
  }
  assert.deepEqual(circuit, original);
  assert.equal(removeConnection(circuit, "missing").ok, false);

  const repairable: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "valid", from: "in", to: "out", toPort: 0 },
      { id: "invalid", from: "in", to: "out", toPort: 1 },
    ],
  };
  const result = removeConnection(repairable, "invalid");
  assert.ok(result.ok);
  if (result.ok) {
    assert.deepEqual(result.circuit.connections, [
      { id: "valid", from: "in", to: "out", toPort: 0 },
    ]);
  }
  assert.equal(repairable.connections.length, 2);
});

test("replaceConnectionDestination changes an endpoint and rejects occupied ports atomically", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const incomplete = removeConnection(circuit, "c2");
  assert.ok(incomplete.ok);
  if (!incomplete.ok) return;

  const moved = replaceConnectionDestination(incomplete.circuit, "c1", "gate", 1);
  assert.ok(moved.ok);
  if (moved.ok) {
    assert.deepEqual(moved.circuit.connections[0], {
      id: "c1",
      from: "in-a",
      to: "gate",
      toPort: 1,
    });
  }

  const occupied = replaceConnectionDestination(circuit, "c1", "gate", 1);
  assert.equal(occupied.ok, false);
  assert.deepEqual(circuit, twoInputOneOutput(GateType.AND, true, true));
});

test("replaceConnectionSource atomically validates a wire move", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const moved = replaceConnectionSource(circuit, "c1", "in-b");
  assert.ok(moved.ok);
  if (moved.ok) {
    assert.deepEqual(moved.circuit.connections[0], {
      id: "c1",
      from: "in-b",
      to: "gate",
      toPort: 0,
    });
  }

  const invalid = replaceConnectionSource(circuit, "c1", "out");
  assert.equal(invalid.ok, false);
  assert.deepEqual(circuit, twoInputOneOutput(GateType.AND, true, true));
});