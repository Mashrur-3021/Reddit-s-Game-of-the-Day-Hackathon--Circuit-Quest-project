import { GameObjects, Scene, Time } from 'phaser';
import { PuzzleType } from '../../puzzles/types';
import type { Puzzle } from '../../puzzles/types';

export type GameOverSceneData = {
  puzzle?: Puzzle;
  puzzleType?: PuzzleType;
  moves?: number;
  isDaily?: boolean;
  dateKey?: string | null;
  completedAt?: number;
};

export class GameOver extends Scene {
  private bgGraphics: GameObjects.Graphics | null = null;
  private uiRoot: GameObjects.Container | null = null;
  private resizeHandler: (() => void) | null = null;
  private countdownText: GameObjects.Text | null = null;
  private countdownEvent: Time.TimerEvent | null = null;

  private completionTimestamp: number = 0;

  constructor() {
    super('GameOver');
  }

  init(data?: GameOverSceneData): void {
    this.bgGraphics = null;
    this.uiRoot = null;
    this.resizeHandler = null;
    this.countdownText = null;
    this.countdownEvent = null;
    this.completionTimestamp = data?.completedAt ?? Date.now();
  }

  create(): void {
    this.bgGraphics = this.add.graphics();
    this.uiRoot = this.add.container(0, 0);

    this.buildCompletionPanel();
    this.startCountdown();
    this.refreshLayout();

    this.resizeHandler = () => this.refreshLayout();
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      if (this.countdownEvent) {
        this.countdownEvent.remove();
        this.countdownEvent = null;
      }
    });
  }

  private buildCompletionPanel(): void {
    if (!this.uiRoot) return;

    const panelWidth = 520;
    const panelHeight = 420;

    const panelBg = this.add
      .rectangle(0, 0, panelWidth, panelHeight, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0x1e293b);

    const topAccent = this.add.rectangle(0, -panelHeight / 2 + 3, panelWidth - 2, 6, 0x10b981);

    const badgeBg = this.add
      .rectangle(0, -155, 200, 32, 0x064e3b, 0.85)
      .setStrokeStyle(1, 0x10b981);

    const badgeText = this.add
      .text(0, -155, 'CIRCUIT COMPLETE', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#34d399',
      })
      .setOrigin(0.5);

    const heading = this.add
      .text(0, -95, 'PUZZLE SOLVED!', {
        fontFamily: 'Arial Black, sans-serif',
        fontSize: '38px',
        color: '#f8fafc',
        stroke: '#10b981',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    const subText = this.add
      .text(0, -30, 'Today\'s challenge is complete', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.countdownText = this.add
      .text(0, 20, 'Next challenge in 00:00:00', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    const menuButton = this.createActionButton(0, 90, 280, 44, 'MAIN MENU', 0x1e293b, 0x334155, 0x475569, () => {
      this.scene.start('MainMenu');
    });

    this.uiRoot.add([panelBg, topAccent, badgeBg, badgeText, heading, subText, this.countdownText, menuButton]);
  }

  private createActionButton(
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    fillColor: number,
    hoverColor: number,
    strokeColor: number,
    onClick: () => void,
  ): GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add
      .rectangle(0, 0, width, height, fillColor)
      .setStrokeStyle(1.5, strokeColor)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(0, 0, text, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(hoverColor));
    bg.on('pointerout', () => bg.setFillStyle(fillColor));
    bg.on('pointerdown', onClick);

    container.add([bg, label]);
    return container;
  }

  private startCountdown(): void {
    this.updateCountdown();
    this.countdownEvent = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => this.updateCountdown(),
    });
  }

  private updateCountdown(): void {
    if (!this.countdownText) return;

    const now = Date.now();
    const nextAvailable = this.completionTimestamp + 24 * 60 * 60 * 1000; // 24 hours from completion
    const diffMs = nextAvailable - now;

    if (diffMs <= 0) {
      if (this.countdownEvent) {
        this.countdownEvent.remove();
        this.countdownEvent = null;
      }
      this.scene.start('MainMenu');
      return;
    }

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

    const formatted = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    this.countdownText.setText(`Next challenge in ${formatted}`);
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