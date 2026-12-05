import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gateExample } from '../../puzzles/fixtures/gateExample.ts';
import {
  clearCompletion,
  loadCompletion,
  saveCompletion,
  type CompletionStorage,
} from './completionStorage.ts';

class MemoryStorage implements CompletionStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

void test('saves and restores a solved circuit by stable puzzle id', () => {
  const storage = new MemoryStorage();
  const { puzzle, solution } = gateExample;

  assert.equal(saveCompletion(puzzle, solution, 3, storage), true);
  const loaded = loadCompletion(puzzle, storage);
  assert.ok(loaded !== null);
  assert.equal(loaded?.puzzleId, puzzle.id);
  assert.deepEqual(loaded?.circuit, solution);
  assert.equal(loaded?.moves, 3);
  assert.ok(typeof loaded?.completedAt === 'number');
});

void test('rejects malformed, unsolved, and invalid completion records', () => {
  const storage = new MemoryStorage();
  const puzzle = gateExample.puzzle;
  const key = 'circuit-quest:completion:v1:fixture-gate-parity-check';

  storage.values.set(key, '{');
  assert.equal(loadCompletion(puzzle, storage), null);

  storage.values.set(
    key,
    JSON.stringify({
      version: 1,
      puzzleId: puzzle.id,
      circuit: puzzle.initialCircuit,
      moves: 1,
    }),
  );
  assert.equal(loadCompletion(puzzle, storage), null);

  storage.values.set(
    key,
    JSON.stringify({
      version: 1,
      puzzleId: puzzle.id,
      circuit: { nodes: [], connections: [] },
      moves: 1,
    }),
  );
  assert.equal(loadCompletion(puzzle, storage), null);
});

void test('clears only the selected puzzle completion', () => {
  const storage = new MemoryStorage();
  const { puzzle, solution } = gateExample;
  saveCompletion(puzzle, solution, 2, storage);

  assert.equal(clearCompletion(puzzle.id, storage), true);
  assert.equal(loadCompletion(puzzle, storage), null);
});

void test('handles unavailable or throwing storage without interrupting play', () => {
  const puzzle = gateExample.puzzle;
  const solution = gateExample.solution;
  const unavailableStorage = undefined;
  const throwingStorage: CompletionStorage = {
    getItem: () => {
      throw new Error('storage unavailable');
    },
    setItem: () => {
      throw new Error('storage unavailable');
    },
    removeItem: () => {
      throw new Error('storage unavailable');
    },
  };

  assert.equal(saveCompletion(puzzle, solution, 1, unavailableStorage), false);
  assert.equal(loadCompletion(puzzle, unavailableStorage), null);
  assert.equal(clearCompletion(puzzle.id, unavailableStorage), false);
  assert.equal(saveCompletion(puzzle, solution, 1, throwingStorage), false);
  assert.equal(loadCompletion(puzzle, throwingStorage), null);
  assert.equal(clearCompletion(puzzle.id, throwingStorage), false);
});
