import { GateType } from "../../engine/types.ts";
import type { Circuit } from "../../engine/types.ts";
import { createGateTemplate } from "../templates/gateTemplate.ts";

const solution: Circuit = {
  nodes: [
    { id: "parity-input-alpha", kind: "INPUT", label: "Alpha", value: true },
    { id: "parity-input-beta", kind: "INPUT", label: "Beta", value: true },
    { id: "parity-check-gate", kind: "GATE", label: "Parity check", gateType: GateType.XOR },
    { id: "parity-result-output", kind: "OUTPUT", label: "Parity result" },
  ],
  connections: [
    {
      id: "alpha-to-parity-check",
      from: "parity-input-alpha",
      to: "parity-check-gate",
      toPort: 0,
    },
    {
      id: "beta-to-parity-check",
      from: "parity-input-beta",
      to: "parity-check-gate",
      toPort: 1,
    },
    {
      id: "parity-check-to-result",
      from: "parity-check-gate",
      to: "parity-result-output",
      toPort: 0,
    },
  ],
};

const result = createGateTemplate({
  id: "fixture-gate-parity-check",
  solution,
  outputId: "parity-result-output",
  initialGateTypes: { "parity-check-gate": GateType.AND },
});

if (!result.ok) {
  throw new Error(`Invalid GATE fixture: ${result.errors.join("; ")}`);
}

export const gateExample = result.bundle;
