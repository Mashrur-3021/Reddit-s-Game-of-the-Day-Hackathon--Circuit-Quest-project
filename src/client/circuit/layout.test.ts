import assert from "node:assert/strict";
import { test } from "node:test";
import { GateType } from "../../engine/types.ts";
import type { Circuit, CircuitNode } from "../../engine/types.ts";
import { CIRCUIT_SIZING } from "./theme.ts";
import {
  getNodeDimensions,
  getPortPositions,
  layoutCircuit,
} from "./layout.ts";

void test("getNodeDimensions returns default sizing for each node kind", () => {
  const inputNode: CircuitNode = {
    id: "in",
    kind: "INPUT",
    label: "A",
    value: false,
  };
  const gateNode: CircuitNode = {
    id: "g",
    kind: "GATE",
    label: "G",
    gateType: GateType.AND,
  };
  const outputNode: CircuitNode = {
    id: "out",
    kind: "OUTPUT",
    label: "Y",
  };

  assert.deepEqual(getNodeDimensions(inputNode), {
    width: CIRCUIT_SIZING.node.inputWidth,
    height: CIRCUIT_SIZING.node.inputHeight,
  });
  assert.deepEqual(getNodeDimensions(gateNode), {
    width: CIRCUIT_SIZING.node.gateWidth,
    height: CIRCUIT_SIZING.node.gateHeight,
  });
  assert.deepEqual(getNodeDimensions(outputNode), {
    width: CIRCUIT_SIZING.node.outputWidth,
    height: CIRCUIT_SIZING.node.outputHeight,
  });
});

void test("getNodeDimensions respects custom LayoutOptions", () => {
  const gateNode: CircuitNode = {
    id: "g",
    kind: "GATE",
    label: "G",
    gateType: GateType.OR,
  };

  assert.deepEqual(
    getNodeDimensions(gateNode, { gateWidth: 120, gateHeight: 70 }),
    { width: 120, height: 70 },
  );
});

void test("getPortPositions places ports for INPUT, OUTPUT, 1-input GATE, and 2-input GATE", () => {
  const center = { x: 100, y: 200 };
  const width = 80;

  const inputPorts = getPortPositions(
    { id: "in", kind: "INPUT", label: "A", value: true },
    center,
    width,
  );
  assert.deepEqual(inputPorts, {
    inputPorts: [],
    outputPort: { x: 140, y: 200 },
  });

  const outputPorts = getPortPositions(
    { id: "out", kind: "OUTPUT", label: "Y" },
    center,
    width,
  );
  assert.deepEqual(outputPorts, {
    inputPorts: [{ x: 60, y: 200 }],
    outputPort: null,
  });

  const notPorts = getPortPositions(
    { id: "not", kind: "GATE", label: "N", gateType: GateType.NOT },
    center,
    width,
  );
  assert.deepEqual(notPorts, {
    inputPorts: [{ x: 60, y: 200 }],
    outputPort: { x: 140, y: 200 },
  });

  const andPorts = getPortPositions(
    { id: "and", kind: "GATE", label: "A", gateType: GateType.AND },
    center,
    width,
    20,
  );
  assert.deepEqual(andPorts, {
    inputPorts: [
      { x: 60, y: 190 },
      { x: 60, y: 210 },
    ],
    outputPort: { x: 140, y: 200 },
  });
});

void test("layoutCircuit handles an empty circuit", () => {
  const empty: Circuit = { nodes: [], connections: [] };
  const result = layoutCircuit(empty, { center: { x: 300, y: 150 } });

  assert.equal(result.nodeList.length, 0);
  assert.equal(result.nodes.size, 0);
  assert.equal(result.connectionList.length, 0);
  assert.equal(result.connections.size, 0);
  assert.deepEqual(result.layers, [[]]);
  assert.deepEqual(result.bounds, {
    minX: 300,
    minY: 150,
    maxX: 300,
    maxY: 150,
    width: 0,
    height: 0,
  });
});

void test("layoutCircuit assigns layers by topological depth and aligns outputs to final layer", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "b", kind: "INPUT", label: "B", value: false },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.NOT },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.AND },
      { id: "outDirect", kind: "OUTPUT", label: "Y1" },
      { id: "outDeep", kind: "OUTPUT", label: "Y2" },
    ],
    connections: [
      { id: "c1", from: "a", to: "g1", toPort: 0 },
      { id: "c2", from: "g1", to: "g2", toPort: 0 },
      { id: "c3", from: "b", to: "g2", toPort: 1 },
      { id: "c4", from: "b", to: "outDirect", toPort: 0 },
      { id: "c5", from: "g2", to: "outDeep", toPort: 0 },
    ],
  };

  const layout = layoutCircuit(circuit);

  assert.equal(layout.layers.length, 4);
  assert.equal(layout.nodes.get("a")?.layer, 0);
  assert.equal(layout.nodes.get("b")?.layer, 0);
  assert.equal(layout.nodes.get("g1")?.layer, 1);
  assert.equal(layout.nodes.get("g2")?.layer, 2);
  assert.equal(layout.nodes.get("outDirect")?.layer, 3);
  assert.equal(layout.nodes.get("outDeep")?.layer, 3);
});

void test("layoutCircuit orders nodes in later layers by parent average row", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: false },
      { id: "b", kind: "INPUT", label: "B", value: true },
      // gBottom appears first in nodes[] but connects to second input "b"
      { id: "gBottom", kind: "GATE", label: "GB", gateType: GateType.NOT },
      // gTop appears second in nodes[] but connects to first input "a"
      { id: "gTop", kind: "GATE", label: "GT", gateType: GateType.NOT },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "b", to: "gBottom", toPort: 0 },
      { id: "c2", from: "a", to: "gTop", toPort: 0 },
      { id: "c3", from: "gTop", to: "out", toPort: 0 },
    ],
  };

  const layout = layoutCircuit(circuit);
  assert.deepEqual(layout.layers[1], ["gTop", "gBottom"]);
  assert.equal(layout.nodes.get("gTop")?.indexInLayer, 0);
  assert.equal(layout.nodes.get("gBottom")?.indexInLayer, 1);
});

void test("layoutCircuit centers positions and computes padded bounds", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: true },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [{ id: "c1", from: "in", to: "out", toPort: 0 }],
  };

  const layout = layoutCircuit(circuit, {
    center: { x: 400, y: 300 },
    layerGapX: 200,
    inputWidth: 80,
    inputHeight: 40,
    outputWidth: 100,
    outputHeight: 60,
    boardPadding: 20,
  });

  const inNode = layout.nodes.get("in");
  const outNode = layout.nodes.get("out");
  assert.ok(inNode);
  assert.ok(outNode);
  assert.equal(inNode.node.id, "in");
  assert.equal(outNode.node.id, "out");
  assert.equal(layout.connections.get("c1")?.connection.id, "c1");

  assert.equal(inNode.x, 300);
  assert.equal(inNode.y, 300);
  assert.equal(outNode.x, 500);
  assert.equal(outNode.y, 300);

  // Left edge: 300 - 40 = 260; right edge: 500 + 50 = 550
  // Top/bottom from tallest node (outputHeight 60): 300 +/- 30
  assert.deepEqual(layout.bounds, {
    minX: 240,
    minY: 250,
    maxX: 570,
    maxY: 350,
    width: 330,
    height: 100,
  });

  // Straight horizontal wire between aligned ports
  const conn = layout.connections.get("c1");
  assert.ok(conn);
  assert.deepEqual(conn.points, [
    { x: 340, y: 300 },
    { x: 450, y: 300 },
  ]);
});

void test("layoutCircuit routes orthogonal bends with lane offsets and detour wires when stubs overlap", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "a", kind: "INPUT", label: "A", value: true },
      { id: "b", kind: "INPUT", label: "B", value: false },
      { id: "g", kind: "GATE", label: "G", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "a", to: "g", toPort: 0 },
      { id: "c2", from: "b", to: "g", toPort: 1 },
      { id: "c3", from: "g", to: "out", toPort: 0 },
    ],
  };

  const normalLayout = layoutCircuit(circuit, {
    layerGapX: 200,
    nodeGapY: 100,
    wireStubLength: 10,
  });

  const c1 = normalLayout.connections.get("c1");
  const c2 = normalLayout.connections.get("c2");
  assert.ok(c1);
  assert.ok(c2);
  assert.equal(c1.points.length, 4);
  assert.equal(c2.points.length, 4);
  // Two wires in the 0->1 gap get distinct midX values separated by laneStep (10)
  const c1MidX = c1.points[1]?.x;
  const c2MidX = c2.points[1]?.x;
  assert.ok(c1MidX !== undefined && c2MidX !== undefined);
  assert.equal(c2MidX - c1MidX, 10);

  // Force endStubX < startStubX by using a huge wireStubLength relative to layerGapX
  const tightLayout = layoutCircuit(circuit, {
    layerGapX: 110,
    nodeGapY: 100,
    wireStubLength: 40,
  });
  const tightC1 = tightLayout.connections.get("c1");
  assert.ok(tightC1);
  assert.equal(tightC1.points.length, 6);
});

void test("layoutCircuit skips invalid connections without throwing", () => {
  const circuit: Circuit = {
    nodes: [
      { id: "in", kind: "INPUT", label: "A", value: false },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "missing", from: "in", to: "does-not-exist", toPort: 0 },
      { id: "from-output", from: "out", to: "in", toPort: 0 },
    ],
  };

  const layout = layoutCircuit(circuit);
  assert.equal(layout.connectionList.length, 0);
  assert.equal(layout.connections.size, 0);
});
