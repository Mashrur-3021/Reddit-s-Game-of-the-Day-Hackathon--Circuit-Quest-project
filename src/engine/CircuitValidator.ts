import { detectCycle, getGateInputCount } from "./GraphUtils.ts";
import { GateType } from "./types.ts";
import type { Circuit, CircuitNode, Connection, GateType as GateTypeValue, NodeId } from "./types.ts";

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};

export type ValidationOptions = {
  readonly allowIncomplete?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGateType(value: unknown): value is GateTypeValue {
  return Object.values(GateType).some((gateType) => gateType === value);
}

function isCircuitNode(node: unknown): node is CircuitNode {
  if (!isRecord(node)) return false;
  if (typeof node.id !== "string" || typeof node.label !== "string") return false;
  if (node.kind === "INPUT") return typeof node.value === "boolean";
  if (node.kind === "GATE") return isGateType(node.gateType);
  return node.kind === "OUTPUT";
}

function isConnection(connection: unknown): connection is Connection {
  return (
    isRecord(connection) &&
    typeof connection.id === "string" &&
    typeof connection.from === "string" &&
    typeof connection.to === "string" &&
    typeof connection.toPort === "number"
  );
}

export function isCircuitShape(value: unknown): value is Circuit {
  return (
    isRecord(value) &&
    Array.isArray(value.nodes) &&
    value.nodes.every(isCircuitNode) &&
    Array.isArray(value.connections) &&
    value.connections.every(isConnection)
  );
}

export function validateCircuit(
  circuit: Circuit,
  options: ValidationOptions = {},
): ValidationResult {
  const errors: string[] = [];
  const nodeById = new Map<NodeId, CircuitNode>();

  if (!isCircuitShape(circuit)) {
    return { valid: false, errors: ["Circuit has an invalid structure"] };
  }

  for (const node of circuit.nodes) {
    if (!isCircuitNode(node)) {
      errors.push(`Node has an invalid shape or kind: ${JSON.stringify(node)}`);
      continue;
    }
    if (node.id.trim() === "") errors.push("Node id must not be empty");
    if (node.label.trim() === "") errors.push(`Node ${node.id} label must not be empty`);
    if (nodeById.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
      continue;
    }
    nodeById.set(node.id, node);
  }

  const uniqueNodes = [...nodeById.values()];
  if (!uniqueNodes.some((node) => node.kind === "INPUT")) {
    errors.push("Circuit must contain at least one INPUT node");
  }
  if (!uniqueNodes.some((node) => node.kind === "OUTPUT")) {
    errors.push("Circuit must contain at least one OUTPUT node");
  }

  const connectionIds = new Set<string>();
  const occupiedPorts = new Set<string>();
  const connectedPorts = new Set<string>();
  const connectionKeys = new Set<string>();
  const incomingCounts = new Map<NodeId, number>();

  for (const connection of circuit.connections) {
    if (!isConnection(connection)) {
      errors.push(`Connection has an invalid shape: ${JSON.stringify(connection)}`);
      continue;
    }
    if (connection.id.trim() === "") errors.push("Connection id must not be empty");
    if (connection.from.trim() === "" || connection.to.trim() === "") {
      errors.push(`Connection ${connection.id} must reference non-empty node ids`);
    }
    if (!Number.isInteger(connection.toPort)) {
      errors.push(`Connection ${connection.id} has an invalid port: ${connection.toPort}`);
      continue;
    }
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
    } else if (to.kind === "INPUT") {
      errors.push(`Connection ${connection.id} destination is an INPUT node: ${connection.to}`);
    } else {
      const inputCount = to.kind === "OUTPUT" ? 1 : getGateInputCount(to.gateType);
      const validPort =
        Number.isInteger(connection.toPort) &&
        connection.toPort >= 0 &&
        connection.toPort < inputCount;
      if (!validPort) {
        const destination = to.kind === "OUTPUT" ? "OUTPUT node" : `gate (${to.gateType})`;
        errors.push(
          `Connection ${connection.id} uses invalid port ${connection.toPort} for ${destination} ${to.id} (valid ports: 0-${inputCount - 1})`,
        );
      }

      const portKey = JSON.stringify([to.id, connection.toPort]);
      if (occupiedPorts.has(portKey)) {
        errors.push(
          `Connection ${connection.id} targets already-occupied port ${connection.toPort} of ${to.kind === "OUTPUT" ? "OUTPUT node" : "gate"} ${to.id}`,
        );
      }
      occupiedPorts.add(portKey);

      if (from && from.kind !== "OUTPUT" && validPort) {
        connectedPorts.add(portKey);
        incomingCounts.set(to.id, (incomingCounts.get(to.id) ?? 0) + 1);
      }
    }

    if (connection.from === connection.to) {
      errors.push(`Connection ${connection.id} is a self-connection on node ${connection.from}`);
    }

    const key = JSON.stringify([connection.from, connection.to, connection.toPort]);
    if (connectionKeys.has(key)) {
      errors.push(`Connection ${connection.id} duplicates an existing connection ${key}`);
    }
    connectionKeys.add(key);
  }

  for (const node of uniqueNodes) {
    const incomingCount = incomingCounts.get(node.id) ?? 0;
    if (node.kind === "GATE") {
      const inputCount = getGateInputCount(node.gateType);
      for (let port = 0; port < inputCount; port++) {
        if (!options.allowIncomplete && !connectedPorts.has(JSON.stringify([node.id, port]))) {
          errors.push(`Gate ${node.id} (${node.gateType}) is missing an input at port ${port}`);
        }
      }
    } else if (node.kind === "OUTPUT" && incomingCount === 0 && !options.allowIncomplete) {
      errors.push(`Output node ${node.id} is missing an input connection`);
    } else if (node.kind === "OUTPUT" && incomingCount > 1) {
      errors.push(
        `Output node ${node.id} must have exactly one incoming connection, but has ${incomingCount}`,
      );
    }
  }

  const cycleConnections = circuit.connections.filter((connection) => {
    if (!isConnection(connection)) return false;
    const from = nodeById.get(connection.from);
    const to = nodeById.get(connection.to);
    return from !== undefined && from.kind !== "OUTPUT" && to !== undefined && to.kind !== "INPUT";
  });
  const cycle = detectCycle({ nodes: uniqueNodes, connections: cycleConnections });
  if (cycle !== null) {
    errors.push(`Circuit contains a cycle: ${cycle.join(" -> ")}`);
  }

  return { valid: errors.length === 0, errors };
}
