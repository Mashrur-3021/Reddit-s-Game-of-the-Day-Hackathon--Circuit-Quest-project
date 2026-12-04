import { GateType } from "./types.ts";
import type { Circuit, CircuitNode, GateNode, NodeId } from "./types.ts";

export function getGateInputCount(gateType: GateType): number {
  switch (gateType) {
    case GateType.AND:
    case GateType.OR:
    case GateType.XOR:
      return 2;
    case GateType.NOT:
      return 1;
  }
}

export function isGateNode(node: CircuitNode): node is GateNode {
  return node.kind === "GATE";
}

function buildAdjacency(circuit: Circuit): {
  indegree: Map<NodeId, number>;
  outgoing: Map<NodeId, NodeId[]>;
} {
  const indegree = new Map<NodeId, number>();
  const outgoing = new Map<NodeId, NodeId[]>();

  for (const node of circuit.nodes) {
    if (!indegree.has(node.id)) {
      indegree.set(node.id, 0);
      outgoing.set(node.id, []);
    }
  }

  for (const connection of circuit.connections) {
    const destinations = outgoing.get(connection.from);
    const current = indegree.get(connection.to);
    if (destinations !== undefined && current !== undefined) {
      destinations.push(connection.to);
      indegree.set(connection.to, current + 1);
    }
  }

  return { indegree, outgoing };
}

export function topologicalOrder(circuit: Circuit): NodeId[] {
  const { indegree, outgoing } = buildAdjacency(circuit);
  const queue: NodeId[] = [];

  for (const [id, degree] of indegree) {
    if (degree === 0) {
      queue.push(id);
    }
  }

  const order: NodeId[] = [];
  for (let queueIndex = 0; queueIndex < queue.length; queueIndex += 1) {
    const id = queue[queueIndex];
    if (id === undefined) {
      continue;
    }
    order.push(id);
    for (const next of outgoing.get(id) ?? []) {
      const degree = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, degree);
      if (degree === 0) {
        queue.push(next);
      }
    }
  }

  return order;
}

export function detectCycle(circuit: Circuit): NodeId[] | null {
  const outgoing = new Map<NodeId, NodeId[]>();
  for (const node of circuit.nodes) {
    if (!outgoing.has(node.id)) {
      outgoing.set(node.id, []);
    }
  }
  for (const connection of circuit.connections) {
    const destinations = outgoing.get(connection.from);
    if (destinations !== undefined && outgoing.has(connection.to)) {
      destinations.push(connection.to);
    }
  }

  const state = new Map<NodeId, "visiting" | "visited">();
  const stack: NodeId[] = [];
  const stackIndex = new Map<NodeId, number>();

  const visit = (id: NodeId): NodeId[] | null => {
    state.set(id, "visiting");
    stackIndex.set(id, stack.length);
    stack.push(id);

    for (const next of outgoing.get(id) ?? []) {
      const nextState = state.get(next);
      if (nextState === "visiting") {
        const start = stackIndex.get(next);
        if (start !== undefined) {
          return [...stack.slice(start), next];
        }
      }
      if (nextState === undefined) {
        const found = visit(next);
        if (found !== null) {
          return found;
        }
      }
    }

    stack.pop();
    stackIndex.delete(id);
    state.set(id, "visited");
    return null;
  };

  for (const node of circuit.nodes) {
    if (state.get(node.id) === undefined) {
      const cycle = visit(node.id);
      if (cycle !== null) {
        return cycle;
      }
    }
  }

  return null;
}