# Circuit Quest — Client UI Handoff (for Antigravity)

## Status

The core engine & puzzle system (`src/puzzles/` + `src/engine/`) is complete and green:
- `tsc --build` → 0 errors in `src/puzzles/`
- All 65 unit tests pass (`src/puzzles/**/*.test.ts` + `src/engine/**/*.test.ts`)

Your job: migrate the client (`src/client/`) off the old puzzle model so typecheck passes, following the frontend rules in AGENTS.md.

---

## New puzzle model (what you consume)

### Puzzle types
```ts
type PuzzleType = "SWITCH" | "GATE" | "WIRE";
type ObjectiveType = "TARGET_STATE";

type Objective = {
  readonly type: "TARGET_STATE";
  readonly outputId: NodeId;
  readonly expected: boolean;
};

type Puzzle = {
  readonly id: string;
  readonly type: PuzzleType;
  readonly initialCircuit: Circuit;
  readonly objective: Objective;
};
```

Removed (do NOT reference): `CONNECTION`, `OUTPUT_STATE`, `TRUTH_TABLE`, `MAX_TABLE_INPUTS`, `generatePuzzle`, `DEFAULT_INPUT_COUNT`, `TruthTableObjective`, `OutputStateObjective`, `computeTruthTable`.

### Registry (`src/puzzles/PuzzleRegistry.ts`)
- `listPuzzles(): PuzzleInfo[]` — every designed template once, with `id`, `title`, `type`.
- `getPuzzleById(id): Puzzle | undefined` — returns a **fresh clone**, solution never included.
- `selectDailyPuzzle(date, version): DailyPuzzle` — deterministic per UTC date + generator version. `DailyPuzzle = { puzzle, date: "YYYY-MM-DD", version }`.
- `PUZZLE_VERSION = 1` (exported from registry); `PUZZLE_GENERATOR_VERSION = 1` (in dailyPuzzle.ts).
- `templateCount(): number` → 7.

### 7 designed templates
| id | type | title |
|---|---|---|
| `tmpl-switch-relay` | SWITCH | Power the Relay |
| `tmpl-switch-alarm` | SWITCH | Silence the Alarm |
| `tmpl-switch-lamp` | SWITCH | Restore the Lamp |
| `tmpl-gate-decoder` | GATE | Fix the Decoder |
| `tmpl-gate-mute` | GATE | Mute the Output |
| `tmpl-wire-wiring` | WIRE | Fix the Wiring |
| `tmpl-wire-reroute` | WIRE | Reroute the Feed |

Puzzle objects handed to the UI expose only `id`, `initialCircuit`, `objective`, `type` — never `solution`.

---

## Client files to migrate (currently broken)

| file | broken references |
|---|---|
| `src/client/scenes/Game.ts` | `generatePuzzle`, `WIRE`/`CONNECTION` missing from theme maps, `CONNECTION` node kind |
| `src/client/scenes/MainMenu.ts` | `DEFAULT_INPUT_COUNT`, `MAX_TABLE_INPUTS`, `generatePuzzle`, `WIRE`/`CONNECTION`, `inputCount` on `PuzzleInfo` |
| `src/client/scenes/GameOver.ts` | `DEFAULT_INPUT_COUNT`, `MAX_TABLE_INPUTS`, `generatePuzzle`, `WIRE`/`CONNECTION` |
| `src/client/circuit/CircuitBoard.ts` | `CONNECTION` node kind (3 spots) |
| `src/client/circuit/TruthTablePanel.ts` | `OutputStateObjective`, `TruthTableObjective`, `OUTPUT_STATE`, `TRUTH_TABLE`, `rows` on `TargetStateObjective` |

---

## Frontend rules (AGENTS.md)

- Entry points: `game.html` (main React, Expanded View) and `splash.html` (initial React, Inline View). Keep `splash.html` fast; heavy deps in `game.html`.
- Navigation: use `navigateTo` from `@devvit/web/client` — NOT `window.location`/`window.assign`.
- Alerts: use `showToast`/`showForm` from `@devvit/web/client` — NOT `window.alert`.
- No inline `<script>` tags in HTML entrypoints; use a separate `.ts` file.
- No geolocation/camera/microphone/notifications APIs.

---

## Validation

After migration:
1. `npx tsc --build` → 0 errors project-wide (or at least 0 in `src/client/`).
2. `npm run test:unit` → 65/65 pass.
3. `npm run test:types` → pass (if configured).
4. Confirm daily puzzle loads deterministically and the solution is never leaked to the client.

---

## Open questions (confirm with Kilo/main agent before starting)

1. Does the client need `PuzzleInfo` to carry anything beyond `id`/`title`/`type` (e.g. a `hint` or `subtitle`)? The old code used `subtitle`/`accentHex`/`accentNum` on theme/meta maps — decide the replacement shape.
2. Which React component hierarchy currently renders the truth table / objective panel, and should it be replaced by a simple target-state readout?
3. Should the daily puzzle be fetched once at app start (UTC date) and cached, or re-selected on each navigation?
