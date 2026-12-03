import { detectCycle, getGateInputCount } from "./GraphUtils.ts";
import type { Circuit, CircuitNode, NodeId } from "./types.ts";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function isCircuitNode(node: CircuitNode): boolean {
  return node.kind === "INPUT" || node.kind === "GATE" || node.kind === "OUTPUT";
}

export function validateCircuit(circuit: Circuit): ValidationResult {
  const errors: string[] = [];
  const nodeById = new Map<NodeId, CircuitNode>();

  for (const node of circuit.nodes) {
    if (!isCircuitNode(node)) {
      errors.push(`Node has an unknown kind: ${JSON.stringify(node)}`);
      continue;
    }
    if (nodeById.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
      continue;
    }
    nodeById.set(node.id, node);
  }

  const connectionIds = new Set<string>();
  const occupiedPorts = new Set<string>();
  const connectionKeys = new Set<string>();

  for (const connection of circuit.connections) {
    if (connectionIds.has(connection.id)) {
      errors.push(`Duplicate connection id: ${connection.id}`);
    }
    connectionIds.add(connection.id);

    const from = nodeById.get(connection.from);
    const to = nodeById.get(connection.to);

    if (!from) {
      errors.push(`Connection ${connection.id} references missing source node: ${connection.from}`);
    } else if (from.kind === "OUTPUT") {
      errors.push(`Connection ${connection.id} source is an OUTPUT node: ${connection.from}`);
    }

    if (!to) {
      errors.push(
        `Connection ${connection.id} references missing destination node: ${connection.to}`,
      );
    } else if (to.kind === "OUTPUT") {
      if (connection.toPort !== 0) {
        errors.push(
          `Connection ${connection.id} uses invalid port ${connection.toPort} for OUTPUT node ${to.id} (only port 0 is allowed)`,
        );
      }
      const portKey = `${to.id}:${connection.toPort}`;
      if (occupiedPorts.has(portKey)) {
        errors.push(
          `Connection ${connection.id} targets already-occupied port ${connection.toPort} of OUTPUT node ${to.id}`,
        );
      }
      occupiedPorts.add(portKey);
    } else if (to.kind === "INPUT") {
      errors.push(
        `Connection ${connection.id} destination is an INPUT node: ${connection.to}`,
      );
    } else {
      const inputCount = getGateInputCount(to.gateType);
      if (connection.toPort < 0 || connection.toPort >= inputCount) {
        errors.push(
          `Connection ${connection.id} uses invalid port ${connection.toPort} for gate ${to.id} (${to.gateType} has ${inputCount} input(s))`,
        );
      }
      const portKey = `${to.id}:${connection.toPort}`;
      if (occupiedPorts.has(portKey)) {
        errors.push(
          `Connection ${connection.id} targets already-occupied port ${connection.toPort} of gate ${to.id}`,
        );
      }
      occupiedPorts.add(portKey);
    }

    if (connection.from === connection.to) {
      errors.push(`Connection ${connection.id} is a self-connection on node ${connection.from}`);
    }

    const key = `${connection.from}->${connection.to}:${connection.toPort}`;
    if (connectionKeys.has(key)) {
      errors.push(`Connection ${connection.id} duplicates an existing connection ${key}`);
    }
    connectionKeys.add(key);
  }

  const cycle = detectCycle(circuit);
  if (cycle !== null) {
    errors.push(`Circuit contains a cycle: ${cycle.join(" -> ")}`);
  }

  return { valid: errors.length === 0, errors };
}