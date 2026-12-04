import { GameObjects, Scene } from 'phaser';
import type { ObjectiveResult } from '../../puzzles/objective';
import type { OutputStateObjective } from '../../puzzles/types';
import { CIRCUIT_COLORS, CIRCUIT_TYPOGRAPHY } from './theme';

export type ObjectivePanelConfig = {
  readonly x?: number;
  readonly y?: number;
  readonly objective: OutputStateObjective;
  readonly outputLabel?: string;
  readonly initialResult?: ObjectiveResult;
  readonly currentOutput?: boolean | null;
};

const PANEL_WIDTH = 236;
const PANEL_HEIGHT = 140;
const PANEL_PADDING = 14;
const HEADER_HEIGHT = 44;

export class ObjectivePanel extends GameObjects.Container {
  private objective: OutputStateObjective;
  private currentOutput: boolean | null;
  private readonly outputLabel: string;

  private background: GameObjects.Rectangle | null = null;
  private statusBadgeBg: GameObjects.Rectangle | null = null;
  private statusBadgeText: GameObjects.Text | null = null;
  private errorBanner: GameObjects.Text | null = null;
  private currentValueBg: GameObjects.Rectangle | null = null;
  private currentValueText: GameObjects.Text | null = null;

  constructor(scene: Scene, config: ObjectivePanelConfig) {
    super(scene, config.x ?? 0, config.y ?? 0);
    this.objective = config.objective;
    this.currentOutput = config.currentOutput ?? null;
    this.outputLabel = config.outputLabel ?? config.objective.outputId;
    this.rebuild();
    if (config.initialResult) {
      this.updateState(config.initialResult, config.currentOutput);
    }
  }

  getPanelSize(): { readonly width: number; readonly height: number } {
    return { width: PANEL_WIDTH, height: PANEL_HEIGHT };
  }

  setObjective(objective: OutputStateObjective): void {
    this.objective = objective;
    this.rebuild();
  }

  updateState(result: ObjectiveResult, currentOutput?: boolean | null): void {
    if (currentOutput !== undefined) this.currentOutput = currentOutput;
    this.updateHeaderStatus(result);
    this.updateErrorBanner(result);
    this.updateCurrentOutput();
  }

  private rebuild(): void {
    this.removeAll(true);
    this.background = null;
    this.statusBadgeBg = null;
    this.statusBadgeText = null;
    this.errorBanner = null;
    this.currentValueBg = null;
    this.currentValueText = null;
    this.buildPanel();
    this.updateCurrentOutput();
  }

  private buildPanel(): void {
    const background = this.scene.add
      .rectangle(0, 0, PANEL_WIDTH, PANEL_HEIGHT, CIRCUIT_COLORS.surface.num, 0.95)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);
    const title = this.scene.add
      .text(PANEL_PADDING, PANEL_PADDING, 'OUTPUT_STATE', {
        ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
        color: CIRCUIT_COLORS.textSecondary.hex,
      })
      .setOrigin(0, 0);
    const outputLabel = this.scene.add
      .text(PANEL_PADDING, PANEL_PADDING + 17, `OUTPUT: ${this.outputLabel}`, {
        ...CIRCUIT_TYPOGRAPHY.styles.portLabel,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0, 0);

    const badgeWidth = 76;
    const badgeHeight = 20;
    const badgeBg = this.scene.add
      .rectangle(
        PANEL_WIDTH - PANEL_PADDING - badgeWidth / 2,
        PANEL_PADDING + badgeHeight / 2 - 2,
        badgeWidth,
        badgeHeight,
        CIRCUIT_COLORS.surfaceMuted.num,
      )
      .setStrokeStyle(1, CIRCUIT_COLORS.borderStrong.num);
    const badgeText = this.scene.add
      .text(
        PANEL_WIDTH - PANEL_PADDING - badgeWidth / 2,
        PANEL_PADDING + badgeHeight / 2 - 2,
        'PENDING',
        {
          ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
          fontSize: '10px',
          color: CIRCUIT_COLORS.textMuted.hex,
        },
      )
      .setOrigin(0.5);
    const divider = this.scene.add
      .rectangle(
        PANEL_PADDING,
        HEADER_HEIGHT,
        PANEL_WIDTH - PANEL_PADDING * 2,
        1,
        CIRCUIT_COLORS.border.num,
      )
      .setOrigin(0, 0);
    const errorBanner = this.scene.add
      .text(PANEL_PADDING, PANEL_HEIGHT - PANEL_PADDING, '', {
        ...CIRCUIT_TYPOGRAPHY.styles.portLabel,
        color: CIRCUIT_COLORS.error.hex,
        wordWrap: { width: PANEL_WIDTH - PANEL_PADDING * 2 },
      })
      .setOrigin(0, 1)
      .setVisible(false);

    const contentTop = HEADER_HEIGHT + 14;
    const colWidth = (PANEL_WIDTH - PANEL_PADDING * 2 - 12) / 2;
    const leftX = PANEL_PADDING;
    const rightX = PANEL_PADDING + colWidth + 12;
    const targetLabel = this.scene.add
      .text(leftX + colWidth / 2, contentTop, 'TARGET', {
        ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5, 0);
    const targetBg = this.scene.add
      .rectangle(
        leftX,
        contentTop + 18,
        colWidth,
        40,
        this.objective.expected
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.surfaceMuted.num,
        this.objective.expected ? 0.18 : 1,
      )
      .setOrigin(0, 0)
      .setStrokeStyle(
        1.5,
        this.objective.expected
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.borderStrong.num,
      );
    const targetValue = this.scene.add
      .text(
        leftX + colWidth / 2,
        contentTop + 38,
        this.objective.expected ? 'TRUE' : 'FALSE',
        {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
          color: this.objective.expected
            ? CIRCUIT_COLORS.signalHigh.hex
            : CIRCUIT_COLORS.textSecondary.hex,
        },
      )
      .setOrigin(0.5);
    const currentLabel = this.scene.add
      .text(rightX + colWidth / 2, contentTop, 'CURRENT', {
        ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5, 0);
    const currentBg = this.scene.add
      .rectangle(
        rightX,
        contentTop + 18,
        colWidth,
        40,
        CIRCUIT_COLORS.surfaceMuted.num,
      )
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);
    const currentValue = this.scene.add
      .text(rightX + colWidth / 2, contentTop + 38, 'UNKNOWN', {
        ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5);

    this.background = background;
    this.statusBadgeBg = badgeBg;
    this.statusBadgeText = badgeText;
    this.errorBanner = errorBanner;
    this.currentValueBg = currentBg;
    this.currentValueText = currentValue;
    this.add([
      background,
      title,
      outputLabel,
      badgeBg,
      badgeText,
      divider,
      errorBanner,
      targetLabel,
      targetBg,
      targetValue,
      currentLabel,
      currentBg,
      currentValue,
    ]);
  }

  private updateHeaderStatus(result: ObjectiveResult): void {
    if (!this.statusBadgeBg || !this.statusBadgeText || !this.background) return;

    const color = !result.ok
      ? CIRCUIT_COLORS.error
      : result.satisfied
        ? CIRCUIT_COLORS.success
        : CIRCUIT_COLORS.warning;
    const label = !result.ok ? 'INVALID' : result.satisfied ? 'SOLVED' : 'MISMATCH';
    this.statusBadgeBg
      .setFillStyle(color.num, 0.2)
      .setStrokeStyle(1, color.num);
    this.statusBadgeText.setText(label).setColor(color.hex);
    this.background.setStrokeStyle(1.5, result.ok && !result.satisfied
      ? CIRCUIT_COLORS.borderStrong.num
      : color.num);
  }

  private updateErrorBanner(result: ObjectiveResult): void {
    if (!this.errorBanner) return;
    if (result.ok) {
      this.errorBanner.setVisible(false).setText('');
      return;
    }
    this.errorBanner
      .setText(result.errors[0] ?? 'Invalid circuit')
      .setVisible(true);
  }

  private updateCurrentOutput(): void {
    if (!this.currentValueBg || !this.currentValueText) return;
    if (this.currentOutput === null) {
      this.currentValueBg
        .setFillStyle(CIRCUIT_COLORS.surfaceMuted.num, 1)
        .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);
      this.currentValueText
        .setText('UNKNOWN')
        .setColor(CIRCUIT_COLORS.textMuted.hex);
      return;
    }

    const matches = this.currentOutput === this.objective.expected;
    const color = matches ? CIRCUIT_COLORS.success : CIRCUIT_COLORS.error;
    this.currentValueBg.setFillStyle(color.num, 0.18).setStrokeStyle(1.5, color.num);
    this.currentValueText
      .setText(this.currentOutput ? 'TRUE' : 'FALSE')
      .setColor(color.hex);
  }

}
