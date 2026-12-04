import { GateType } from "../../engine/types.ts";
import type { Circuit } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { PuzzleBundle } from "../types.ts";

/** Wiring shared by the start and the solution: Y = (A AND B) OR (NOT C). */
function circuit(a: boolean, b: boolean, c: boolean): Circuit {
  return {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: a },
      { id: "in-b", kind: "INPUT", label: "B", value: b },
      { id: "in-c", kind: "INPUT", label: "C", value: c },
      { id: "and", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "not", kind: "GATE", label: "G2", gateType: GateType.NOT },
      { id: "or", kind: "GATE", label: "G3", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "and", toPort: 0 },
      { id: "c2", from: "in-b", to: "and", toPort: 1 },
      { id: "c3", from: "in-c", to: "not", toPort: 0 },
      { id: "c4", from: "and", to: "or", toPort: 0 },
      { id: "c5", from: "not", to: "or", toPort: 1 },
      { id: "c6", from: "or", to: "out", toPort: 0 },
    ],
  };
}

/** Start: A=1, B=0, C=1 gives Y=0. Goal: Y=1. Solution: flip C. */
export const switchExample: PuzzleBundle = {
  puzzle: {
    id: "fixture-switch-1",
    type: PuzzleType.SWITCH,
    initialCircuit: circuit(true, false, true),
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  },
  solution: circuit(true, false, false),
};
