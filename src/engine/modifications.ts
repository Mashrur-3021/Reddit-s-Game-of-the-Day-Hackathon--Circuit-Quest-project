import { validateCircuit } from "./CircuitValidator.ts";
import type {
  Circuit,
  CircuitNode,
  Connection,
  GateNode,
  GateType,
  InputNode,
  NodeId,
} from "./types.ts";

export type ModificationResult =
  | { ok: true; circuit: Circuit }
  | { ok: false; errors: string[] };

function cloneCircuit(circuit: Circuit): Circuit {
  return {
    nodes: circuit.nodes.map((node) => ({ ...node })),
    connections: circuit.connections.map((connection) => ({ ...connection })),
  };
}

function replaceNode(circuit: Circuit, nextNode: CircuitNode): Circuit {
  return {
    ...circuit,
    nodes: circuit.nodes.map((node) => (node.id === nextNode.id ? nextNode : node)),
  };
}

export function setInputValue(circuit: Circuit, nodeId: NodeId, value: boolean): ModificationResult {
  const node = circuit.nodes.find(
    (candidate): candidate is InputNode =>
      candidate.id === nodeId && candidate.kind === "INPUT",
  );
  if (!node) {
    return { ok: false, errors: [`Input node not found: ${nodeId}`] };
  }
  const next = replaceNode(circuit, { ...node, value });
  return { ok: true, circuit: next };
}

export function setGateType(circuit: Circuit, nodeId: NodeId, gateType: GateType): ModificationResult {
  const node = circuit.nodes.find(
    (candidate): candidate is GateNode =>
      candidate.id === nodeId && candidate.kind === "GATE",
  );
  if (!node) {
    return { ok: false, errors: [`Gate node not found: ${nodeId}`] };
  }
  const next = replaceNode(circuit, { ...node, gateType });
  const validation = validateCircuit(next);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  return { ok: true, circuit: next };
}

export function addConnection(
  circuit: Circuit,
  from: NodeId,
  to: NodeId,
  toPort: number,
): ModificationResult {
  const id = `conn-${from}-${to}-${toPort}`;
  const connection: Connection = { id, from, to, toPort };
  const next: Circuit = { ...circuit, connections: [...circuit.connections, connection] };
  const validation = validateCircuit(next);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  return { ok: true, circuit: next };
}

export function removeConnection(circuit: Circuit, connectionId: string): ModificationResult {
  if (!circuit.connections.some((connection) => connection.id === connectionId)) {
    return { ok: false, errors: [`Connection not found: ${connectionId}`] };
  }
  const next: Circuit = {
    ...circuit,
    connections: circuit.connections.filter((connection) => connection.id !== connectionId),
  };
  return { ok: true, circuit: next };
}

export function cloneInitialCircuit(circuit: Circuit): Circuit {
  return cloneCircuit(circuit);
}