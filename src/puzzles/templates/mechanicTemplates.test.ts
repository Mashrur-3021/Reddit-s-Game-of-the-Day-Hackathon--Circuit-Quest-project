import assert from "node:assert/strict";
import { test } from "node:test";
import { GateType, ObjectiveType, PuzzleType } from "../../engine/types.ts";
import { checkObjective } from "../objective.ts";
import { connectionExample } from "../fixtures/connectionExample.ts";
import { gateExample } from "../fixtures/gateExample.ts";
import { switchExample } from "../fixtures/switchExample.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import { TEMPLATES } from "./designedTemplates.ts";
import { createGateTemplate } from "./gateTemplate.ts";

const exampleBundles = [switchExample, gateExample, connectionExample] as const;

test("example fixtures use the three mechanic-specific puzzle types", () => {
  assert.deepEqual(
    exampleBundles.map(({ puzzle }) => puzzle.type),
    [PuzzleType.SWITCH, PuzzleType.GATE, PuzzleType.CONNECTION],
  );
});

test("each fixture is structurally valid with a known solution", () => {
  for (const bundle of exampleBundles) {
    assert.deepEqual(validatePuzzleBundle(bundle), { valid: true, errors: [] }, bundle.puzzle.id);
  }
});

test("fixtures start unsolved and their known solutions meet their objectives", () => {
  for (const bundle of exampleBundles) {
    const initial = checkObjective(bundle.puzzle.initialCircuit, bundle.puzzle.objective);
    const solution = checkObjective(bundle.solution, bundle.puzzle.objective);
    assert.ok(initial.ok, bundle.puzzle.id);
    assert.equal(initial.satisfied, false, bundle.puzzle.id);
    assert.ok(solution.ok, bundle.puzzle.id);
    assert.equal(solution.satisfied, true, bundle.puzzle.id);
  }
});

test("SWITCH uses an output-state objective and only the switch changes", () => {
  assert.equal(switchExample.puzzle.objective.type, ObjectiveType.OUTPUT_STATE);
  const initialInputs = switchExample.puzzle.initialCircuit.nodes.filter(
    (node) => node.kind === "INPUT",
  );
  const solutionInputs = switchExample.solution.nodes.filter((node) => node.kind === "INPUT");
  assert.deepEqual(
    solutionInputs.filter((node, index) => node.value !== initialInputs[index]?.value).map((node) => node.id),
    ["power-main-switch"],
  );

  const unauthorizedChange = structuredClone(switchExample);
  unauthorizedChange.solution.nodes = unauthorizedChange.solution.nodes.map((node) =>
    node.id === "reactor-enable-gate" && node.kind === "GATE"
      ? { ...node, gateType: GateType.OR }
      : node,
  );
  assert.ok(
    validatePuzzleBundle(unauthorizedChange).errors.some((error) =>
      error.includes("SWITCH solution must not change any gate type"),
    ),
  );
});

test("GATE uses an output-state objective and only changes a same-arity gate", () => {
  assert.equal(gateExample.puzzle.objective.type, ObjectiveType.OUTPUT_STATE);
  const initialGate = gateExample.puzzle.initialCircuit.nodes.find(
    (node) => node.kind === "GATE",
  );
  const solutionGate = gateExample.solution.nodes.find((node) => node.kind === "GATE");
  assert.ok(initialGate?.kind === "GATE" && solutionGate?.kind === "GATE");
  assert.equal(initialGate.gateType, GateType.AND);
  assert.equal(solutionGate.gateType, GateType.XOR);

  const unauthorizedChange = structuredClone(gateExample);
  unauthorizedChange.solution.nodes = unauthorizedChange.solution.nodes.map((node) =>
    node.id === "parity-input-alpha" && node.kind === "INPUT"
      ? { ...node, value: false }
      : node,
  );
  assert.ok(
    validatePuzzleBundle(unauthorizedChange).errors.some((error) =>
      error.includes("GATE solution must not change any input value"),
    ),
  );

  const rejectedArityChange = createGateTemplate({
    id: "invalid-different-arity-gate",
    solution: gateExample.solution,
    outputId: "parity-result-output",
    initialGateTypes: { "parity-check-gate": GateType.NOT },
  });
  assert.equal(rejectedArityChange.ok, false);
});

test("CONNECTION uses an output-state objective and only moves a connection source", () => {
  assert.equal(connectionExample.puzzle.objective.type, ObjectiveType.OUTPUT_STATE);
  const initialConnections = new Map(
    connectionExample.puzzle.initialCircuit.connections.map((connection) => [
      connection.id,
      connection,
    ]),
  );
  const changedConnections = connectionExample.solution.connections.filter(
    (connection) => initialConnections.get(connection.id)?.from !== connection.from,
  );
  assert.deepEqual(changedConnections.map((connection) => connection.id), ["south-sensor-feed"]);

  const unauthorizedChange = structuredClone(connectionExample);
  unauthorizedChange.solution.nodes = unauthorizedChange.solution.nodes.map((node) =>
    node.id === "sensor-north-input" && node.kind === "INPUT"
      ? { ...node, value: false }
      : node,
  );
  assert.ok(
    validatePuzzleBundle(unauthorizedChange).errors.some((error) =>
      error.includes("CONNECTION solution must not change any input value"),
    ),
  );

  const changedDestination = structuredClone(connectionExample);
  changedDestination.solution.connections = changedDestination.solution.connections.map(
    (connection) =>
      connection.id === "south-sensor-feed"
        ? { ...connection, toPort: 0 }
        : connection,
  );
  assert.ok(
    validatePuzzleBundle(changedDestination).errors.some((error) =>
      error.includes("CONNECTION solution must not change a connection destination or port"),
    ),
  );
});

test("fixtures and templates do not add a difficulty field", () => {
  for (const { puzzle } of [...exampleBundles, ...TEMPLATES.map(({ bundle }) => bundle)]) {
    assert.equal(Object.hasOwn(puzzle, "difficulty"), false, puzzle.id);
  }
});

test("repeated puzzle types remain valid", () => {
  const repeatedSwitchBundles = [switchExample, structuredClone(switchExample)];
  assert.deepEqual(
    repeatedSwitchBundles.map(({ puzzle }) => puzzle.type),
    [PuzzleType.SWITCH, PuzzleType.SWITCH],
  );
  for (const bundle of repeatedSwitchBundles) {
    assert.deepEqual(validatePuzzleBundle(bundle), { valid: true, errors: [] });
  }

  const repeatedTemplateTypes = TEMPLATES.map(({ bundle }) => bundle.puzzle.type);
  assert.ok(repeatedTemplateTypes.filter((type) => type === PuzzleType.SWITCH).length > 1);
  assert.ok(repeatedTemplateTypes.filter((type) => type === PuzzleType.GATE).length > 1);
});
