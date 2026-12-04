import { GateType } from "../../engine/types.ts";
import type { Circuit } from "../../engine/types.ts";
import { createConnectionTemplate } from "../templates/connectionTemplate.ts";

const solution: Circuit = {
  nodes: [
    { id: "sensor-north-input", kind: "INPUT", label: "North sensor", value: true },
    { id: "sensor-south-input", kind: "INPUT", label: "South sensor", value: false },
    { id: "safety-interlock-gate", kind: "GATE", label: "Safety interlock", gateType: GateType.AND },
    { id: "cooling-system-output", kind: "OUTPUT", label: "Cooling system" },
  ],
  connections: [
    {
      id: "north-sensor-feed",
      from: "sensor-north-input",
      to: "safety-interlock-gate",
      toPort: 0,
    },
    {
      id: "south-sensor-feed",
      from: "sensor-south-input",
      to: "safety-interlock-gate",
      toPort: 1,
    },
    {
      id: "interlock-to-cooling",
      from: "safety-interlock-gate",
      to: "cooling-system-output",
      toPort: 0,
    },
  ],
};

const result = createConnectionTemplate({
  id: "fixture-connection-cooling-interlock",
  solution,
  outputId: "cooling-system-output",
  initialConnectionSources: { "south-sensor-feed": "sensor-north-input" },
});

if (!result.ok) {
  throw new Error(`Invalid CONNECTION fixture: ${result.errors.join("; ")}`);
}

export const connectionExample = result.bundle;
