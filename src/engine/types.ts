export type NodeId = string;

export const GateType = {
  AND: "AND",
  OR: "OR",
  NOT: "NOT",
  XOR: "XOR",
} as const;

export type GateType = (typeof GateType)[keyof typeof GateType];

export interface InputNode {
  id: NodeId;
  kind: "INPUT";
  label: string;
  value: boolean;
}

export interface GateNode {
  id: NodeId;
  kind: "GATE";
  label: string;
  gateType: GateType;
}

export interface OutputNode {
  id: NodeId;
  kind: "OUTPUT";
  label: string;
}

export type CircuitNode = InputNode | GateNode | OutputNode;

export interface Connection {
  id: string;
  from: NodeId;
  to: NodeId;
  toPort: number;
}

export interface Circuit {
  nodes: CircuitNode[];
  connections: Connection[];
}