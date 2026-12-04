# Code Review Findings and Proposed Fixes

## Scope

This plan documents the confirmed bugs and recommendations found while reviewing the current uncommitted/requested diff. The review covered boolean logic and gate arity, invalid graph and connection handling, puzzle mutation, mechanic permissions, `OUTPUT_STATE` objectives and output IDs, reset behavior and invalid actions, duplicate validation logic, Phaser dependencies, and build/test/type-check status.

No source changes are included in this plan.

## Confirmed bugs

### 1. CONNECTION puzzles expose mechanics that their validator forbids

**Locations:**

- [src/client/scenes/Game.ts](/Users/md.mashrurhasan/circuit-quest/src/client/scenes/Game.ts:326)
- [src/client/scenes/Game.ts](/Users/md.mashrurhasan/circuit-quest/src/client/scenes/Game.ts:346)
- [src/puzzles/validatePuzzle.ts](/Users/md.mashrurhasan/circuit-quest/src/puzzles/validatePuzzle.ts:173)

**Problem:**

The CONNECTION scene currently allows players to remove a connection, create a connection, and change a connection's destination or destination port. This is broader than the puzzle validator's contract: a valid CONNECTION solution must change exactly one connection source, while preserving connection IDs, destinations, and ports.

As a result, the UI can produce edits that are not representable as valid solutions for the mechanic.

**Proposed fix:**

- In the CONNECTION mechanic, expose only source rewiring.
- Remove wire deletion behavior from the scene for CONNECTION puzzles.
- Remove the output-to-input connection creation flow for CONNECTION puzzles.
- Remove destination and port changes from the selected-wire interaction.
- Keep `replaceConnectionSource` as the only connection modification used by this mechanic.
- Add UI-level tests or focused scene tests proving that:
  - Wire sources can be changed.
  - Wire deletion is unavailable.
  - Connection creation is unavailable.
  - Destination and port changes are unavailable.

### 2. Completion storage accepts circuits that do not follow mechanic permissions

**Locations:**

- [src/client/persistence/completionStorage.ts](/Users/md.mashrurhasan/circuit-quest/src/client/persistence/completionStorage.ts:29)
- [src/client/persistence/completionStorage.ts](/Users/md.mashrurhasan/circuit-quest/src/client/persistence/completionStorage.ts:48)
- [src/client/persistence/completionStorage.ts](/Users/md.mashrurhasan/circuit-quest/src/client/persistence/completionStorage.ts:101)

**Problem:**

Completion save/load validates that the circuit has the same node count and node kinds, plus valid graph structure and a satisfied objective. It does not verify that the circuit differs from the initial puzzle only according to its mechanic.

Therefore, malformed or tampered localStorage records can:

- Mark the puzzle complete even if forbidden mechanics were used.
- Restore a circuit that violates SWITCH, GATE, or CONNECTION editing rules.

**Proposed fix:**

- Extract and reuse the mechanic-specific solution comparison from puzzle validation.
- Compare every saved or loaded circuit against `puzzle.initialCircuit` using that comparison.
- Reject completion records unless the circuit is objective-satisfied and differs only by the puzzle's allowed mechanic.
- Reuse the same rules in `saveCompletion` and `loadCompletion`, so persisted and live data follow the same contract.
- Add tests covering tampered completions that:
  - Change gates in a SWITCH puzzle.
  - Change inputs in a GATE puzzle.
  - Rewire destinations or ports in a CONNECTION puzzle.

## Recommendations

### 1. Verify that objective evaluation belongs to the checked circuit

**Location:**

- [src/puzzles/objective.ts](/Users/md.mashrurhasan/circuit-quest/src/puzzles/objective.ts:30)

**Problem:**

`checkObjective` accepts an optional `EvaluationResult`, allowing stale or mismatched evaluation output to be paired with a different circuit.

**Proposed fix:**

- Remove the optional evaluation parameter and always evaluate the supplied circuit, or
- Introduce a typed evaluation object tied to the circuit and verify that it has not been reused for another circuit.

The first option is simpler and safer unless evaluation reuse becomes a measured performance requirement.

### 2. Remove duplicate gate-arity logic

**Locations:**

- [src/puzzles/validatePuzzle.ts](/Users/md.mashrurhasan/circuit-quest/src/puzzles/validatePuzzle.ts:137)
- [src/engine/GraphUtils.ts](/Users/md.mashrurhasan/circuit-quest/src/engine/GraphUtils.ts:5)

**Problem:**

Puzzle validation defines a local gate-arity switch that duplicates `getGateInputCount`. Future gate types or arity changes could make these implementations disagree.

**Proposed fix:**

- Replace the local `getGateInputCount` function with the shared engine implementation.
- Import `getGateInputCount` from `GraphUtils.ts`.
- Keep one source of truth for gate arity.

## Verified as not confirmed bugs

The review found no confirmed bug in the following areas:

- Boolean logic and gate arity in the shared engine.
- Graph cycle detection or invalid connection endpoint and port handling.
- Mutation of initial puzzles by modification helpers.
- `OUTPUT_STATE` output lookup and stable output-ID evaluation.
- Reset restoring the cloned initial circuit.
- Invalid actions returning errors without mutating the circuit.
- Duplicate evaluator or validator logic that affects runtime behavior.
- Phaser imports leaking into core engine files.

## Validation status

The following checks completed successfully:

- `npm run test:unit`: 114 tests passed.
- `npm run test:types`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
