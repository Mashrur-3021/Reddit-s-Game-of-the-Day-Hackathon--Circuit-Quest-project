import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCircuit } from "./CircuitValidator.ts";
import { detectCycle, topologicalOrder } from "./GraphUtils.ts";
import { GateType } from "./types.ts";
import type { Circuit } from "./types.ts";

test("topological ordering is deterministic for a DAG and preserves opaque node IDs", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "output:final", kind: "OUTPUT", label: "Y" },
      { id: "gate->final", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "input:right", kind: "INPUT", label: "B", value: false },
      { id: "gate:first", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "input:left", kind: "INPUT", label: "A", value: true },
    ],
    connections: [
      { id: "c1", from: "gate:first", to: "output:final", toPort: 0 },
      { id: "c2", from: "input:left", to: "gate:first", toPort: 0 },
      { id: "c3", from: "input:right", to: "gate->final", toPort: 0 },
    ],
  };

  assert.deepEqual(topologicalOrder(circuit), [
    "input:right",
    "input:left",
    "gate->final",
    "gate:first",
    "output:final",
  ]);
});

test("topological ordering includes disconnected nodes", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "output", kind: "OUTPUT", label: "Y" },
      { id: "isolated", kind: "INPUT", label: "Unused", value: false },
      { id: "source", kind: "INPUT", label: "A", value: true },
    ],
    connections: [{ id: "c1", from: "source", to: "output", toPort: 0 }],
  };

  assert.deepEqual(topologicalOrder(circuit), ["isolated", "source", "output"]);
});

test("cycle detection returns a closed path, including cycles in disconnected components", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "source", kind: "INPUT", label: "A", value: true },
      { id: "cycle:a", kind: "GATE", label: "A", gateType: GateType.AND },
      { id: "cycle:b", kind: "GATE", label: "B", gateType: GateType.OR },
    ],
    connections: [
      { id: "c1", from: "cycle:a", to: "cycle:b", toPort: 0 },
      { id: "c2", from: "cycle:b", to: "cycle:a", toPort: 0 },
    ],
  };

  assert.deepEqual(detectCycle(circuit), ["cycle:a", "cycle:b", "cycle:a"]);
  assert.ok(
    validateCircuit(circuit).errors.includes("Circuit contains a cycle: cycle:a -> cycle:b -> cycle:a"),
  );
});

test("unknown connection endpoints do not enter graph traversal", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "source", kind: "INPUT", label: "A", value: true },
      { id: "output", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "missing-source", from: "ghost", to: "output", toPort: 0 },
      { id: "missing-destination", from: "source", to: "phantom", toPort: 0 },
      { id: "valid", from: "source", to: "output", toPort: 0 },
    ],
  };

  assert.deepEqual(topologicalOrder(circuit), ["source", "output"]);
  assert.equal(detectCycle(circuit), null);
});
