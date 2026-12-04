import { cloneInitialCircuit, setGateType } from "../../engine/modifications.ts";
import type { Circuit, GateType, NodeId } from "../../engine/types.ts";
import { PuzzleType } from "../../engine/types.ts";
import type { PuzzleBundle } from "../types.ts";
import { outputStateFor, validateTemplate, type TemplateResult } from "./templateHelpers.ts";

export type GateTemplateOptions = {
  id: string;
  solution: Circuit;
  outputId: NodeId;
  initialGateTypes: Readonly<Record<NodeId, GateType>>;
};

/** Builds an output-state GATE puzzle by swapping gate types without changing wiring or arity. */
export function createGateTemplate(options: GateTemplateOptions): TemplateResult {
  const objective = outputStateFor(options.solution, options.outputId);
  if (!objective.ok) return { ok: false, errors: objective.errors };

  let initialCircuit = cloneInitialCircuit(options.solution);
  for (const [gateId, gateType] of Object.entries(options.initialGateTypes)) {
    const changed = setGateType(initialCircuit, gateId, gateType);
    if (!changed.ok) return { ok: false, errors: changed.errors };
    initialCircuit = changed.circuit;
  }

  const bundle: PuzzleBundle = {
    puzzle: {
      id: options.id,
      type: PuzzleType.GATE,
      initialCircuit,
      objective: objective.objective,
    },
    solution: cloneInitialCircuit(options.solution),
  };
  return validateTemplate(bundle);
}
