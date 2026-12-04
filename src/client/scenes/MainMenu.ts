import { GameObjects, Scene } from 'phaser';
import {
  DEFAULT_INPUT_COUNT,
  MAX_TABLE_INPUTS,
  generatePuzzle,
  getPuzzleById,
  listPuzzles,
} from '../../puzzles/PuzzleRegistry';
import type { PuzzleInfo } from '../../puzzles/PuzzleRegistry';
import { PuzzleType } from '../../puzzles/types';
import type { Puzzle } from '../../puzzles/types';

export type GameSceneData = {
  puzzle: Puzzle;
};

type MechanicMeta = {
  label: string;
  subtitle: string;
  accentHex: string;
  accentNum: number;
};

const MECHANIC_META: Record<PuzzleType, MechanicMeta> = {
  [PuzzleType.SWITCH]: {
    label: 'SWITCH',
    subtitle: 'Flip inputs',
    accentHex: '#34d399',
    accentNum: 0x34d399,
  },
  [PuzzleType.GATE]: {
    label: 'GATE',
    subtitle: 'Fix logic gates',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
  },
  [PuzzleType.CONNECTION]: {
    label: 'CONNECTION',
    subtitle: 'Rewire inputs',
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
  },
};

const PUZZLE_TYPES: readonly PuzzleType[] = [
  PuzzleType.SWITCH,
  PuzzleType.GATE,
  PuzzleType.CONNECTION,
];

const MIN_INPUTS = 2;
const MAX_SWITCH_INPUTS = 5;
const INPUT_CHOICES: readonly number[] = [2, 3, 4, 5];

function getDailySeed(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return Number(`${year}${month}${day}`);
}

export class MainMenu extends Scene {
  private bgGraphics: GameObjects.Graphics | null = null;
  private uiRoot: GameObjects.Container | null = null;
  private errorText: GameObjects.Text | null = null;
  private seedValueText: GameObjects.Text | null = null;
  private resizeHandler: (() => void) | null = null;

  private selectedType: PuzzleType = PuzzleType.GATE;
  private inputCount: number = DEFAULT_INPUT_COUNT;
  private seed: number = getDailySeed();

  private typeButtons: Map<
    PuzzleType,
    { bg: GameObjects.Rectangle; label: GameObjects.Text }
  > = new Map();
  private inputButtons: Map<
    number,
    { bg: GameObjects.Rectangle; label: GameObjects.Text }
  > = new Map();

  constructor() {
    super('MainMenu');
  }

  init(): void {
    this.bgGraphics = null;
    this.uiRoot = null;
    this.errorText = null;
    this.seedValueText = null;
    this.resizeHandler = null;
    this.typeButtons.clear();
    this.inputButtons.clear();
  }

  create(): void {
    this.bgGraphics = this.add.graphics();
    this.uiRoot = this.add.container(0, 0);

    this.buildHeader(this.uiRoot);
    this.buildCuratedSection(this.uiRoot);
    this.buildGeneratorSection(this.uiRoot);

    this.refreshControlStates();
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

  private maxInputsFor(type: PuzzleType): number {
    return type === PuzzleType.SWITCH ? MAX_SWITCH_INPUTS : MAX_TABLE_INPUTS;
  }

  private startPuzzle(puzzle: Puzzle): void {
    const data: GameSceneData = { puzzle };
    this.scene.start('Game', data);
  }

  private setError(message: string): void {
    if (this.errorText) {
      this.errorText.setText(message);
    }
  }

  private buildHeader(root: GameObjects.Container): void {
    const title = this.add
      .text(0, -280, 'CIRCUIT QUEST', {
        fontFamily: 'Arial Black, sans-serif',
        fontSize: '42px',
        color: '#f8fafc',
        stroke: '#0ea5e9',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(0, -238, 'Select a curated puzzle or generate a seeded circuit', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    root.add([title, subtitle]);
  }

  private buildCuratedSection(root: GameObjects.Container): void {
    const sectionLabel = this.add
      .text(-330, -196, 'CURATED PUZZLES', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0, 0.5);
    root.add(sectionLabel);

    const puzzles = listPuzzles();
    const cardWidth = 208;
    const cardHeight = 112;
    const gap = 18;
    const totalWidth = puzzles.length * cardWidth + (puzzles.length - 1) * gap;
    const startX = -totalWidth / 2 + cardWidth / 2;
    const cardY = -124;

    puzzles.forEach((info, index) => {
      const cardX = startX + index * (cardWidth + gap);
      const card = this.createCuratedCard(cardX, cardY, cardWidth, cardHeight, info);
      root.add(card);
    });
  }

  private createCuratedCard(
    x: number,
    y: number,
    width: number,
    height: number,
    info: PuzzleInfo,
  ): GameObjects.Container {
    const meta = MECHANIC_META[info.type];
    const container = this.add.container(x, y);

    const bg = this.add
      .rectangle(0, 0, width, height, 0x111c33, 0.95)
      .setStrokeStyle(1.5, 0x1e293b)
      .setInteractive({ useHandCursor: true });

    const topBar = this.add.rectangle(0, -height / 2 + 2, width - 2, 4, meta.accentNum);

    const badge = this.add
      .text(-width / 2 + 14, -height / 2 + 22, meta.label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: meta.accentHex,
      })
      .setOrigin(0, 0.5);

    const title = this.add
      .text(-width / 2 + 14, -2, info.title, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f1f5f9',
      })
      .setOrigin(0, 0.5);

    const details = this.add
      .text(-width / 2 + 14, 28, `${info.inputCount} inputs  •  ${meta.subtitle}`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5);

    bg.on('pointerover', () => {
      bg.setFillStyle(0x162544, 1);
      bg.setStrokeStyle(2, meta.accentNum);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(0x111c33, 0.95);
      bg.setStrokeStyle(1.5, 0x1e293b);
    });
    bg.on('pointerdown', () => {
      const puzzle = getPuzzleById(info.id);
      if (!puzzle) {
        this.setError(`Curated puzzle "${info.id}" could not be loaded.`);
        return;
      }
      this.startPuzzle(puzzle);
    });

    container.add([bg, topBar, badge, title, details]);
    return container;
  }

  private buildGeneratorSection(root: GameObjects.Container): void {
    const panelWidth = 660;
    const panelHeight = 328;
    const panelY = 122;

    const panelBg = this.add
      .rectangle(0, panelY, panelWidth, panelHeight, 0x0f172a, 0.96)
      .setStrokeStyle(1.5, 0x1e293b);

    const sectionLabel = this.add
      .text(-304, panelY - 138, 'CUSTOM / SEEDED GENERATOR', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0, 0.5);

    root.add([panelBg, sectionLabel]);

    // Row 1: Mechanic type
    const typeRowY = panelY - 90;
    const typeLabel = this.add
      .text(-304, typeRowY, 'MECHANIC', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5);
    root.add(typeLabel);

    PUZZLE_TYPES.forEach((type, idx) => {
      const btnX = -104 + idx * 144;
      const btnWidth = 132;
      const btnHeight = 38;
      const bg = this.add
        .rectangle(btnX, typeRowY, btnWidth, btnHeight, 0x1e293b)
        .setStrokeStyle(1.5, 0x334155)
        .setInteractive({ useHandCursor: true });

      const label = this.add
        .text(btnX, typeRowY, MECHANIC_META[type].label, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => {
        this.selectedType = type;
        const maxInputs = this.maxInputsFor(type);
        if (this.inputCount > maxInputs) {
          this.inputCount = maxInputs;
        }
        this.setError('');
        this.refreshControlStates();
      });

      this.typeButtons.set(type, { bg, label });
      root.add([bg, label]);
    });

    // Row 2: Input count
    const inputRowY = panelY - 32;
    const inputLabel = this.add
      .text(-304, inputRowY, 'INPUTS', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5);
    root.add(inputLabel);

    INPUT_CHOICES.forEach((count, idx) => {
      const btnX = -142 + idx * 62;
      const bg = this.add
        .rectangle(btnX, inputRowY, 50, 36, 0x1e293b)
        .setStrokeStyle(1.5, 0x334155)
        .setInteractive({ useHandCursor: true });

      const label = this.add
        .text(btnX, inputRowY, String(count), {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5);

      bg.on('pointerdown', () => {
        if (count < MIN_INPUTS || count > this.maxInputsFor(this.selectedType)) {
          return;
        }
        this.inputCount = count;
        this.setError('');
        this.refreshControlStates();
      });

      this.inputButtons.set(count, { bg, label });
      root.add([bg, label]);
    });

    const inputHint = this.add
      .text(104, inputRowY, '(SWITCH: 2–5, Table: 2–4)', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        color: '#64748b',
      })
      .setOrigin(0, 0.5);
    root.add(inputHint);

    // Row 3: Seed selection
    const seedRowY = panelY + 28;
    const seedLabel = this.add
      .text(-304, seedRowY, 'SEED', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5);
    root.add(seedLabel);

    const seedBox = this.add
      .rectangle(-42, seedRowY, 134, 36, 0x0b1120)
      .setStrokeStyle(1.5, 0x334155);

    this.seedValueText = this.add
      .text(-42, seedRowY, String(this.seed), {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    root.add([seedBox, this.seedValueText]);

    this.createSmallButton(root, -158, seedRowY, 40, '-10', () => this.adjustSeed(-10));
    this.createSmallButton(root, -124, seedRowY, 34, '-1', () => this.adjustSeed(-1));
    this.createSmallButton(root, 40, seedRowY, 34, '+1', () => this.adjustSeed(1));
    this.createSmallButton(root, 78, seedRowY, 40, '+10', () => this.adjustSeed(10));
    this.createSmallButton(root, 152, seedRowY, 82, 'Random', () => {
      this.seed = Math.floor(100000 + Math.random() * 899999);
      this.setError('');
      this.refreshControlStates();
    });
    this.createSmallButton(root, 240, seedRowY, 70, 'Daily', () => {
      this.seed = getDailySeed();
      this.setError('');
      this.refreshControlStates();
    });

    // Error feedback
    this.errorText = this.add
      .text(0, panelY + 72, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        color: '#f87171',
      })
      .setOrigin(0.5);
    root.add(this.errorText);

    // Generate & Play CTA
    const playY = panelY + 116;
    const playBg = this.add
      .rectangle(0, playY, 280, 46, 0x0284c7)
      .setStrokeStyle(2, 0x38bdf8)
      .setInteractive({ useHandCursor: true });

    const playLabel = this.add
      .text(0, playY, 'GENERATE & PLAY', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    playBg.on('pointerover', () => playBg.setFillStyle(0x0369a1));
    playBg.on('pointerout', () => playBg.setFillStyle(0x0284c7));
    playBg.on('pointerdown', () => this.handleGenerateAndPlay());

    root.add([playBg, playLabel]);
  }

  private createSmallButton(
    root: GameObjects.Container,
    x: number,
    y: number,
    width: number,
    text: string,
    onClick: () => void,
  ): void {
    const bg = this.add
      .rectangle(x, y, width, 34, 0x1e293b)
      .setStrokeStyle(1.5, 0x334155)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      bg.setFillStyle(0x334155);
      bg.setStrokeStyle(1.5, 0x38bdf8);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(0x1e293b);
      bg.setStrokeStyle(1.5, 0x334155);
    });
    bg.on('pointerdown', onClick);

    root.add([bg, label]);
  }

  private adjustSeed(delta: number): void {
    this.seed = Math.max(1, this.seed + delta);
    this.setError('');
    this.refreshControlStates();
  }

  private handleGenerateAndPlay(): void {
    const result = generatePuzzle(this.selectedType, this.seed, {
      inputCount: this.inputCount,
    });
    if (!result.ok) {
      this.setError(result.errors[0] ?? 'Failed to generate puzzle.');
      return;
    }
    this.startPuzzle(result.puzzle);
  }

  private refreshControlStates(): void {
    for (const [type, btn] of this.typeButtons.entries()) {
      const selected = type === this.selectedType;
      const meta = MECHANIC_META[type];
      btn.bg.setFillStyle(selected ? 0x162544 : 0x1e293b);
      btn.bg.setStrokeStyle(selected ? 2 : 1.5, selected ? meta.accentNum : 0x334155);
      btn.label.setColor(selected ? meta.accentHex : '#cbd5e1');
    }

    const maxInputs = this.maxInputsFor(this.selectedType);
    for (const [count, btn] of this.inputButtons.entries()) {
      const enabled = count <= maxInputs;
      const selected = count === this.inputCount;
      if (!enabled) {
        btn.bg.setFillStyle(0x0f172a);
        btn.bg.setStrokeStyle(1, 0x1e293b);
        btn.label.setColor('#475569');
      } else if (selected) {
        btn.bg.setFillStyle(0x162544);
        btn.bg.setStrokeStyle(2, 0x38bdf8);
        btn.label.setColor('#38bdf8');
      } else {
        btn.bg.setFillStyle(0x1e293b);
        btn.bg.setStrokeStyle(1.5, 0x334155);
        btn.label.setColor('#cbd5e1');
      }
    }

    if (this.seedValueText) {
      this.seedValueText.setText(String(this.seed));
    }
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

    // Subtle decorative PCB traces in corners
    g.lineStyle(2, 0x0ea5e9, 0.16);
    g.lineBetween(0, 80, 120, 80);
    g.lineBetween(120, 80, 160, 120);
    g.fillStyle(0x38bdf8, 0.25);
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
      const scaleFactor = Math.min(width / 720, height / 640, 1.08);
      this.uiRoot.setPosition(width / 2, height / 2);
      this.uiRoot.setScale(scaleFactor);
    }
  }
}
