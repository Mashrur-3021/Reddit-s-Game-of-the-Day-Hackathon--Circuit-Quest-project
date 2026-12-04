import { GateType } from "../../engine/types.ts";
import type { Circuit, CircuitNode, Connection, NodeId } from "../../engine/types.ts";
import type { Rng } from "../random.ts";

export const MIN_TREE_INPUTS = 2;
export const MAX_TREE_INPUTS = 5;
export const MAX_TREE_NOT_GATES = 3;

/** The two-input gate types. NOT is the only one-input gate. */
export const BINARY_GATES = [GateType.AND, GateType.OR, GateType.XOR] as const;

type Step = "BINARY" | "NOT";

/**
 * Builds a random circuit shaped like a tree: every input feeds exactly one gate,
 * every gate feeds exactly one place, and the last gate feeds the single OUTPUT.
 * Such a circuit can always show both 0 and 1 depending on the switches.
 *
 * Ids: inputs in-1.., gates gate-1.., output "out", connections c1..
 * It has inputCount - 1 two-input gates plus notGates NOT gates.
 * Input values are random; callers that care about them set their own.
 */
export function buildTreeCircuit(rng: Rng, inputCount: number, notGates: number): Circuit {
  const nodes: CircuitNode[] = [];
  const connections: Connection[] = [];
  const pool: NodeId[] = [];

  const wire = (from: NodeId, to: NodeId, toPort: number): void => {
    connections.push({ id: `c${connections.length + 1}`, from, to, toPort });
  };

  for (let i = 0; i < inputCount; i++) {
    const id = `in-${i + 1}`;
    nodes.push({ id, kind: "INPUT", label: String.fromCharCode(65 + i), value: rng.next() < 0.5 });
    pool.push(id);
  }

  const steps: Step[] = rng.shuffle([
    ...Array.from({ length: inputCount - 1 }, (): Step => "BINARY"),
    ...Array.from({ length: notGates }, (): Step => "NOT"),
  ]);

  steps.forEach((step, index) => {
    const id = `gate-${index + 1}`;
    const label = `G${index + 1}`;
    if (step === "NOT") {
      const source = pool.splice(rng.int(pool.length), 1)[0]!;
      nodes.push({ id, kind: "GATE", label, gateType: GateType.NOT });
      wire(source, id, 0);
    } else {
      const first = pool.splice(rng.int(pool.length), 1)[0]!;
      const second = pool.splice(rng.int(pool.length), 1)[0]!;
      nodes.push({ id, kind: "GATE", label, gateType: rng.pick(BINARY_GATES) });
      wire(first, id, 0);
      wire(second, id, 1);
    }
    pool.push(id);
  });

  nodes.push({ id: "out", kind: "OUTPUT", label: "Y" });
  wire(pool[0]!, "out", 0);
  return { nodes, connections };
}
