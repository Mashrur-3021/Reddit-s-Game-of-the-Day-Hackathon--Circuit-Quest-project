import { evaluateCircuit } from "../../engine/CircuitEvaluator.ts";
import { cloneInitialCircuit, setInputValue } from "../../engine/modifications.ts";
import type { Circuit, NodeId } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../../engine/types.ts";
import type { PuzzleBundle } from "../types.ts";
import { validateTemplate, type TemplateResult } from "./templateHelpers.ts";

export type SwitchTemplateOptions = {
  id: string;
  solution: Circuit;
  outputId: NodeId;
  initialInputValues: Readonly<Record<NodeId, boolean>>;
};

/** Builds an output-state SWITCH puzzle by changing only the selected inputs. */
export function createSwitchTemplate(options: SwitchTemplateOptions): TemplateResult {
  const evaluatedSolution = evaluateCircuit(options.solution);
  if (!evaluatedSolution.ok) {
    return { ok: false, errors: evaluatedSolution.errors };
  }
  const expected = evaluatedSolution.values.get(options.outputId);
  if (expected === undefined) {
    return { ok: false, errors: [`Output ${options.outputId} has no value`] };
  }

  let initialCircuit = cloneInitialCircuit(options.solution);
  for (const [inputId, value] of Object.entries(options.initialInputValues)) {
    const changed = setInputValue(initialCircuit, inputId, value);
    if (!changed.ok) return { ok: false, errors: changed.errors };
    initialCircuit = changed.circuit;
  }

  const bundle: PuzzleBundle = {
    puzzle: {
      id: options.id,
      type: PuzzleType.SWITCH,
      initialCircuit,
      objective: {
        type: ObjectiveType.OUTPUT_STATE,
        outputId: options.outputId,
        expected,
      },
    },
    solution: cloneInitialCircuit(options.solution),
  };
  return validateTemplate(bundle);
}
