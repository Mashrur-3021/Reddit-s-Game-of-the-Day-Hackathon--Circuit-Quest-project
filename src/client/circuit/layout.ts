import { getGateInputCount, topologicalOrder } from '../../engine/GraphUtils.ts';
import type { Circuit, CircuitNode, Connection, NodeId } from '../../engine/types';
import { CIRCUIT_SIZING } from './theme.ts';

export type Point = {
  readonly x: number;
  readonly y: number;
};

export type NodeLayout = {
  readonly node: CircuitNode;
  readonly layer: number;
  readonly indexInLayer: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly inputPorts: readonly Point[];
  readonly outputPort: Point | null;
};

export type ConnectionLayout = {
  readonly connection: Connection;
  readonly from: Point;
  readonly to: Point;
  readonly points: readonly Point[];
};

export type LayoutBounds = {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
};

export type CircuitLayout = {
  readonly nodes: ReadonlyMap<NodeId, NodeLayout>;
  readonly nodeList: readonly NodeLayout[];
  readonly connections: ReadonlyMap<string, ConnectionLayout>;
  readonly connectionList: readonly ConnectionLayout[];
  readonly layers: readonly (readonly NodeId[])[];
  readonly bounds: LayoutBounds;
};

export type LayoutOptions = {
  readonly inputWidth?: number;
  readonly inputHeight?: number;
  readonly gateWidth?: number;
  readonly gateHeight?: number;
  readonly outputWidth?: number;
  readonly outputHeight?: number;
  readonly portSpacing?: number;
  readonly layerGapX?: number;
  readonly nodeGapY?: number;
  readonly boardPadding?: number;
  readonly wireStubLength?: number;
  readonly center?: Point;
};

type ResolvedLayoutOptions = {
  readonly inputWidth: number;
  readonly inputHeight: number;
  readonly gateWidth: number;
  readonly gateHeight: number;
  readonly outputWidth: number;
  readonly outputHeight: number;
  readonly portSpacing: number;
  readonly layerGapX: number;
  readonly nodeGapY: number;
  readonly boardPadding: number;
  readonly wireStubLength: number;
  readonly center: Point;
};

function resolveOptions(options?: LayoutOptions): ResolvedLayoutOptions {
  return {
    inputWidth: options?.inputWidth ?? CIRCUIT_SIZING.node.inputWidth,
    inputHeight: options?.inputHeight ?? CIRCUIT_SIZING.node.inputHeight,
    gateWidth: options?.gateWidth ?? CIRCUIT_SIZING.node.gateWidth,
    gateHeight: options?.gateHeight ?? CIRCUIT_SIZING.node.gateHeight,
    outputWidth: options?.outputWidth ?? CIRCUIT_SIZING.node.outputWidth,
    outputHeight: options?.outputHeight ?? CIRCUIT_SIZING.node.outputHeight,
    portSpacing: options?.portSpacing ?? CIRCUIT_SIZING.port.spacing,
    layerGapX: options?.layerGapX ?? CIRCUIT_SIZING.layout.layerGapX,
    nodeGapY: options?.nodeGapY ?? CIRCUIT_SIZING.layout.nodeGapY,
    boardPadding: options?.boardPadding ?? CIRCUIT_SIZING.layout.boardPadding,
    wireStubLength: options?.wireStubLength ?? CIRCUIT_SIZING.wire.stubLength,
    center: options?.center ?? { x: 0, y: 0 },
  };
}

export function getNodeDimensions(
  node: CircuitNode,
  options?: LayoutOptions,
): { readonly width: number; readonly height: number } {
  const resolved = resolveOptions(options);
  switch (node.kind) {
    case 'INPUT':
      return { width: resolved.inputWidth, height: resolved.inputHeight };
    case 'GATE':
      return { width: resolved.gateWidth, height: resolved.gateHeight };
    case 'OUTPUT':
      return { width: resolved.outputWidth, height: resolved.outputHeight };
  }
}

export function getPortPositions(
  node: CircuitNode,
  center: Point,
  width: number,
  portSpacing: number = CIRCUIT_SIZING.port.spacing,
): {
  readonly inputPorts: readonly Point[];
  readonly outputPort: Point | null;
} {
  const leftX = center.x - width / 2;
  const rightX = center.x + width / 2;

  if (node.kind === 'INPUT') {
    return {
      inputPorts: [],
      outputPort: { x: rightX, y: center.y },
    };
  }

  if (node.kind === 'OUTPUT') {
    return {
      inputPorts: [{ x: leftX, y: center.y }],
      outputPort: null,
    };
  }

  const inputCount = getGateInputCount(node.gateType);
  const inputPorts: Point[] = [];
  if (inputCount === 1) {
    inputPorts.push({ x: leftX, y: center.y });
  } else {
    const totalSpan = (inputCount - 1) * portSpacing;
    const startY = center.y - totalSpan / 2;
    for (let i = 0; i < inputCount; i += 1) {
      inputPorts.push({ x: leftX, y: startY + i * portSpacing });
    }
  }

  return {
    inputPorts,
    outputPort: { x: rightX, y: center.y },
  };
}

function assignNodeLayers(circuit: Circuit): Map<NodeId, number> {
  const nodeById = new Map<NodeId, CircuitNode>();
  for (const node of circuit.nodes) {
    nodeById.set(node.id, node);
  }

  const incomingFrom = new Map<NodeId, NodeId[]>();
  for (const node of circuit.nodes) {
    incomingFrom.set(node.id, []);
  }
  for (const conn of circuit.connections) {
    incomingFrom.get(conn.to)?.push(conn.from);
  }

  const order = topologicalOrder(circuit);
  const seen = new Set<NodeId>(order);
  for (const node of circuit.nodes) {
    if (!seen.has(node.id)) {
      order.push(node.id);
    }
  }

  const layerById = new Map<NodeId, number>();
  let maxNonOutputLayer = 0;

  for (const id of order) {
    const node = nodeById.get(id);
    if (!node) continue;

    if (node.kind === 'INPUT') {
      layerById.set(id, 0);
      continue;
    }

    if (node.kind === 'GATE') {
      let maxUpstream = 0;
      for (const fromId of incomingFrom.get(id) ?? []) {
        const fromLayer = layerById.get(fromId);
        if (fromLayer !== undefined && fromLayer > maxUpstream) {
          maxUpstream = fromLayer;
        }
      }
      const layer = Math.max(1, maxUpstream + 1);
      layerById.set(id, layer);
      if (layer > maxNonOutputLayer) {
        maxNonOutputLayer = layer;
      }
    }
  }

  const outputLayer = maxNonOutputLayer + 1;
  for (const node of circuit.nodes) {
    if (node.kind === 'OUTPUT') {
      layerById.set(node.id, outputLayer);
    }
  }

  return layerById;
}

function orderLayers(
  circuit: Circuit,
  layerById: Map<NodeId, number>,
): readonly (readonly NodeId[])[] {
  const originalIndex = new Map<NodeId, number>();
  circuit.nodes.forEach((node, idx) => {
    originalIndex.set(node.id, idx);
  });

  const incomingFrom = new Map<NodeId, NodeId[]>();
  for (const node of circuit.nodes) {
    incomingFrom.set(node.id, []);
  }
  for (const conn of circuit.connections) {
    incomingFrom.get(conn.to)?.push(conn.from);
  }

  let maxLayer = 0;
  for (const layer of layerById.values()) {
    if (layer > maxLayer) {
      maxLayer = layer;
    }
  }

  const layers: NodeId[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const node of circuit.nodes) {
    const layer = layerById.get(node.id) ?? 0;
    layers[layer]?.push(node.id);
  }

  const rowIndex = new Map<NodeId, number>();
  const layer0 = layers[0] ?? [];
  layer0.forEach((id, idx) => {
    rowIndex.set(id, idx);
  });

  for (let l = 1; l < layers.length; l += 1) {
    const layerNodes = layers[l];
    if (!layerNodes) continue;

    layerNodes.sort((a, b) => {
      const aParents = incomingFrom.get(a) ?? [];
      const bParents = incomingFrom.get(b) ?? [];

      const avgRow = (parents: readonly NodeId[]): number => {
        if (parents.length === 0) return Number.POSITIVE_INFINITY;
        let sum = 0;
        let count = 0;
        for (const p of parents) {
          const r = rowIndex.get(p);
          if (r !== undefined) {
            sum += r;
            count += 1;
          }
        }
        return count > 0 ? sum / count : Number.POSITIVE_INFINITY;
      };

      const aAvg = avgRow(aParents);
      const bAvg = avgRow(bParents);
      if (aAvg !== bAvg) {
        return aAvg - bAvg;
      }
      return (originalIndex.get(a) ?? 0) - (originalIndex.get(b) ?? 0);
    });

    layerNodes.forEach((id, idx) => {
      rowIndex.set(id, idx);
    });
  }

  return layers;
}

function routeConnection(
  from: Point,
  to: Point,
  stubLength: number,
  laneOffset: number,
): readonly Point[] {
  const startStubX = from.x + stubLength;
  const endStubX = to.x - stubLength;

  if (Math.abs(from.y - to.y) < 0.5 && endStubX >= startStubX) {
    return [from, to];
  }

  if (endStubX >= startStubX) {
    const midX = (startStubX + endStubX) / 2 + laneOffset;
    return [
      from,
      { x: midX, y: from.y },
      { x: midX, y: to.y },
      to,
    ];
  }

  const detourY = (from.y + to.y) / 2 + (from.y <= to.y ? -48 : 48);
  return [
    from,
    { x: startStubX, y: from.y },
    { x: startStubX, y: detourY },
    { x: endStubX, y: detourY },
    { x: endStubX, y: to.y },
    to,
  ];
}

export function layoutCircuit(
  circuit: Circuit,
  options?: LayoutOptions,
): CircuitLayout {
  const resolved = resolveOptions(options);
  const layerById = assignNodeLayers(circuit);
  const layers = orderLayers(circuit, layerById);

  const nodeById = new Map<NodeId, CircuitNode>();
  for (const node of circuit.nodes) {
    nodeById.set(node.id, node);
  }

  const nodes = new Map<NodeId, NodeLayout>();
  const nodeList: NodeLayout[] = [];

  const layerCount = Math.max(1, layers.length);
  const totalWidthSpan = (layerCount - 1) * resolved.layerGapX;
  const startX = resolved.center.x - totalWidthSpan / 2;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  layers.forEach((layerNodes, layerIdx) => {
    const x = startX + layerIdx * resolved.layerGapX;
    const count = layerNodes.length;
    const totalHeightSpan = Math.max(0, count - 1) * resolved.nodeGapY;
    const startY = resolved.center.y - totalHeightSpan / 2;

    layerNodes.forEach((id, indexInLayer) => {
      const node = nodeById.get(id);
      if (!node) return;

      const y = startY + indexInLayer * resolved.nodeGapY;
      const { width, height } = getNodeDimensions(node, resolved);
      const { inputPorts, outputPort } = getPortPositions(
        node,
        { x, y },
        width,
        resolved.portSpacing,
      );

      const layout: NodeLayout = {
        node,
        layer: layerIdx,
        indexInLayer,
        x,
        y,
        width,
        height,
        inputPorts,
        outputPort,
      };

      nodes.set(id, layout);
      nodeList.push(layout);

      minX = Math.min(minX, x - width / 2);
      maxX = Math.max(maxX, x + width / 2);
      minY = Math.min(minY, y - height / 2);
      maxY = Math.max(maxY, y + height / 2);
    });
  });

  const connections = new Map<string, ConnectionLayout>();
  const connectionList: ConnectionLayout[] = [];

  // Spread vertical wire segments slightly within each layer gap to reduce overlap.
  const gapCounts = new Map<string, number>();
  const gapSeen = new Map<string, number>();
  for (const conn of circuit.connections) {
    const fromNode = nodes.get(conn.from);
    const toNode = nodes.get(conn.to);
    if (!fromNode || !toNode) continue;
    const key = `${fromNode.layer}->${toNode.layer}`;
    gapCounts.set(key, (gapCounts.get(key) ?? 0) + 1);
  }

  for (const conn of circuit.connections) {
    const fromNode = nodes.get(conn.from);
    const toNode = nodes.get(conn.to);
    if (!fromNode || !toNode || !fromNode.outputPort) continue;

    const toPortPoint = toNode.inputPorts[conn.toPort] ?? toNode.inputPorts[0];
    if (!toPortPoint) continue;

    const key = `${fromNode.layer}->${toNode.layer}`;
    const totalInGap = gapCounts.get(key) ?? 1;
    const indexInGap = gapSeen.get(key) ?? 0;
    gapSeen.set(key, indexInGap + 1);

    const laneStep = 10;
    const laneOffset = (indexInGap - (totalInGap - 1) / 2) * laneStep;

    const points = routeConnection(
      fromNode.outputPort,
      toPortPoint,
      resolved.wireStubLength,
      laneOffset,
    );

    const connLayout: ConnectionLayout = {
      connection: conn,
      from: fromNode.outputPort,
      to: toPortPoint,
      points,
    };

    connections.set(conn.id, connLayout);
    connectionList.push(connLayout);
  }

  if (nodeList.length === 0) {
    minX = resolved.center.x;
    maxX = resolved.center.x;
    minY = resolved.center.y;
    maxY = resolved.center.y;
  } else {
    minX -= resolved.boardPadding;
    maxX += resolved.boardPadding;
    minY -= resolved.boardPadding;
    maxY += resolved.boardPadding;
  }

  return {
    nodes,
    nodeList,
    connections,
    connectionList,
    layers,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}
