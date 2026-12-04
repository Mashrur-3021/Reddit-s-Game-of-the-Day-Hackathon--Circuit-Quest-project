import { validateCircuit } from "./CircuitValidator.ts";
import { getGateInputCount } from "./GraphUtils.ts";
import { GateType } from "./types.ts";
import type {
  Circuit,
  CircuitNode,
  Connection,
  GateNode,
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

function validateModification(
  circuit: Circuit,
  allowIncomplete: boolean = false,
): ModificationResult {
  const validation = validateCircuit(circuit, { allowIncomplete });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  return { ok: true, circuit };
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
  return validateModification(next);
}

export function setGateType(circuit: Circuit, nodeId: NodeId, gateType: GateType): ModificationResult {
  const node = circuit.nodes.find(
    (candidate): candidate is GateNode =>
      candidate.id === nodeId && candidate.kind === "GATE",
  );
  if (!node) {
    return { ok: false, errors: [`Gate node not found: ${nodeId}`] };
  }
  if (getGateInputCount(node.gateType) !== getGateInputCount(gateType)) {
    return {
      ok: false,
      errors: [`Gate ${nodeId} can only be replaced with a gate of the same arity`],
    };
  }
  const next = replaceNode(circuit, { ...node, gateType });
  return validateModification(next);
}

export function cycleGateType(circuit: Circuit, nodeId: NodeId): ModificationResult {
  const node = circuit.nodes.find(
    (candidate): candidate is GateNode =>
      candidate.id === nodeId && candidate.kind === "GATE",
  );
  if (!node) {
    return { ok: false, errors: [`Gate node not found: ${nodeId}`] };
  }

  const twoInputTypes: GateType[] = [GateType.AND, GateType.OR, GateType.XOR];
  const currentIndex = twoInputTypes.indexOf(node.gateType);
  if (currentIndex === -1) {
    return {
      ok: false,
      errors: [`Gate ${nodeId} has no alternate gate type with the same input count`],
    };
  }
  const nextType = twoInputTypes[(currentIndex + 1) % twoInputTypes.length];
  if (!nextType) {
    return { ok: false, errors: [`Unable to cycle gate ${nodeId}`] };
  }
  return setGateType(circuit, nodeId, nextType);
}

function uniqueConnectionId(circuit: Circuit, baseId: string): string {
  const usedIds = new Set(circuit.connections.map((connection) => connection.id));
  let id = baseId;
  let suffix = 1;
  while (usedIds.has(id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }
  return id;
}

export function addConnection(
  circuit: Circuit,
  from: NodeId,
  to: NodeId,
  toPort: number,
): ModificationResult {
  const id = uniqueConnectionId(circuit, `conn-${from}-${to}-${toPort}`);
  const connection: Connection = { id, from, to, toPort };
  const next: Circuit = { ...circuit, connections: [...circuit.connections, connection] };
  return validateModification(next, true);
}

export function replaceConnectionSource(
  circuit: Circuit,
  connectionId: string,
  from: NodeId,
): ModificationResult {
  const connection = circuit.connections.find((candidate) => candidate.id === connectionId);
  if (!connection) {
    return { ok: false, errors: [`Connection not found: ${connectionId}`] };
  }
  const next: Circuit = {
    ...circuit,
    connections: circuit.connections.map((candidate) =>
      candidate.id === connectionId ? { ...candidate, from } : candidate,
    ),
  };
  return validateModification(next, true);
}

export function replaceConnectionDestination(
  circuit: Circuit,
  connectionId: string,
  to: NodeId,
  toPort: number,
): ModificationResult {
  const connection = circuit.connections.find((candidate) => candidate.id === connectionId);
  if (!connection) {
    return { ok: false, errors: [`Connection not found: ${connectionId}`] };
  }
  const next: Circuit = {
    ...circuit,
    connections: circuit.connections.map((candidate) =>
      candidate.id === connectionId ? { ...candidate, to, toPort } : candidate,
    ),
  };
  return validateModification(next, true);
}

export function removeConnection(circuit: Circuit, connectionId: string): ModificationResult {
  if (!circuit.connections.some((connection) => connection.id === connectionId)) {
    return { ok: false, errors: [`Connection not found: ${connectionId}`] };
  }
  const next: Circuit = {
    ...circuit,
    connections: circuit.connections.filter((connection) => connection.id !== connectionId),
  };
  return validateModification(next, true);
}

export function cloneInitialCircuit(circuit: Circuit): Circuit {
  return cloneCircuit(circuit);
}