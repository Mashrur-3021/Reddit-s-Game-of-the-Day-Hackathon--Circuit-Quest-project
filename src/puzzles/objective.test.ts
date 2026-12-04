import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateCircuit } from "../engine/CircuitEvaluator.ts";
import { cloneInitialCircuit, setInputValue } from "../engine/modifications.ts";
import { GateType, ObjectiveType } from "../engine/types.ts";
import type { Circuit } from "../engine/types.ts";
import { checkObjective } from "./objective.ts";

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

test("OUTPUT_STATE is satisfied when the referenced output matches", () => {
  const result = checkObjective(twoInputOneOutput(GateType.AND, true, true), {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  });
  assert.deepEqual(result, { ok: true, satisfied: true });
});

test("OUTPUT_STATE is not satisfied when the output differs", () => {
  const result = checkObjective(twoInputOneOutput(GateType.AND, true, false), {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  });
  assert.deepEqual(result, { ok: true, satisfied: false });
});

test("switch input changes are evaluated, checked, and reset from the initial circuit", () => {
  const initialCircuit = twoInputOneOutput(GateType.AND, true, false);
  const objective = {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  } as const;
  const updated = setInputValue(initialCircuit, "in-b", true);
  assert.ok(updated.ok);
  if (!updated.ok) return;

  const evaluation = evaluateCircuit(updated.circuit);
  assert.ok(evaluation.ok);
  assert.deepEqual(checkObjective(updated.circuit, objective), {
    ok: true,
    satisfied: true,
  });
  assert.equal(setInputValue(updated.circuit, "gate", true).ok, false);
  const initialInput = initialCircuit.nodes.find((node) => node.id === "in-b");
  assert.ok(initialInput?.kind === "INPUT");
  if (initialInput?.kind === "INPUT") assert.equal(initialInput.value, false);

  const resetCircuit = cloneInitialCircuit(initialCircuit);
  assert.deepEqual(resetCircuit, initialCircuit);
  assert.notEqual(resetCircuit, initialCircuit);
});

test("unknown or wrong-kind output is an error", () => {
  const circuit = twoInputOneOutput(GateType.AND, true, true);
  const missing = checkObjective(circuit, {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "ghost",
    expected: true,
  });
  const notOutput = checkObjective(circuit, {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "gate",
    expected: true,
  });
  assert.equal(missing.ok, false);
  assert.equal(notOutput.ok, false);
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
  const result = checkObjective(broken, {
    type: ObjectiveType.OUTPUT_STATE,
    outputId: "out",
    expected: true,
  });
  assert.equal(result.ok, false);
});
