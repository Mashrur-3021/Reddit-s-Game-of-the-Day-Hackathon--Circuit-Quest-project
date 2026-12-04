# Puzzle system (`src/puzzles`)

Owner: Kilo (core engine & puzzle system). Pure TypeScript: no Phaser, no server code, no second evaluator.
All evaluation goes through `src/engine` (`evaluateCircuit`, `validateCircuit`, `setGateType`, `setInputValue`, `addConnection`, `removeConnection`).

## Objective contract

Objectives are evaluated by the pure circuit engine, independently of Phaser. Output references use stable circuit node IDs rather than labels or array positions.

```ts
type OutputStateObjective = {
  type: "OUTPUT_STATE";
  outputId: NodeId;
  expected: boolean;
};
```

`checkObjective(circuit, objective)` evaluates the circuit using its current input values and checks the designated output. It returns `ok: true` with a `satisfied` result, or `ok: false` with errors when the circuit/objective is invalid.

## Puzzle types (one primary action per puzzle)

| `puzzle.type` | Player may change | Allowed edit |
|---|---|---|
| `SWITCH` | INPUT values | `setInputValue` — flip switches |
| `GATE` | two-input GATE types | `setGateType` — swap AND/OR/XOR (NOT locked) |
| `CONNECTION` | connection sources | Move one connection source; keep destination and port fixed |

```ts
type Puzzle = { id: string; type: PuzzleType; initialCircuit: Circuit; objective: Objective };
```

Players do **not** choose circuit size, gate count, switch count, or mechanic. Circuit scale is controlled by puzzle data only.

## Daily selection

The daily challenge is shared by all players for a given UTC date and supported generator version.

```ts
const PUZZLE_GENERATOR_VERSION = 1;

interface DailyPuzzle {
  puzzle: Puzzle;      // solution never included
  date: string;        // YYYY-MM-DD UTC
  version: number;
}

selectDailyPuzzle(date: Date, version: number): DailyPuzzle
```

The canonical date is the UTC calendar date of the supplied instant (`Date.toISOString().slice(0, 10)`). Version 1 uses a fixed ordered list of puzzle IDs and a versioned hash; selection does not depend on the current template count or order. Unsupported versions fail explicitly. When changing the daily pool or selection algorithm, add a new version entry and retain the prior puzzle IDs and definitions so historical date/version pairs continue selecting the same puzzle. Puzzle IDs used by daily selection are immutable: make a new ID when changing puzzle semantics.

## Reusable templates

The pure TypeScript factories in `templates/switchTemplate.ts`, `templates/gateTemplate.ts`, and `templates/connectionTemplate.ts` build validated puzzle bundles from a known solution circuit and the mechanic-specific starting edits. All mechanics use an output-state objective. Gate replacements must preserve input arity.

## Validation

- `validatePuzzle(puzzle)` — structural validity (`validateCircuit`), objective points at a real OUTPUT, the initial circuit is not already solved, and the objective is achievable with the allowed player edits.
- `validatePuzzleBundle({ puzzle, solution })` — all of the above, plus the solution satisfies the objective and differs from the start only by the puzzle's own mechanic.

## Files

| File | What it does |
|---|---|
| `types.ts` | `PuzzleType`, `ObjectiveType`, `Objective`, `Puzzle`, `PuzzleBundle` |
| `objective.ts` | `checkObjective(circuit, objective)` |
| `validatePuzzle.ts` | `validatePuzzle(puzzle)` and `validatePuzzleBundle(bundle)` |
| `dailyPuzzle.ts` | `PUZZLE_GENERATOR_VERSION`, `DailyPuzzle`, `selectDailyPuzzle(date, version)`, `utcDateKey` |
| `templates/designedTemplates.ts` | Fixed, designed circuit templates across all puzzle types, with known solutions; types may repeat |
| `templates/*Template.ts` | Pure, mechanic-specific puzzle bundle factories |
| `fixtures/*.ts` | Hand-written puzzle bundles per mechanic |
| `PuzzleRegistry.ts` | `listPuzzles`, `listFixturePuzzles`, `getFixturePuzzle`, `getPuzzleById`, `selectDailyPuzzle`, `PUZZLE_VERSION` |

Tests sit next to the code (`*.test.ts`).
