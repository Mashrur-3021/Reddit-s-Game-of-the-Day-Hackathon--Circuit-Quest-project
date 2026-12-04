import assert from "node:assert/strict";
import { test } from "node:test";
import { createRng } from "./random.ts";

test("the same seed gives the same sequence", () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 20; i++) assert.equal(a.next(), b.next());
});

test("different seeds give different sequences", () => {
  assert.notEqual(createRng(1).next(), createRng(2).next());
});

test("int stays inside its range", () => {
  const rng = createRng(7);
  for (let i = 0; i < 200; i++) {
    const value = rng.int(5);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 5);
  }
});

test("shuffle keeps every item and leaves the input alone", () => {
  const input = [1, 2, 3, 4, 5, 6];
  const shuffled = createRng(3).shuffle(input);
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5, 6]);
});
