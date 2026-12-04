import { requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';
import { PuzzleType } from '../puzzles/types.ts';
import { createDailySession } from './daily/dailyMission.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInitResponse(value: unknown): value is InitResponse {
  return (
    isRecord(value) &&
    value.type === 'init' &&
    typeof value.postId === 'string' &&
    Number.isInteger(value.count) &&
    typeof value.username === 'string'
  );
}

async function loadPlayerGreeting(greeting: HTMLElement | null): Promise<void> {
  if (!greeting) return;
  greeting.textContent = 'Loading player information...';

  try {
    const response = await fetch('/api/init');
    if (!response.ok) {
      throw new Error(`Initialization request failed (${response.status})`);
    }

    const payload: unknown = await response.json();
    if (!isInitResponse(payload)) {
      throw new Error('Initialization response has an invalid shape');
    }

    greeting.textContent =
      payload.username === 'anonymous'
        ? 'Same puzzle for every player today'
        : `Playing as u/${payload.username}`;
  } catch (error) {
    console.error('Failed to load player information:', error);
    greeting.textContent = 'Player information is unavailable right now.';
  }
}

function initSplash(): void {
  const startButton = document.getElementById('start-button');
  const dateLabel = document.getElementById('date-label');
  const missionTitle = document.getElementById('mission-title');
  const missionObjective = document.getElementById('mission-objective');
  const mechanicBadge = document.getElementById('mechanic-badge');
  const mechanicHint = document.getElementById('mechanic-hint');
  const greeting = document.getElementById('greeting');

  if (startButton instanceof HTMLButtonElement) {
    startButton.addEventListener('click', (event) => {
      void requestExpandedMode(event, 'game');
    });
  }

  const session = createDailySession();

  if (dateLabel) {
    dateLabel.textContent = session.dateKey ?? '';
  }
  if (missionTitle) {
    missionTitle.textContent = session.mission.title;
  }
  if (missionObjective) {
    missionObjective.textContent = session.mission.objectiveText;
  }
  if (mechanicBadge) {
    mechanicBadge.textContent = session.mission.mechanicTitle;
    const modClass =
      session.puzzle.type === PuzzleType.SWITCH
        ? 'mechanic-badge--switch'
        : session.puzzle.type === PuzzleType.GATE
          ? 'mechanic-badge--gate'
          : 'mechanic-badge--wire';
    mechanicBadge.className = `mechanic-badge ${modClass}`;
  }
  if (mechanicHint) {
    mechanicHint.textContent = session.mission.actionPrompt;
  }
  void loadPlayerGreeting(greeting);
}

initSplash();
