import { cloneInitialCircuit, replaceConnectionSource } from "../../engine/modifications.ts";
import type { Circuit, NodeId } from "../../engine/types.ts";
import { PuzzleType } from "../../engine/types.ts";
import type { PuzzleBundle } from "../types.ts";
import { outputStateFor, validateTemplate, type TemplateResult } from "./templateHelpers.ts";

export type ConnectionTemplateOptions = {
  id: string;
  solution: Circuit;
  outputId: NodeId;
  initialConnectionSources: Readonly<Record<string, NodeId>>;
};

/** Builds an output-state CONNECTION puzzle by moving a connection source plug. */
export function createConnectionTemplate(options: ConnectionTemplateOptions): TemplateResult {
  const objective = outputStateFor(options.solution, options.outputId);
  if (!objective.ok) return { ok: false, errors: objective.errors };

  let initialCircuit = cloneInitialCircuit(options.solution);
  for (const [connectionId, sourceId] of Object.entries(options.initialConnectionSources)) {
    const changed = replaceConnectionSource(initialCircuit, connectionId, sourceId);
    if (!changed.ok) return { ok: false, errors: changed.errors };
    initialCircuit = changed.circuit;
  }

  const bundle: PuzzleBundle = {
    puzzle: {
      id: options.id,
      type: PuzzleType.CONNECTION,
      initialCircuit,
      objective: objective.objective,
    },
    solution: cloneInitialCircuit(options.solution),
  };
  return validateTemplate(bundle);
}
