import assert from "node:assert/strict";
import { test } from "node:test";
import { checkObjective } from "../objective.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";
import { TEMPLATES, templateCount, templateByIndex } from "./designedTemplates.ts";

test("template count matches the designed list", () => {
  assert.equal(templateCount(), TEMPLATES.length);
});

test("every template index resolves to a template", () => {
  for (let i = 0; i < templateCount(); i++) {
    assert.ok(templateByIndex(i));
  }
  assert.equal(templateByIndex(-1), undefined);
  assert.equal(templateByIndex(templateCount()), undefined);
});

test("every designed template passes validatePuzzleBundle", () => {
  for (const { title, bundle } of TEMPLATES) {
    const result = validatePuzzleBundle(bundle);
    assert.deepEqual(result, { valid: true, errors: [] }, title);
  }
});

test("every template's solution satisfies its objective", () => {
  for (const { title, bundle } of TEMPLATES) {
    const result = checkObjective(bundle.solution, bundle.puzzle.objective);
    if (!result.ok) assert.fail(`${title}: solution check errored: ${result.errors.join(", ")}`);
    assert.ok(result.satisfied, `${title}: solution does not satisfy objective`);
  }
});

test("every template's initial circuit is not already solved", () => {
  for (const { title, bundle } of TEMPLATES) {
    const result = checkObjective(bundle.puzzle.initialCircuit, bundle.puzzle.objective);
    if (!result.ok) assert.fail(`${title}: initial check errored: ${result.errors.join(", ")}`);
    assert.equal(result.satisfied, false, `${title}: initial circuit is already solved`);
  }
});

test("every template solution differs only by its own mechanic", () => {
  for (const { title, bundle } of TEMPLATES) {
    const initById = new Map(bundle.puzzle.initialCircuit.nodes.map((n) => [n.id, n]));
    const solById = new Map(bundle.solution.nodes.map((n) => [n.id, n]));
    // Same nodes, ids, labels.
    assert.equal(bundle.puzzle.initialCircuit.nodes.length, bundle.solution.nodes.length, title);
    for (const [id, node] of initById) {
      const other = solById.get(id);
      assert.ok(other, `${title}: solution missing node ${id}`);
      assert.equal(other.kind, node.kind, `${title}: kind changed for ${id}`);
      assert.equal(other.label, node.label, `${title}: label changed for ${id}`);
    }
    // Same number of connections.
    assert.equal(
      bundle.puzzle.initialCircuit.connections.length,
      bundle.solution.connections.length,
      title,
    );
  }
});
