import { GameObjects, Scene } from 'phaser';
import {
  DEFAULT_INPUT_COUNT,
  MAX_TABLE_INPUTS,
  generatePuzzle,
} from '../../puzzles/PuzzleRegistry';
import { PuzzleType } from '../../puzzles/types';
import type { Puzzle } from '../../puzzles/types';
import type { GameSceneData } from './MainMenu';

export type GameOverSceneData = {
  puzzle?: Puzzle;
  puzzleType?: PuzzleType;
  moves?: number;
};

type MechanicTheme = {
  label: string;
  accentHex: string;
  accentNum: number;
};

const MECHANIC_THEME: Record<PuzzleType, MechanicTheme> = {
  [PuzzleType.SWITCH]: {
    label: 'SWITCH',
    accentHex: '#34d399',
    accentNum: 0x34d399,
  },
  [PuzzleType.GATE]: {
    label: 'GATE',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
  },
  [PuzzleType.CONNECTION]: {
    label: 'CONNECTION',
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
  },
};

export class GameOver extends Scene {
  private bgGraphics: GameObjects.Graphics | null = null;
  private uiRoot: GameObjects.Container | null = null;
  private errorText: GameObjects.Text | null = null;
  private resizeHandler: (() => void) | null = null;

  private puzzle: Puzzle | null = null;
  private puzzleType: PuzzleType = PuzzleType.GATE;
  private moves: number = 0;

  constructor() {
    super('GameOver');
  }

  init(data?: GameOverSceneData): void {
    this.bgGraphics = null;
    this.uiRoot = null;
    this.errorText = null;
    this.resizeHandler = null;

    this.puzzle = data?.puzzle ?? null;
    this.puzzleType = data?.puzzle?.type ?? data?.puzzleType ?? PuzzleType.GATE;
    this.moves = data?.moves ?? 0;
  }

  create(): void {
    this.bgGraphics = this.add.graphics();
    this.uiRoot = this.add.container(0, 0);

    this.buildCard(this.uiRoot);
    this.refreshLayout();

    this.resizeHandler = () => this.refreshLayout();
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });
  }

  private buildCard(root: GameObjects.Container): void {
    const theme = MECHANIC_THEME[this.puzzleType];
    const cardWidth = 520;
    const cardHeight = 460;

    const cardBg = this.add
      .rectangle(0, 0, cardWidth, cardHeight, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0x1e293b);

    const topAccent = this.add.rectangle(0, -cardHeight / 2 + 3, cardWidth - 2, 6, 0x10b981);

    const badgeBg = this.add
      .rectangle(0, -172, 168, 28, 0x064e3b, 0.85)
      .setStrokeStyle(1, 0x10b981);

    const badgeText = this.add
      .text(0, -172, 'CIRCUIT COMPLETE', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#34d399',
      })
      .setOrigin(0.5);

    const heading = this.add
      .text(0, -118, 'PUZZLE SOLVED!', {
        fontFamily: 'Arial Black, sans-serif',
        fontSize: '38px',
        color: '#f8fafc',
        stroke: '#10b981',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    root.add([cardBg, topAccent, badgeBg, badgeText, heading]);

    // Stats box
    const statsBg = this.add
      .rectangle(0, -30, 420, 96, 0x111c33, 0.95)
      .setStrokeStyle(1.5, 0x1e293b);

    const divider = this.add.rectangle(0, -30, 1.5, 62, 0x1e293b);

    const typeLabel = this.add
      .text(-105, -52, 'PUZZLE TYPE', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const typeValue = this.add
      .text(-105, -18, theme.label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: theme.accentHex,
      })
      .setOrigin(0.5);

    const movesLabel = this.add
      .text(105, -52, 'MOVES', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const movesValue = this.add
      .text(105, -18, String(this.moves), {
        fontFamily: 'monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    root.add([statsBg, divider, typeLabel, typeValue, movesLabel, movesValue]);

    this.errorText = this.add
      .text(0, 38, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        color: '#f87171',
      })
      .setOrigin(0.5);
    root.add(this.errorText);

    // Action buttons
    this.createActionButton(root, 0, 74, 340, 44, 'REPLAY PUZZLE', 0x0284c7, 0x0369a1, 0x38bdf8, () => {
      this.handleReplay();
    });

    this.createActionButton(
      root,
      0,
      130,
      340,
      44,
      'NEXT RANDOM PUZZLE',
      0x059669,
      0x047857,
      0x34d399,
      () => {
        this.handleNextRandom();
      },
    );

    this.createActionButton(root, 0, 186, 340, 42, 'MAIN MENU', 0x1e293b, 0x334155, 0x475569, () => {
      this.scene.start('MainMenu');
    });
  }

  private createActionButton(
    root: GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    fillColor: number,
    hoverColor: number,
    strokeColor: number,
    onClick: () => void,
  ): void {
    const bg = this.add
      .rectangle(x, y, width, height, fillColor)
      .setStrokeStyle(1.5, strokeColor)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(hoverColor));
    bg.on('pointerout', () => bg.setFillStyle(fillColor));
    bg.on('pointerdown', onClick);

    root.add([bg, label]);
  }

  private startGameWithPuzzle(puzzle: Puzzle): void {
    const data: GameSceneData = { puzzle };
    this.scene.start('Game', data);
  }

  private handleReplay(): void {
    if (this.puzzle) {
      this.startGameWithPuzzle(structuredClone(this.puzzle));
      return;
    }
    this.handleNextRandom();
  }

  private handleNextRandom(): void {
    const rawInputs = this.puzzle
      ? this.puzzle.initialCircuit.nodes.filter((node) => node.kind === 'INPUT').length
      : DEFAULT_INPUT_COUNT;
    const inputCount =
      this.puzzleType === PuzzleType.SWITCH
        ? Math.max(2, Math.min(rawInputs, 5))
        : Math.max(2, Math.min(rawInputs, MAX_TABLE_INPUTS));

    const seed = Math.floor(100000 + Math.random() * 899999);
    const result = generatePuzzle(this.puzzleType, seed, { inputCount });
    if (!result.ok) {
      if (this.errorText) {
        this.errorText.setText(result.errors[0] ?? 'Failed to generate next puzzle.');
      }
      return;
    }
    this.startGameWithPuzzle(result.puzzle);
  }

  private drawCircuitBackground(width: number, height: number): void {
    if (!this.bgGraphics) {
      return;
    }
    const g = this.bgGraphics;
    g.clear();
    g.fillStyle(0x0b1120, 1);
    g.fillRect(0, 0, width, height);

    g.lineStyle(1, 0x162238, 0.75);
    const gridSize = 40;
    for (let x = 0; x <= width; x += gridSize) {
      g.lineBetween(x, 0, x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      g.lineBetween(0, y, width, y);
    }

    g.lineStyle(2, 0x10b981, 0.18);
    g.lineBetween(0, 80, 120, 80);
    g.lineBetween(120, 80, 160, 120);
    g.fillStyle(0x34d399, 0.28);
    g.fillCircle(160, 120, 4);

    g.lineBetween(width, height - 80, width - 120, height - 80);
    g.lineBetween(width - 120, height - 80, width - 160, height - 120);
    g.fillCircle(width - 160, height - 120, 4);
  }

  private refreshLayout(): void {
    const { width, height } = this.scale;
    this.cameras.resize(width, height);
    this.drawCircuitBackground(width, height);

    if (this.uiRoot) {
      const scaleFactor = Math.min(width / 560, height / 520, 1.08);
      this.uiRoot.setPosition(width / 2, height / 2);
      this.uiRoot.setScale(scaleFactor);
    }
  }
}
