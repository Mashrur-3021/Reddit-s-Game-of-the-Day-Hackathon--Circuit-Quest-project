import { evaluateCircuit } from "../engine/CircuitEvaluator.ts";
import type { EvaluationResult } from "../engine/CircuitEvaluator.ts";
import type { Circuit, NodeId } from "../engine/types.ts";
import type { Objective } from "./types.ts";

export type ObjectiveResult =
  | { ok: true; satisfied: boolean }
  | { ok: false; errors: string[] };

function checkOutputState(
  circuit: Circuit,
  outputId: NodeId,
  expected: boolean,
  evaluation: EvaluationResult,
): ObjectiveResult {
  const output = circuit.nodes.find((node) => node.id === outputId);
  if (!output || output.kind !== "OUTPUT") {
    return { ok: false, errors: [`Objective output ${outputId} is not an OUTPUT node`] };
  }

  if (!evaluation.ok) return evaluation;
  const value = evaluation.values.get(outputId);
  if (value === undefined) {
    return { ok: false, errors: [`Output ${outputId} has no value`] };
  }
  return { ok: true, satisfied: value === expected };
}

/** Checks the designated output, always evaluating the supplied circuit. */
export function checkObjective(
  circuit: Circuit,
  objective: Objective,
): ObjectiveResult {
  const evaluation = evaluateCircuit(circuit);
  return checkOutputState(circuit, objective.outputId, objective.expected, evaluation);
}
