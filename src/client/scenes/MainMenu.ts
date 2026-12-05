import { GameObjects, Scene, Time } from 'phaser';
import { createDailySession } from '../../client/daily/dailyMission';
import { loadCompletion } from '../../client/persistence/completionStorage';
import type { Puzzle } from '../../puzzles/types';

export class MainMenu extends Scene {
  private bgGraphics: GameObjects.Graphics | null = null;
  private uiRoot: GameObjects.Container | null = null;
  private logoImage: GameObjects.Image | null = null;
  private playButton: GameObjects.Container | null = null;
  private playButtonBg: GameObjects.Rectangle | null = null;
  private playButtonText: GameObjects.Text | null = null;
  private completionPanel: GameObjects.Container | null = null;
  private countdownText: GameObjects.Text | null = null;
  private countdownEvent: Time.TimerEvent | null = null;
  private resizeHandler: (() => void) | null = null;

  private dailyPuzzle: Puzzle | null = null;
  private dailyDateKey: string | null = null;
  private isCompleted: boolean = false;
  private completionTimestamp: number = 0;

  constructor() {
    super('MainMenu');
  }

  init(): void {
    this.bgGraphics = null;
    this.uiRoot = null;
    this.logoImage = null;
    this.playButton = null;
    this.playButtonBg = null;
    this.playButtonText = null;
    this.completionPanel = null;
    this.countdownText = null;
    this.countdownEvent = null;
    this.resizeHandler = null;
    this.dailyPuzzle = null;
    this.dailyDateKey = null;
    this.isCompleted = false;
  }

  create(): void {
    this.bgGraphics = this.add.graphics();
    this.uiRoot = this.add.container(0, 0);

    this.loadDailySession();
    this.buildUI();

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

  private loadDailySession(): void {
    const session = createDailySession();
    this.dailyPuzzle = session.puzzle;
    this.dailyDateKey = session.dateKey;

    if (this.dailyPuzzle) {
      const completion = loadCompletion(this.dailyPuzzle);
      this.isCompleted = completion !== null;
      this.completionTimestamp = completion?.completedAt ?? 0;
    }
  }

  private buildUI(): void {
    if (!this.uiRoot) return;

    this.buildBackground();
    this.buildLogo();
    
    if (this.isCompleted) {
      this.buildCompletionPanel();
      this.startCountdown();
    } else {
      this.buildPlayButton();
    }
  }

  private buildBackground(): void {
    if (!this.bgGraphics || !this.uiRoot) return;
    
    const { width, height } = this.scale;
    this.drawCircuitBackground(width, height);
  }

  private buildLogo(): void {
    if (!this.uiRoot) return;

    const logoY = -180;

    this.logoImage = this.add.image(0, logoY, 'logo');
    this.logoImage.setOrigin(0.5);
    
    const maxLogoWidth = 480;
    const maxLogoHeight = 200;
    const texture = this.textures.get('logo');
    if (texture && texture.getSourceImage()) {
      const source = texture.getSourceImage() as HTMLImageElement;
      const aspectRatio = source.width / source.height;
      let displayWidth = maxLogoWidth;
      let displayHeight = displayWidth / aspectRatio;
      if (displayHeight > maxLogoHeight) {
        displayHeight = maxLogoHeight;
        displayWidth = displayHeight * aspectRatio;
      }
      this.logoImage.setDisplaySize(displayWidth, displayHeight);
    }

    this.uiRoot.add(this.logoImage);
  }

  private buildPlayButton(): void {
    if (!this.uiRoot) return;

    const buttonY = 60;
    const buttonWidth = 360;
    const buttonHeight = 56;

    this.playButton = this.add.container(0, buttonY);

    this.playButtonBg = this.add
      .rectangle(0, 0, buttonWidth, buttonHeight, 0x0284c7)
      .setStrokeStyle(2, 0x38bdf8)
      .setInteractive({ useHandCursor: true });

    this.playButtonText = this.add
      .text(0, 0, 'Play Today\'s Challenge', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.playButtonBg.on('pointerover', () => {
      this.playButtonBg?.setFillStyle(0x0369a1);
    });
    this.playButtonBg.on('pointerout', () => {
      this.playButtonBg?.setFillStyle(0x0284c7);
    });
    this.playButtonBg.on('pointerdown', () => {
      this.playButtonBg?.setFillStyle(0x075985);
    });
    this.playButtonBg.on('pointerup', () => {
      this.playButtonBg?.setFillStyle(0x0369a1);
      this.handlePlayClick();
    });

    this.playButton.add([this.playButtonBg, this.playButtonText]);
    this.uiRoot.add(this.playButton);
  }

  private buildCompletionPanel(): void {
    if (!this.uiRoot) return;

    this.completionPanel = this.add.container(0, 60);

    const panelWidth = 440;
    const panelHeight = 280;

    const panelBg = this.add
      .rectangle(0, 0, panelWidth, panelHeight, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0x1e293b);

    const topAccent = this.add.rectangle(0, -panelHeight / 2 + 3, panelWidth - 2, 6, 0x10b981);

    const badgeBg = this.add
      .rectangle(0, -100, 200, 32, 0x064e3b, 0.85)
      .setStrokeStyle(1, 0x10b981);

    const badgeText = this.add
      .text(0, -100, 'CIRCUIT COMPLETE', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#34d399',
      })
      .setOrigin(0.5);

    const heading = this.add
      .text(0, -40, 'PUZZLE SOLVED!', {
        fontFamily: 'Arial Black, sans-serif',
        fontSize: '32px',
        color: '#f8fafc',
        stroke: '#10b981',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    const subText = this.add
      .text(0, 16, 'Today\'s challenge is complete', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.countdownText = this.add
      .text(0, 60, 'Next challenge in 00:00:00', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    const menuButton = this.createActionButton(0, 120, 280, 44, 'MAIN MENU', 0x1e293b, 0x334155, 0x475569, () => {
      this.scene.start('MainMenu');
    });

    this.completionPanel.add([panelBg, topAccent, badgeBg, badgeText, heading, subText, this.countdownText, menuButton]);
    this.uiRoot.add(this.completionPanel);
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

  private handlePlayClick(): void {
    if (!this.dailyPuzzle || !this.dailyDateKey) return;

    const data: GameSceneData = {
      puzzle: this.dailyPuzzle,
      isDaily: true,
      dateKey: this.dailyDateKey,
    };
    this.scene.start('Game', data);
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

export type GameSceneData = {
  puzzle: Puzzle;
  isDaily?: boolean;
  dateKey?: string | null;
};