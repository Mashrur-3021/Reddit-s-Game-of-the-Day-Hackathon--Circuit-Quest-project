import { GateType } from "../../engine/types.ts";
import type { Circuit } from "../../engine/types.ts";
import { createSwitchTemplate } from "../templates/switchTemplate.ts";

const solution: Circuit = {
  nodes: [
    { id: "reactor-key-switch", kind: "INPUT", label: "Reactor key", value: true },
    { id: "power-main-switch", kind: "INPUT", label: "Main power", value: true },
    { id: "reactor-enable-gate", kind: "GATE", label: "Enable reactor", gateType: GateType.AND },
    { id: "reactor-status", kind: "OUTPUT", label: "Reactor status" },
  ],
  connections: [
    {
      id: "reactor-key-feed",
      from: "reactor-key-switch",
      to: "reactor-enable-gate",
      toPort: 0,
    },
    {
      id: "power-main-feed",
      from: "power-main-switch",
      to: "reactor-enable-gate",
      toPort: 1,
    },
    {
      id: "reactor-enable-to-status",
      from: "reactor-enable-gate",
      to: "reactor-status",
      toPort: 0,
    },
  ],
};

const result = createSwitchTemplate({
  id: "fixture-switch-reactor-power",
  solution,
  outputId: "reactor-status",
  initialInputValues: { "power-main-switch": false },
});

if (!result.ok) {
  throw new Error(`Invalid SWITCH fixture: ${result.errors.join("; ")}`);
}

export const switchExample = result.bundle;
