import { GateType } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { PuzzleBundle } from "../types.ts";

/** G1 = AND of A and `second`, G2 = OR of G1 and C. Y = (A AND second) OR C.
 * Start: G1's second input is plugged into C instead of B, so Y = C = 0.
 * Goal: Y=1. Solution: move that wire from C to B. */
export const connectionValidationExample: PuzzleBundle = {
  puzzle: {
    id: "fixture-connection-reroute",
    type: PuzzleType.CONNECTION,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: true },
        { id: "in-c", kind: "INPUT", label: "C", value: false },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-c", to: "g1", toPort: 1 },
        { id: "c3", from: "g1", to: "g2", toPort: 0 },
        { id: "c4", from: "in-c", to: "g2", toPort: 1 },
        { id: "c5", from: "g2", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: true },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "in-c", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "out", toPort: 0 },
    ],
  },
};
