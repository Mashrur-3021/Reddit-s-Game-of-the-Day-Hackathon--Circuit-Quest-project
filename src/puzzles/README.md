# Puzzle system (`src/puzzles`)

Owner: Claude (puzzle system). Pure TypeScript: no Phaser, no server code, no second evaluator.
All evaluation goes through `src/engine` (`evaluateCircuit`, `validateCircuit`, `setGateType`, `setInputValue`).

## Status

Phase C (P1–P8) is complete. 87 unit tests pass (14 engine + 73 puzzles) and `tsc --build` is clean.

```
npm run test:unit    # all tests
npm run test:types   # tsc --build (needs tools/tsconfig.puzzles.json, see "Setup")
```

## For the Phaser scene (Antigravity): what you need

```ts
import { generatePuzzle, getPuzzleById, listPuzzles } from "../puzzles/PuzzleRegistry.ts";
import { checkObjective } from "../puzzles/objective.ts";

listPuzzles();                         // menu: [{ id, type, title, inputCount }] (3 curated puzzles)
getPuzzleById("fixture-gate-1");       // Puzzle | undefined, a fresh copy each call
generatePuzzle("GATE", 20261204);      // { ok: true, puzzle } | { ok: false, errors }
generatePuzzle("GATE", 20261204, { inputCount: 4, wrongGates: 2 });

// Win check, after every player action:
const r = checkObjective(currentCircuit, puzzle.objective);
// r.ok === false  -> circuit or objective is broken (r.errors)
// r.satisfied     -> solved
// r.failedRows    -> truth-table row indexes that still fail (for highlighting)
```

- A `Puzzle` is `{ id, type, initialCircuit, objective }`. The known solution is never given to the scene.
- No x/y or layer numbers in the data. The scene lays circuits out itself.
- The scene derives what the player may touch from `puzzle.type`:

| `puzzle.type` | Objective | Player may change |
|---|---|---|
| `SWITCH` | `OUTPUT_STATE`: output must show `expected` | INPUT values (`setInputValue`) |
| `GATE` | `TRUTH_TABLE`: every row must match | Two-input gates, swapping AND/OR/XOR only. NOT gates are locked (`setGateType`) |
| `CONNECTION` | `TRUTH_TABLE`: every row must match | The source end of a wire. Its destination gate and port stay fixed |

- `TRUTH_TABLE` ignores the current INPUT values: `checkObjective` tries every row itself. The player can leave the switches anywhere.
- Row order: first input is the most significant bit (00, 01, 10, 11).
- GATE and CONNECTION puzzles have at most 4 inputs (16 rows); the default is 3 (8 rows). SWITCH allows up to 5 inputs.

## Files

| File | What it does |
|---|---|
| `types.ts` | `PuzzleType`, `ObjectiveType`, objectives, `Puzzle` (one union member per mechanic), `PuzzleBundle { puzzle, solution }` |
| `objective.ts` | `checkObjective(circuit, objective)`; `computeTruthTable(circuit, outputId, inputIds)` (max 8 inputs) |
| `validatePuzzle.ts` | `validatePuzzle(puzzle)` and `validatePuzzleBundle({ puzzle, solution })` |
| `random.ts` | `createRng(seed)`: seedable random source (mulberry32) |
| `templates/treeCircuit.ts` | `buildTreeCircuit(rng, inputCount, notGates)`: shared random solved circuit |
| `templates/switchTemplate.ts` | `generateSwitchPuzzle({ id, seed, inputCount?, notGates? })` |
| `templates/gateTemplate.ts` | `generateGatePuzzle({ ..., wrongGates? })` |
| `templates/connectionTemplate.ts` | `generateConnectionPuzzle({ ..., wrongWires? })` |
| `fixtures/*.ts` | One hand-written puzzle per mechanic: `switchExample`, `gateExample`, `connectionExample` |
| `PuzzleRegistry.ts` | The API above. Curated list, lookup by id, generation by type and seed |

Tests sit next to the code (`*.test.ts`). Outside this folder, `tools/tsconfig.puzzles.json` was added (see "Setup").

## How generation works (solution-first)

1. `buildTreeCircuit` makes a solved circuit shaped like a tree: `inputCount - 1` two-input gates plus `notGates` NOT gates. Every input and gate is used exactly once, and the last gate feeds the single OUTPUT `out`. Such a circuit can always show both 0 and 1.
2. The goal comes from the solved circuit: its output (SWITCH) or its full truth table (GATE, CONNECTION).
3. The starting circuit is the solved circuit with one mechanic broken:
   - SWITCH: flip some inputs so the output changes.
   - GATE: change `wrongGates` two-input gates to another two-input type so the table fails.
   - CONNECTION: plug `wrongWires` wires (1–3) into a different source so the table fails. No loops, every port stays filled.
4. `validatePuzzleBundle` checks the result before it is returned. A template returns `{ ok: false, errors }` instead of a bad puzzle.

Same seed and options always give the same puzzle (so a daily seed gives everyone the same puzzle).
`wrongGates` and `wrongWires` are best effort: if no setup with exactly that many wrong parts fails the goal, the closest working count is used.

## What `validatePuzzleBundle` guarantees

- Puzzle id is not empty; the objective kind fits the mechanic.
- The starting circuit is valid and evaluable; the objective points at real nodes.
- The puzzle is not already solved at the start.
- The solution is valid and meets the objective.
- The solution differs from the start only by the puzzle's own mechanic (SWITCH: input values; GATE: gate types of the same input count; CONNECTION: wiring). Nodes, ids and labels never change.

## Limitations

- Generated circuits are trees (read-once): no input or gate feeds two places. Fan-out circuits are not generated yet.
- No difficulty field. Size comes only from `inputCount`, `notGates` and `wrongGates` / `wrongWires`.
- A truth table can have more than one valid circuit. The game checks the objective, not a stored answer.
- NOT is the only one-input gate, so GATE puzzles never change NOT gates.
- Ids and labels are fixed by the builder: `in-1..`, `gate-1..`, `out`, `c1..`; labels A–E, G1.., Y.
- The scene never receives the solution, so hints or "show answer" need a new API.
- Not built yet: daily seeding and persistence (Stage 5). The registry only needs a seed number.

## How to add a template

1. Add the mechanic to `PuzzleType` and a matching puzzle interface in `types.ts`. Add it to the `Puzzle` union and to `OBJECTIVE_FOR_PUZZLE` in `validatePuzzle.ts`.
2. In `validatePuzzle.ts`, add a case to `checkMechanic` listing what the solution may change.
3. Write `templates/<name>Template.ts`: build a solved circuit (reuse `buildTreeCircuit`), derive the objective, break one thing, then call `validatePuzzleBundle` and return `{ ok, bundle }` or `{ ok: false, errors }`. Take a `seed` and use `createRng(seed)` only; never `Math.random`.
4. Add a hand-written fixture in `fixtures/` and a test in `templates/` that checks every seed and size, determinism, option errors and the fixture.
5. Register it in `PuzzleRegistry.ts`: `OptionsByType`, `ALLOWED_OPTIONS`, and the `switch` in `generatePuzzle`.

## Setup (once)

- `tools/tsconfig.puzzles.json` is new; the root `tsconfig.json` needs `{ "path": "./tools/tsconfig.puzzles.json" }` in `references`.
- Imports use the `.ts` extension and no enums (`as const` objects), matching the engine and `node --experimental-strip-types`.

## Proposed contract changes

None required. For the team to confirm:

- `objective.ts` (the objective check) lives here, built only on `evaluateCircuit`. Kilo can move it into the engine if preferred; the function signature would stay the same.
- `PuzzleBundle { puzzle, solution }` was added next to `Puzzle`. The game itself only uses `Puzzle`.
