import type { Circuit } from "../../engine/types.ts";
import { GateType } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { PuzzleBundle } from "../types.ts";

/** G1 = AND of A and `second`, G2 = OR of G1 and C. Only G1's second wire differs between versions. */
function circuit(second: "in-b" | "in-c"): Circuit {
  return {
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
      { id: "c2", from: second, to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "in-c", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "out", toPort: 0 },
    ],
  };
}

const rows = (
  [
    [false, false, false, false],
    [false, false, true, true],
    [false, true, false, false],
    [false, true, true, true],
    [true, false, false, false],
    [true, false, true, true],
    [true, true, false, true],
    [true, true, true, true],
  ] as const
).map(([a, b, c, expected]) => ({
  inputs: { "in-a": a, "in-b": b, "in-c": c },
  expected,
}));

/**
 * Goal: Y = (A AND B) OR C.
 * Start: G1's second input is plugged into C instead of B, so B is left unplugged.
 * Solution: move that wire from C to B.
 */
export const connectionExample: PuzzleBundle = {
  puzzle: {
    id: "fixture-connection-1",
    type: PuzzleType.CONNECTION,
    initialCircuit: circuit("in-c"),
    objective: {
      type: ObjectiveType.TRUTH_TABLE,
      outputId: "out",
      inputIds: ["in-a", "in-b", "in-c"],
      rows,
    },
  },
  solution: circuit("in-b"),
};
