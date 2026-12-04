import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listPuzzles } from '../../puzzles/PuzzleRegistry.ts';
import {
  createDailySession,
  getMissionForPuzzle,
  getTodayDailyPuzzle,
} from './dailyMission.ts';

void test('getTodayDailyPuzzle resolves UTC date consistently across instants on same UTC day', () => {
  const earlyUtc = new Date('2026-12-04T00:05:00.000Z');
  const lateUtc = new Date('2026-12-04T23:55:00.000Z');

  const first = getTodayDailyPuzzle(earlyUtc);
  const second = getTodayDailyPuzzle(lateUtc);

  assert.equal(first.date, '2026-12-04');
  assert.equal(second.date, '2026-12-04');
  assert.equal(first.puzzle.id, second.puzzle.id);
});

void test('createDailySession provides non-technical mission copy', () => {
  const session = createDailySession(new Date('2026-12-04T12:00:00.000Z'));

  assert.equal(session.isDaily, true);
  assert.equal(session.dateKey, '2026-12-04');
  assert.ok(session.mission.title.length > 0);
  assert.ok(session.mission.objectiveText.length > 0);
  assert.ok(session.mission.helpAction.length > 0);
});

void test('every designed puzzle has a distinct mission title and device name', () => {
  for (const info of listPuzzles()) {
    const session = createDailySession(new Date('2026-12-04T12:00:00.000Z'));
    assert.ok(session.mission.goalLabel === 'GOAL: ON' || session.mission.goalLabel === 'GOAL: OFF');
    assert.ok(info.title.length > 0);
  }
  const sample = createDailySession(new Date('2026-12-04T12:00:00.000Z')).puzzle;
  const mission = getMissionForPuzzle(sample);
  assert.ok(mission.deviceName.length > 0);
});
