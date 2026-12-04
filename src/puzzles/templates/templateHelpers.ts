import { evaluateCircuit } from "../../engine/CircuitEvaluator.ts";
import type { Circuit, NodeId, OutputStateObjective } from "../../engine/types.ts";
import { ObjectiveType } from "../../engine/types.ts";
import type { PuzzleBundle } from "../types.ts";
import { validatePuzzleBundle } from "../validatePuzzle.ts";

export type TemplateResult =
  | { ok: true; bundle: PuzzleBundle }
  | { ok: false; errors: string[] };

export function outputStateFor(circuit: Circuit, outputId: NodeId):
  | { ok: true; objective: OutputStateObjective }
  | { ok: false; errors: string[] } {
  const result = evaluateCircuit(circuit);
  if (!result.ok) return { ok: false, errors: result.errors };
  const expected = result.values.get(outputId);
  if (expected === undefined) return { ok: false, errors: [`Output ${outputId} has no value`] };

  return {
    ok: true,
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId, expected },
  };
}

export function validateTemplate(bundle: PuzzleBundle): TemplateResult {
  const result = validatePuzzleBundle(bundle);
  return result.valid ? { ok: true, bundle } : { ok: false, errors: result.errors };
}
