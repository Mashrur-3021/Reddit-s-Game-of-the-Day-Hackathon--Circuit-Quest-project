import {
  PUZZLE_VERSION,
  listPuzzles,
  selectDailyPuzzle,
} from '../../puzzles/PuzzleRegistry.ts';
import type { DailyPuzzle } from '../../puzzles/PuzzleRegistry.ts';
import { PuzzleType } from '../../puzzles/types.ts';
import type { Puzzle } from '../../puzzles/types.ts';

export type DestinationKind =
  | 'RELAY'
  | 'ALARM'
  | 'LAMP'
  | 'DECODER'
  | 'SPEAKER'
  | 'TERMINAL'
  | 'FEED';

export type PuzzleMission = {
  readonly id: string;
  readonly title: string;
  readonly deviceName: string;
  readonly deviceKind: DestinationKind;
  readonly objectiveText: string;
  readonly goalLabel: string;
  readonly solvedMessage: string;
  readonly mechanicTitle: string;
  readonly actionPrompt: string;
  readonly helpHeading: string;
  readonly helpAction: string;
  readonly helpExtraTip: string | null;
  readonly helpFeedback: string;
};

export type ActivePuzzleSession = {
  readonly puzzle: Puzzle;
  readonly isDaily: boolean;
  readonly dateKey: string | null;
  readonly mission: PuzzleMission;
};

type TemplateCopy = {
  readonly title: string;
  readonly deviceName: string;
  readonly deviceKind: DestinationKind;
  readonly objectiveText: string;
  readonly solvedMessage: string;
};

const TEMPLATE_COPY: Record<string, TemplateCopy> = {
  'tmpl-switch-relay': {
    title: 'Power the Relay',
    deviceName: 'RELAY',
    deviceKind: 'RELAY',
    objectiveText: 'Flip switches to power Relay Y ON',
    solvedMessage: 'Relay Y is powered ON!',
  },
  'tmpl-switch-alarm': {
    title: 'Silence the Alarm',
    deviceName: 'ALARM',
    deviceKind: 'ALARM',
    objectiveText: 'Flip switches to shut Alarm Y OFF',
    solvedMessage: 'Alarm Y is silenced!',
  },
  'tmpl-switch-lamp': {
    title: 'Restore the Lamp',
    deviceName: 'LAMP',
    deviceKind: 'LAMP',
    objectiveText: 'Flip switches to light Lamp Y ON',
    solvedMessage: 'Lamp Y is shining!',
  },
  'tmpl-gate-decoder': {
    title: 'Fix the Decoder',
    deviceName: 'DECODER',
    deviceKind: 'DECODER',
    objectiveText: 'Swap chips to turn Decoder Y OFF',
    solvedMessage: 'Decoder Y fixed!',
  },
  'tmpl-gate-mute': {
    title: 'Mute the Output',
    deviceName: 'SPEAKER',
    deviceKind: 'SPEAKER',
    objectiveText: 'Swap chips to mute Speaker Y OFF',
    solvedMessage: 'Speaker Y muted!',
  },
  'tmpl-wire-wiring': {
    title: 'Fix the Wiring',
    deviceName: 'TERMINAL',
    deviceKind: 'TERMINAL',
    objectiveText: 'Move a cable to power Terminal Y ON',
    solvedMessage: 'Terminal Y powered ON!',
  },
  'tmpl-wire-reroute': {
    title: 'Reroute the Feed',
    deviceName: 'FEED',
    deviceKind: 'FEED',
    objectiveText: 'Move a cable to cut Feed Y OFF',
    solvedMessage: 'Feed Y rerouted OFF!',
  },
};

type MechanicCopy = {
  readonly mechanicTitle: string;
  readonly actionPrompt: string;
  readonly helpHeading: string;
  readonly helpAction: string;
  readonly helpExtraTip: string | null;
  readonly helpFeedback: string;
};

const MECHANIC_COPY: Record<PuzzleType, MechanicCopy> = {
  [PuzzleType.SWITCH]: {
    mechanicTitle: 'SWITCH PANEL',
    actionPrompt: 'Tap a toggle switch on the left to flip power ON or OFF',
    helpHeading: 'How to Play: Flip Switches',
    helpAction:
      'Tap the rocker switches on the left to toggle them ON or OFF. Gates and wires are locked in place.',
    helpExtraTip:
      'AND needs both inputs ON · OR needs either input ON · NOT flips ON/OFF.',
    helpFeedback:
      'Lit green wires carry power downstream. Match the destination goal on the right to win.',
  },
  [PuzzleType.GATE]: {
    mechanicTitle: 'CHIP REPAIR',
    actionPrompt: 'Tap a glowing chip to swap between AND, OR, and XOR',
    helpHeading: 'How to Play: Repair Chips',
    helpAction:
      'Tap any glowing logic chip to cycle its function (AND, OR, XOR). Power switches, wires, and locked NOT chips cannot be changed.',
    helpExtraTip:
      'AND: ON if both inputs are ON · OR: ON if either input is ON · XOR: ON if inputs differ.',
    helpFeedback:
      'Watch signals update instantly along the traces until the destination matches its goal.',
  },
  [PuzzleType.CONNECTION]: {
    mechanicTitle: 'PATCH BAY',
    actionPrompt: 'Tap a cable to pick it up, then tap a pulsing output jack',
    helpHeading: 'How to Play: Move Connections',
    helpAction:
      'Tap a cable (or its target socket) to detach its source plug, then tap a pulsing output jack to reconnect it.',
    helpExtraTip:
      'Switches and gates stay fixed — only where a connection draws its signal from can move.',
    helpFeedback:
      'Lit green connections carry live power. Reconnect the right cable so the destination hits its goal.',
  },
};

export function getTodayDailyPuzzle(now: Date = new Date()): DailyPuzzle {
  return selectDailyPuzzle(now, PUZZLE_VERSION);
}

export function getMissionForPuzzle(puzzle: Puzzle): PuzzleMission {
  const registryEntry = listPuzzles().find((entry) => entry.id === puzzle.id);
  const templateCopy = TEMPLATE_COPY[puzzle.id];
  const mechanicCopy = MECHANIC_COPY[puzzle.type];
  const outputId = puzzle.objective.outputId;
  const expectedOn = puzzle.objective.expected;
  const goalLabel = expectedOn ? 'GOAL: ON' : 'GOAL: OFF';

  const outputNode = puzzle.initialCircuit.nodes.find(
    (node) => node.id === outputId,
  );
  const outputLabel = outputNode?.label ?? 'Y';

  const title =
    templateCopy?.title ??
    registryEntry?.title ??
    (expectedOn ? `Power Output ${outputLabel}` : `Shut Output ${outputLabel} Off`);

  const deviceName = templateCopy?.deviceName ?? `OUTPUT ${outputLabel}`;
  const deviceKind: DestinationKind =
    templateCopy?.deviceKind ??
    (puzzle.type === PuzzleType.SWITCH
      ? expectedOn
        ? 'LAMP'
        : 'ALARM'
      : puzzle.type === PuzzleType.GATE
        ? 'DECODER'
        : 'TERMINAL');

  const objectiveText =
    templateCopy?.objectiveText ??
    `${deviceName} ${outputLabel} must be ${expectedOn ? 'ON' : 'OFF'}`;

  const solvedMessage =
    templateCopy?.solvedMessage ??
    `${deviceName} ${outputLabel} is ${expectedOn ? 'ON' : 'OFF'}!`;

  return {
    id: puzzle.id,
    title,
    deviceName,
    deviceKind,
    objectiveText,
    goalLabel,
    solvedMessage,
    mechanicTitle: mechanicCopy.mechanicTitle,
    actionPrompt: mechanicCopy.actionPrompt,
    helpHeading: mechanicCopy.helpHeading,
    helpAction: mechanicCopy.helpAction,
    helpExtraTip: mechanicCopy.helpExtraTip,
    helpFeedback: mechanicCopy.helpFeedback,
  };
}

export function createDailySession(now: Date = new Date()): ActivePuzzleSession {
  const daily = getTodayDailyPuzzle(now);
  return {
    puzzle: daily.puzzle,
    isDaily: true,
    dateKey: daily.date,
    mission: getMissionForPuzzle(daily.puzzle),
  };
}

export function createPracticeSession(puzzle: Puzzle): ActivePuzzleSession {
  return {
    puzzle,
    isDaily: false,
    dateKey: null,
    mission: getMissionForPuzzle(puzzle),
  };
}
