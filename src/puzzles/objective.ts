import { evaluateCircuit } from "../engine/CircuitEvaluator.ts";
import type { Circuit, NodeId } from "../engine/types.ts";
import { ObjectiveType } from "./types.ts";
import type {
  Objective,
  OutputStateObjective,
  TruthTableObjective,
  TruthTableRow,
} from "./types.ts";

export type ObjectiveResult =
  | { ok: true; satisfied: boolean; failedRows: number[] }
  | { ok: false; errors: string[] };

export type TruthTableResult =
  | { ok: true; rows: TruthTableRow[] }
  | { ok: false; errors: string[] };

/** Largest input count computeTruthTable accepts (2^8 = 256 rows). */
export const MAX_TRUTH_TABLE_INPUTS = 8;

/** Copy of the circuit with the given INPUT nodes set to the given values. */
function withInputValues(circuit: Circuit, values: Record<NodeId, boolean>): Circuit {
  return {
    ...circuit,
    nodes: circuit.nodes.map((node) => {
      if (node.kind !== "INPUT") return node;
      const value = values[node.id];
      return value === undefined ? node : { ...node, value };
    }),
  };
}

/** Evaluates the circuit and returns the value shown by one OUTPUT node. */
function readOutput(
  circuit: Circuit,
  outputId: NodeId,
): { ok: true; value: boolean } | { ok: false; errors: string[] } {
  const node = circuit.nodes.find((n) => n.id === outputId);
  if (!node || node.kind !== "OUTPUT") {
    return { ok: false, errors: [`Objective output ${outputId} is not an OUTPUT node`] };
  }
  const result = evaluateCircuit(circuit);
  if (!result.ok) return result;
  const value = result.values.get(outputId);
  if (value === undefined) {
    return { ok: false, errors: [`Output ${outputId} has no value`] };
  }
  return { ok: true, value };
}

function checkInputIds(circuit: Circuit, inputIds: NodeId[]): string[] {
  const errors: string[] = [];
  if (inputIds.length === 0) errors.push("Truth table needs at least one input");
  for (const id of inputIds) {
    const node = circuit.nodes.find((n) => n.id === id);
    if (!node || node.kind !== "INPUT") {
      errors.push(`Truth table input ${id} is not an INPUT node`);
    }
  }
  return errors;
}

function checkOutputState(circuit: Circuit, objective: OutputStateObjective): ObjectiveResult {
  const output = readOutput(circuit, objective.outputId);
  if (!output.ok) return output;
  return { ok: true, satisfied: output.value === objective.expected, failedRows: [] };
}

function checkTruthTable(circuit: Circuit, objective: TruthTableObjective): ObjectiveResult {
  const errors = checkInputIds(circuit, objective.inputIds);
  if (objective.rows.length === 0) errors.push("Truth table needs at least one row");
  objective.rows.forEach((row, index) => {
    for (const id of objective.inputIds) {
      if (row.inputs[id] === undefined) {
        errors.push(`Truth table row ${index} is missing a value for input ${id}`);
      }
    }
  });
  if (errors.length > 0) return { ok: false, errors };

  const failedRows: number[] = [];
  for (const [index, row] of objective.rows.entries()) {
    const output = readOutput(withInputValues(circuit, row.inputs), objective.outputId);
    if (!output.ok) return output;
    if (output.value !== row.expected) failedRows.push(index);
  }
  return { ok: true, satisfied: failedRows.length === 0, failedRows };
}

/**
 * Pure check: does this circuit meet the objective?
 * OUTPUT_STATE uses the INPUT values as they are.
 * TRUTH_TABLE overrides the listed inputs row by row, so the current switch positions don't matter.
 */
export function checkObjective(circuit: Circuit, objective: Objective): ObjectiveResult {
  switch (objective.type) {
    case ObjectiveType.OUTPUT_STATE:
      return checkOutputState(circuit, objective);
    case ObjectiveType.TRUTH_TABLE:
      return checkTruthTable(circuit, objective);
  }
}

/**
 * Builds the full truth table of a circuit by trying every input combination.
 * The first input is the most significant bit, so rows run 00, 01, 10, 11 for two inputs.
 * Templates use this to derive an objective from a known solution circuit.
 */
export function computeTruthTable(
  circuit: Circuit,
  outputId: NodeId,
  inputIds: NodeId[],
): TruthTableResult {
  const errors = checkInputIds(circuit, inputIds);
  if (inputIds.length > MAX_TRUTH_TABLE_INPUTS) {
    errors.push(`Truth table supports at most ${MAX_TRUTH_TABLE_INPUTS} inputs`);
  }
  if (errors.length > 0) return { ok: false, errors };

  const rows: TruthTableRow[] = [];
  const total = 2 ** inputIds.length;
  for (let combo = 0; combo < total; combo++) {
    const inputs: Record<NodeId, boolean> = {};
    inputIds.forEach((id, position) => {
      inputs[id] = ((combo >> (inputIds.length - 1 - position)) & 1) === 1;
    });
    const output = readOutput(withInputValues(circuit, inputs), outputId);
    if (!output.ok) return output;
    rows.push({ inputs, expected: output.value });
  }
  return { ok: true, rows };
}
