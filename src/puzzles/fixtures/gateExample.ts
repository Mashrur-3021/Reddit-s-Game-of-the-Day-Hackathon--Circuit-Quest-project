import { GateType } from "../../engine/types.ts";
import type { Circuit } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { PuzzleBundle } from "../types.ts";

/** Wiring shared by the start and the solution: G1 takes A and B, G2 takes G1 and C. */
function circuit(g1: GateType, g2: GateType): Circuit {
  return {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: false },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "in-c", kind: "INPUT", label: "C", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: g1 },
      { id: "g2", kind: "GATE", label: "G2", gateType: g2 },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "in-c", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "out", toPort: 0 },
    ],
  };
}

const rows = (
  [
    [false, false, false, false],
    [false, false, true, false],
    [false, true, false, false],
    [false, true, true, true],
    [true, false, false, false],
    [true, false, true, true],
    [true, true, false, false],
    [true, true, true, false],
  ] as const
).map(([a, b, c, expected]) => ({
  inputs: { "in-a": a, "in-b": b, "in-c": c },
  expected,
}));

/**
 * Goal: Y = (A XOR B) AND C.
 * Start: G1 is OR instead of XOR, which is wrong only when A and B are both 1.
 * Solution: change G1 back to XOR.
 */
export const gateExample: PuzzleBundle = {
  puzzle: {
    id: "fixture-gate-1",
    type: PuzzleType.GATE,
    initialCircuit: circuit(GateType.OR, GateType.AND),
    objective: {
      type: ObjectiveType.TRUTH_TABLE,
      outputId: "out",
      inputIds: ["in-a", "in-b", "in-c"],
      rows,
    },
  },
  solution: circuit(GateType.XOR, GateType.AND),
};
