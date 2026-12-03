import { getGateInputCount, topologicalOrder } from "./GraphUtils.ts";
import { validateCircuit } from "./CircuitValidator.ts";
import { GateType } from "./types.ts";
import type { Circuit, CircuitNode, NodeId } from "./types.ts";

export type EvaluationResult =
  | { ok: true; values: Map<NodeId, boolean> }
  | { ok: false; errors: string[] };

function applyGate(gateType: GateType, inputs: boolean[]): boolean {
  switch (gateType) {
    case GateType.AND:
      return inputs[0] === true && inputs[1] === true;
    case GateType.OR:
      return inputs[0] === true || inputs[1] === true;
    case GateType.XOR:
      return inputs[0] !== inputs[1];
    case GateType.NOT:
      return inputs[0] !== true;
  }
}

export function evaluateCircuit(circuit: Circuit): EvaluationResult {
  const validation = validateCircuit(circuit);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const nodeById = new Map<NodeId, CircuitNode>();
  for (const node of circuit.nodes) {
    nodeById.set(node.id, node);
  }

  const incoming = new Map<NodeId, Array<{ port: number; from: NodeId }>>();
  for (const connection of circuit.connections) {
    const list = incoming.get(connection.to) ?? [];
    list.push({ port: connection.toPort, from: connection.from });
    incoming.set(connection.to, list);
  }

  const values = new Map<NodeId, boolean>();
  const order = topologicalOrder(circuit);

  for (const id of order) {
    const node = nodeById.get(id);
    if (!node) {
      return { ok: false, errors: [`Evaluation referenced missing node: ${id}`] };
    }

    if (node.kind === "INPUT") {
      values.set(node.id, node.value);
      continue;
    }

    if (node.kind === "OUTPUT") {
      const sources = incoming.get(node.id) ?? [];
      if (sources.length !== 1) {
        return {
          ok: false,
          errors: [`Output node ${node.id} must have exactly one incoming connection`],
        };
      }
      const sourceValue = values.get(sources[0]!.from);
      if (sourceValue === undefined) {
        return {
          ok: false,
          errors: [`Output node ${node.id} reads from unevaluated node ${sources[0]!.from}`],
        };
      }
      values.set(node.id, sourceValue);
      continue;
    }

    const inputCount = getGateInputCount(node.gateType);
    const gateInputs: boolean[] = new Array<boolean>(inputCount);
    const sources = incoming.get(node.id) ?? [];
    for (const source of sources) {
      const value = values.get(source.from);
      if (value === undefined) {
        return {
          ok: false,
          errors: [`Gate ${node.id} reads from unevaluated node ${source.from}`],
        };
      }
      gateInputs[source.port] = value;
    }
    for (let port = 0; port < inputCount; port++) {
      if (!(port in gateInputs)) {
        return {
          ok: false,
          errors: [`Gate ${node.id} (${node.gateType}) is missing an input at port ${port}`],
        };
      }
    }
    values.set(node.id, applyGate(node.gateType, gateInputs));
  }

  return { ok: true, values };
}