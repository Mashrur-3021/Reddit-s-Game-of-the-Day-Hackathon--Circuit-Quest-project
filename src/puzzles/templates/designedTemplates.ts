import { GateType } from "../../engine/types.ts";
import { ObjectiveType, PuzzleType } from "../types.ts";
import type { PuzzleBundle } from "../types.ts";

/** SWITCH — flip input B to power the relay. Y = ((A AND B) OR (C AND D)) OR (NOT E). */
export const relayControl: PuzzleBundle = {
  puzzle: {
    id: "tmpl-switch-relay",
    type: PuzzleType.SWITCH,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "in-c", kind: "INPUT", label: "C", value: false },
        { id: "in-d", kind: "INPUT", label: "D", value: false },
        { id: "in-e", kind: "INPUT", label: "E", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.AND },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.NOT },
        { id: "g4", kind: "GATE", label: "G4", gateType: GateType.OR },
        { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "in-d", to: "g2", toPort: 1 },
        { id: "c5", from: "in-e", to: "g3", toPort: 0 },
        { id: "c6", from: "g1", to: "g4", toPort: 0 },
        { id: "c7", from: "g2", to: "g4", toPort: 1 },
        { id: "c8", from: "g3", to: "g5", toPort: 0 },
        { id: "c9", from: "g4", to: "g5", toPort: 1 },
        { id: "c10", from: "g5", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: true },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "in-d", kind: "INPUT", label: "D", value: false },
      { id: "in-e", kind: "INPUT", label: "E", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.AND },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.NOT },
      { id: "g4", kind: "GATE", label: "G4", gateType: GateType.OR },
      { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "in-d", to: "g2", toPort: 1 },
        { id: "c5", from: "in-e", to: "g3", toPort: 0 },
        { id: "c6", from: "g1", to: "g4", toPort: 0 },
        { id: "c7", from: "g2", to: "g4", toPort: 1 },
        { id: "c8", from: "g3", to: "g5", toPort: 0 },
        { id: "c9", from: "g4", to: "g5", toPort: 1 },
        { id: "c10", from: "g5", to: "out", toPort: 0 },
      ],
    },
  };

/** SWITCH — flip input A to silence the alarm. Y = (A OR B) AND (C OR D). */
export const silenceAlarm: PuzzleBundle = {
  puzzle: {
    id: "tmpl-switch-alarm",
    type: PuzzleType.SWITCH,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "in-c", kind: "INPUT", label: "C", value: true },
        { id: "in-d", kind: "INPUT", label: "D", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.OR },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "in-d", to: "g2", toPort: 1 },
        { id: "c5", from: "g1", to: "g3", toPort: 0 },
        { id: "c6", from: "g2", to: "g3", toPort: 1 },
        { id: "c7", from: "g3", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: false },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: false },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "in-c", kind: "INPUT", label: "C", value: true },
      { id: "in-d", kind: "INPUT", label: "D", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.OR },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "in-c", to: "g2", toPort: 0 },
      { id: "c4", from: "in-d", to: "g2", toPort: 1 },
      { id: "c5", from: "g1", to: "g3", toPort: 0 },
      { id: "c6", from: "g2", to: "g3", toPort: 1 },
      { id: "c7", from: "g3", to: "out", toPort: 0 },
    ],
  },
};

/** SWITCH — flip input C to restore the lamp. Y = (A AND B) OR (NOT C). */
export const restoreLamp: PuzzleBundle = {
  puzzle: {
    id: "tmpl-switch-lamp",
    type: PuzzleType.SWITCH,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: false },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "in-c", kind: "INPUT", label: "C", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.NOT },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.OR },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "g1", to: "g3", toPort: 0 },
        { id: "c5", from: "g2", to: "g3", toPort: 1 },
        { id: "c6", from: "g3", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: false },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.NOT },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "in-c", to: "g2", toPort: 0 },
      { id: "c4", from: "g1", to: "g3", toPort: 0 },
      { id: "c5", from: "g2", to: "g3", toPort: 1 },
      { id: "c6", from: "g3", to: "out", toPort: 0 },
    ],
  },
};

/** GATE — change G1 from OR to XOR to kill the decoder output. Goal Y = false. */
export const fixDecoder: PuzzleBundle = {
  puzzle: {
    id: "tmpl-gate-decoder",
    type: PuzzleType.GATE,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: true },
        { id: "in-c", kind: "INPUT", label: "C", value: true },
        { id: "in-d", kind: "INPUT", label: "D", value: false },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.OR },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
        { id: "g4", kind: "GATE", label: "G4", gateType: GateType.NOT },
        { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "in-d", to: "g2", toPort: 1 },
        { id: "c5", from: "g1", to: "g3", toPort: 0 },
        { id: "c6", from: "g2", to: "g3", toPort: 1 },
        { id: "c7", from: "g3", to: "g5", toPort: 0 },
        { id: "c8", from: "in-c", to: "g4", toPort: 0 },
        { id: "c9", from: "g4", to: "g5", toPort: 1 },
        { id: "c10", from: "g5", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: false },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: true },
      { id: "in-c", kind: "INPUT", label: "C", value: true },
      { id: "in-d", kind: "INPUT", label: "D", value: false },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.XOR },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
      { id: "g4", kind: "GATE", label: "G4", gateType: GateType.NOT },
      { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "in-c", to: "g2", toPort: 0 },
      { id: "c4", from: "in-d", to: "g2", toPort: 1 },
      { id: "c5", from: "g1", to: "g3", toPort: 0 },
      { id: "c6", from: "g2", to: "g3", toPort: 1 },
      { id: "c7", from: "g3", to: "g5", toPort: 0 },
      { id: "c8", from: "in-c", to: "g4", toPort: 0 },
      { id: "c9", from: "g4", to: "g5", toPort: 1 },
      { id: "c10", from: "g5", to: "out", toPort: 0 },
    ],
  },
};

/** GATE — change G1 from OR to AND to mute the output. Goal Y = false. */
export const muteOutput: PuzzleBundle = {
  puzzle: {
    id: "tmpl-gate-mute",
    type: PuzzleType.GATE,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "in-c", kind: "INPUT", label: "C", value: false },
        { id: "in-d", kind: "INPUT", label: "D", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.OR },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.AND },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.OR },
        { id: "g4", kind: "GATE", label: "G4", gateType: GateType.NOT },
        { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "in-c", to: "g2", toPort: 0 },
        { id: "c4", from: "in-d", to: "g2", toPort: 1 },
        { id: "c5", from: "g1", to: "g3", toPort: 0 },
        { id: "c6", from: "g2", to: "g3", toPort: 1 },
        { id: "c7", from: "g3", to: "g5", toPort: 0 },
        { id: "c8", from: "in-d", to: "g4", toPort: 0 },
        { id: "c9", from: "g4", to: "g5", toPort: 1 },
        { id: "c10", from: "g5", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: false },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "in-d", kind: "INPUT", label: "D", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.AND },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.OR },
      { id: "g4", kind: "GATE", label: "G4", gateType: GateType.NOT },
      { id: "g5", kind: "GATE", label: "G5", gateType: GateType.OR },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "in-c", to: "g2", toPort: 0 },
      { id: "c4", from: "in-d", to: "g2", toPort: 1 },
      { id: "c5", from: "g1", to: "g3", toPort: 0 },
      { id: "c6", from: "g2", to: "g3", toPort: 1 },
      { id: "c7", from: "g3", to: "g5", toPort: 0 },
      { id: "c8", from: "in-d", to: "g4", toPort: 0 },
      { id: "c9", from: "g4", to: "g5", toPort: 1 },
      { id: "c10", from: "g5", to: "out", toPort: 0 },
    ],
  },
};

/** CONNECTION — move wire c2 from D to B to power the circuit. Y = NOT((A AND B) OR C) AND D. */
export const fixWiring: PuzzleBundle = {
  puzzle: {
    id: "tmpl-wire-wiring",
    type: PuzzleType.CONNECTION,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: false },
        { id: "in-c", kind: "INPUT", label: "C", value: false },
        { id: "in-d", kind: "INPUT", label: "D", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.NOT },
        { id: "g4", kind: "GATE", label: "G4", gateType: GateType.AND },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-d", to: "g1", toPort: 1 },
        { id: "c3", from: "g1", to: "g2", toPort: 0 },
        { id: "c4", from: "in-c", to: "g2", toPort: 1 },
        { id: "c5", from: "g2", to: "g3", toPort: 0 },
        { id: "c6", from: "g3", to: "g4", toPort: 0 },
        { id: "c7", from: "in-d", to: "g4", toPort: 1 },
        { id: "c8", from: "g4", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: true },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: false },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "in-d", kind: "INPUT", label: "D", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.NOT },
      { id: "g4", kind: "GATE", label: "G4", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-b", to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "in-c", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "g3", toPort: 0 },
      { id: "c6", from: "g3", to: "g4", toPort: 0 },
      { id: "c7", from: "in-d", to: "g4", toPort: 1 },
      { id: "c8", from: "g4", to: "out", toPort: 0 },
    ],
  },
};

/** CONNECTION — move wire c2 from B to C to mute the output. Y = ((A AND B) OR C) AND D. Goal Y = false. */
export const rerouteFeed: PuzzleBundle = {
  puzzle: {
    id: "tmpl-wire-reroute",
    type: PuzzleType.CONNECTION,
    initialCircuit: {
      nodes: [
        { id: "in-a", kind: "INPUT", label: "A", value: true },
        { id: "in-b", kind: "INPUT", label: "B", value: true },
        { id: "in-c", kind: "INPUT", label: "C", value: false },
        { id: "in-d", kind: "INPUT", label: "D", value: true },
        { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
        { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
        { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
        { id: "out", kind: "OUTPUT", label: "Y" },
      ],
      connections: [
        { id: "c1", from: "in-a", to: "g1", toPort: 0 },
        { id: "c2", from: "in-b", to: "g1", toPort: 1 },
        { id: "c3", from: "g1", to: "g2", toPort: 0 },
        { id: "c4", from: "in-c", to: "g2", toPort: 1 },
        { id: "c5", from: "g2", to: "g3", toPort: 0 },
        { id: "c6", from: "in-d", to: "g3", toPort: 1 },
        { id: "c7", from: "g3", to: "out", toPort: 0 },
      ],
    },
    objective: { type: ObjectiveType.OUTPUT_STATE, outputId: "out", expected: false },
  },
  solution: {
    nodes: [
      { id: "in-a", kind: "INPUT", label: "A", value: true },
      { id: "in-b", kind: "INPUT", label: "B", value: true },
      { id: "in-c", kind: "INPUT", label: "C", value: false },
      { id: "in-d", kind: "INPUT", label: "D", value: true },
      { id: "g1", kind: "GATE", label: "G1", gateType: GateType.AND },
      { id: "g2", kind: "GATE", label: "G2", gateType: GateType.OR },
      { id: "g3", kind: "GATE", label: "G3", gateType: GateType.AND },
      { id: "out", kind: "OUTPUT", label: "Y" },
    ],
    connections: [
      { id: "c1", from: "in-a", to: "g1", toPort: 0 },
      { id: "c2", from: "in-c", to: "g1", toPort: 1 },
      { id: "c3", from: "g1", to: "g2", toPort: 0 },
      { id: "c4", from: "in-c", to: "g2", toPort: 1 },
      { id: "c5", from: "g2", to: "g3", toPort: 0 },
      { id: "c6", from: "in-d", to: "g3", toPort: 1 },
      { id: "c7", from: "g3", to: "out", toPort: 0 },
    ],
  },
};

export interface DesignedTemplate {
  readonly title: string;
  readonly bundle: PuzzleBundle;
}

export const TEMPLATES: ReadonlyArray<DesignedTemplate> = [
  { title: "Power the Relay", bundle: relayControl },
  { title: "Silence the Alarm", bundle: silenceAlarm },
  { title: "Restore the Lamp", bundle: restoreLamp },
  { title: "Fix the Decoder", bundle: fixDecoder },
  { title: "Mute the Output", bundle: muteOutput },
  { title: "Fix the Wiring", bundle: fixWiring },
  { title: "Reroute the Feed", bundle: rerouteFeed },
];

export function templateCount(): number {
  return TEMPLATES.length;
}

export function templateByIndex(index: number): DesignedTemplate | undefined {
  return TEMPLATES[index] ?? undefined;
}
