export type NodeId = string;
export type PuzzleId = string;

export const GateType = {
  AND: "AND",
  OR: "OR",
  NOT: "NOT",
  XOR: "XOR",
} as const;

export type GateType = (typeof GateType)[keyof typeof GateType];

export const PuzzleType = {
  SWITCH: "SWITCH",
  GATE: "GATE",
  CONNECTION: "CONNECTION",
} as const;

export type PuzzleType = (typeof PuzzleType)[keyof typeof PuzzleType];

export const ObjectiveType = {
  OUTPUT_STATE: "OUTPUT_STATE",
} as const;

export type ObjectiveType = (typeof ObjectiveType)[keyof typeof ObjectiveType];

export type InputNode = {
  id: NodeId;
  kind: "INPUT";
  label: string;
  value: boolean;
};

export type GateNode = {
  id: NodeId;
  kind: "GATE";
  label: string;
  gateType: GateType;
};

export type OutputNode = {
  id: NodeId;
  kind: "OUTPUT";
  label: string;
};

export type CircuitNode = InputNode | GateNode | OutputNode;

export type Connection = {
  id: string;
  from: NodeId;
  to: NodeId;
  toPort: number;
};

export type Circuit = {
  nodes: CircuitNode[];
  connections: Connection[];
};

/** The designated OUTPUT node must have the expected signal value. */
export type OutputStateObjective = {
  type: typeof ObjectiveType.OUTPUT_STATE;
  outputId: NodeId;
  expected: boolean;
};

export type PuzzleObjective = OutputStateObjective;
export type Objective = OutputStateObjective;

type PuzzleBase = {
  id: PuzzleId;
  initialCircuit: Circuit;
  objective: Objective;
};

export type SwitchPuzzle = PuzzleBase & {
  type: typeof PuzzleType.SWITCH;
};

export type GatePuzzle = PuzzleBase & {
  type: typeof PuzzleType.GATE;
};

export type ConnectionPuzzle = PuzzleBase & {
  type: typeof PuzzleType.CONNECTION;
};

export type Puzzle = SwitchPuzzle | GatePuzzle | ConnectionPuzzle;