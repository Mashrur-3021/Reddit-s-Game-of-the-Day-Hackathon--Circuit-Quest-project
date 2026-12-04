import { GameObjects, Scene } from 'phaser';
import type { NodeId } from '../../engine/types';
import type { ObjectiveResult } from '../../puzzles/objective';
import { ObjectiveType } from '../../puzzles/types';
import type {
  Objective,
  OutputStateObjective,
  TruthTableObjective,
} from '../../puzzles/types';
import { CIRCUIT_COLORS, CIRCUIT_TYPOGRAPHY } from './theme';

export type TruthTablePanelConfig = {
  readonly x?: number;
  readonly y?: number;
  readonly objective: Objective;
  readonly nodeLabels?: ReadonlyMap<NodeId, string>;
  readonly initialResult?: ObjectiveResult;
  readonly currentOutput?: boolean | null;
};

type RowVisual = {
  readonly bg: GameObjects.Rectangle;
  readonly accent: GameObjects.Rectangle;
  readonly statusText: GameObjects.Text;
};

const PANEL_PADDING = 14;
const HEADER_HEIGHT = 44;
const MIN_PANEL_WIDTH = 220;
const INPUT_COL_WIDTH = 34;
const EXPECTED_COL_WIDTH = 44;
const STATUS_COL_WIDTH = 34;

function formatBit(value: boolean): string {
  return value ? '1' : '0';
}

export class TruthTablePanel extends GameObjects.Container {
  private objective: Objective;
  private nodeLabels: ReadonlyMap<NodeId, string>;
  private lastResult: ObjectiveResult | null = null;
  private currentOutput: boolean | null = null;

  private panelWidth = MIN_PANEL_WIDTH;
  private panelHeight = 120;

  private background: GameObjects.Rectangle | null = null;
  private statusBadgeBg: GameObjects.Rectangle | null = null;
  private statusBadgeText: GameObjects.Text | null = null;
  private errorBanner: GameObjects.Text | null = null;

  // OUTPUT_STATE visuals
  private expectedValueText: GameObjects.Text | null = null;
  private currentValueText: GameObjects.Text | null = null;
  private currentValueBg: GameObjects.Rectangle | null = null;

  // TRUTH_TABLE visuals
  private rowVisuals: RowVisual[] = [];

  constructor(scene: Scene, config: TruthTablePanelConfig) {
    super(scene, config.x ?? 0, config.y ?? 0);
    this.objective = config.objective;
    this.nodeLabels = config.nodeLabels ?? new Map();
    this.currentOutput = config.currentOutput ?? null;

    this.rebuild();
    if (config.initialResult) {
      this.updateState(config.initialResult, config.currentOutput);
    }
  }

  getPanelSize(): { readonly width: number; readonly height: number } {
    return { width: this.panelWidth, height: this.panelHeight };
  }

  setObjective(
    objective: Objective,
    nodeLabels?: ReadonlyMap<NodeId, string>,
  ): void {
    this.objective = objective;
    if (nodeLabels) {
      this.nodeLabels = nodeLabels;
    }
    this.rebuild();
    if (this.lastResult) {
      this.updateState(this.lastResult, this.currentOutput);
    }
  }

  updateState(
    result: ObjectiveResult,
    currentOutput?: boolean | null,
  ): void {
    this.lastResult = result;
    if (currentOutput !== undefined) {
      this.currentOutput = currentOutput;
    }

    this.updateHeaderStatus(result);
    this.updateErrorBanner(result);

    if (this.objective.type === ObjectiveType.OUTPUT_STATE) {
      this.updateOutputStateView(this.objective, result);
    } else {
      this.updateTruthTableView(result);
    }
  }

  private rebuild(): void {
    this.removeAll(true);
    this.rowVisuals = [];
    this.background = null;
    this.statusBadgeBg = null;
    this.statusBadgeText = null;
    this.errorBanner = null;
    this.expectedValueText = null;
    this.currentValueText = null;
    this.currentValueBg = null;

    if (this.objective.type === ObjectiveType.OUTPUT_STATE) {
      this.buildOutputStatePanel(this.objective);
    } else {
      this.buildTruthTablePanel(this.objective);
    }
  }

  private buildHeader(titleLabel: string): void {
    const bg = this.scene.add
      .rectangle(
        0,
        0,
        this.panelWidth,
        this.panelHeight,
        CIRCUIT_COLORS.surface.num,
        0.95,
      )
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);

    const title = this.scene.add
      .text(PANEL_PADDING, PANEL_PADDING, titleLabel, {
        ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
        color: CIRCUIT_COLORS.textSecondary.hex,
      })
      .setOrigin(0, 0);

    const badgeWidth = 76;
    const badgeHeight = 20;
    const badgeBg = this.scene.add
      .rectangle(
        this.panelWidth - PANEL_PADDING - badgeWidth / 2,
        PANEL_PADDING + badgeHeight / 2 - 2,
        badgeWidth,
        badgeHeight,
        CIRCUIT_COLORS.surfaceMuted.num,
        1,
      )
      .setStrokeStyle(1, CIRCUIT_COLORS.borderStrong.num);

    const badgeText = this.scene.add
      .text(
        this.panelWidth - PANEL_PADDING - badgeWidth / 2,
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
        this.panelWidth - PANEL_PADDING * 2,
        1,
        CIRCUIT_COLORS.border.num,
      )
      .setOrigin(0, 0);

    const errorBanner = this.scene.add
      .text(PANEL_PADDING, this.panelHeight - PANEL_PADDING, '', {
        ...CIRCUIT_TYPOGRAPHY.styles.portLabel,
        color: CIRCUIT_COLORS.error.hex,
        wordWrap: { width: this.panelWidth - PANEL_PADDING * 2 },
      })
      .setOrigin(0, 1)
      .setVisible(false);

    this.background = bg;
    this.statusBadgeBg = badgeBg;
    this.statusBadgeText = badgeText;
    this.errorBanner = errorBanner;

    this.add([bg, title, badgeBg, badgeText, divider, errorBanner]);
  }

  private buildOutputStatePanel(objective: OutputStateObjective): void {
    this.panelWidth = 236;
    this.panelHeight = 140;
    this.buildHeader('TARGET OUTPUT');

    const contentTop = HEADER_HEIGHT + 14;
    const colWidth = (this.panelWidth - PANEL_PADDING * 2 - 12) / 2;
    const leftX = PANEL_PADDING;
    const rightX = PANEL_PADDING + colWidth + 12;

    const targetLabel = this.scene.add
      .text(leftX + colWidth / 2, contentTop, 'TARGET', {
        ...CIRCUIT_TYPOGRAPHY.styles.truthTableHeader,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5, 0);

    const targetBg = this.scene.add
      .rectangle(
        leftX,
        contentTop + 18,
        colWidth,
        40,
        objective.expected
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.surfaceMuted.num,
        objective.expected ? 0.18 : 1,
      )
      .setOrigin(0, 0)
      .setStrokeStyle(
        1.5,
        objective.expected
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.borderStrong.num,
      );

    const targetValue = this.scene.add
      .text(
        leftX + colWidth / 2,
        contentTop + 38,
        objective.expected ? '1 (ON)' : '0 (OFF)',
        {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
          color: objective.expected
            ? CIRCUIT_COLORS.signalHigh.hex
            : CIRCUIT_COLORS.textSecondary.hex,
        },
      )
      .setOrigin(0.5);

    const currentLabel = this.scene.add
      .text(rightX + colWidth / 2, contentTop, 'CURRENT', {
        ...CIRCUIT_TYPOGRAPHY.styles.truthTableHeader,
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
        1,
      )
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);

    const currentValue = this.scene.add
      .text(rightX + colWidth / 2, contentTop + 38, '--', {
        ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5);

    this.expectedValueText = targetValue;
    this.currentValueBg = currentBg;
    this.currentValueText = currentValue;

    this.add([
      targetLabel,
      targetBg,
      targetValue,
      currentLabel,
      currentBg,
      currentValue,
    ]);
  }

  private buildTruthTablePanel(objective: TruthTableObjective): void {
    const inputCount = objective.inputIds.length;
    const rowHeight = objective.rows.length > 8 ? 22 : 26;
    const tableWidth =
      inputCount * INPUT_COL_WIDTH + EXPECTED_COL_WIDTH + STATUS_COL_WIDTH;

    this.panelWidth = Math.max(MIN_PANEL_WIDTH, tableWidth + PANEL_PADDING * 2);
    const tableHeaderHeight = 24;
    const tableBodyHeight = objective.rows.length * rowHeight;
    this.panelHeight =
      HEADER_HEIGHT + 10 + tableHeaderHeight + tableBodyHeight + PANEL_PADDING;

    this.buildHeader('TRUTH TABLE');

    const startX = (this.panelWidth - tableWidth) / 2;
    const headerY = HEADER_HEIGHT + 10;

    objective.inputIds.forEach((id, idx) => {
      const label = this.nodeLabels.get(id) ?? id;
      const colCenterX = startX + idx * INPUT_COL_WIDTH + INPUT_COL_WIDTH / 2;
      const headerText = this.scene.add
        .text(colCenterX, headerY + tableHeaderHeight / 2, label, {
          ...CIRCUIT_TYPOGRAPHY.styles.truthTableHeader,
        })
        .setOrigin(0.5);
      this.add(headerText);
    });

    const outColX =
      startX + inputCount * INPUT_COL_WIDTH + EXPECTED_COL_WIDTH / 2;
    const outLabel = this.nodeLabels.get(objective.outputId) ?? 'OUT';
    const outHeader = this.scene.add
      .text(outColX, headerY + tableHeaderHeight / 2, outLabel, {
        ...CIRCUIT_TYPOGRAPHY.styles.truthTableHeader,
        color: CIRCUIT_COLORS.accentGate.hex,
      })
      .setOrigin(0.5);

    const statusColX =
      startX +
      inputCount * INPUT_COL_WIDTH +
      EXPECTED_COL_WIDTH +
      STATUS_COL_WIDTH / 2;
    const statusHeader = this.scene.add
      .text(statusColX, headerY + tableHeaderHeight / 2, 'OK', {
        ...CIRCUIT_TYPOGRAPHY.styles.truthTableHeader,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0.5);

    this.add([outHeader, statusHeader]);

    const bodyStartY = headerY + tableHeaderHeight;

    objective.rows.forEach((row, rowIndex) => {
      const rowY = bodyStartY + rowIndex * rowHeight;
      const centerY = rowY + rowHeight / 2;

      const rowBg = this.scene.add
        .rectangle(
          startX,
          rowY + 1,
          tableWidth,
          rowHeight - 2,
          rowIndex % 2 === 0
            ? CIRCUIT_COLORS.surfaceMuted.num
            : CIRCUIT_COLORS.surface.num,
          0.85,
        )
        .setOrigin(0, 0);

      const accent = this.scene.add
        .rectangle(
          startX,
          rowY + 1,
          3,
          rowHeight - 2,
          CIRCUIT_COLORS.border.num,
          1,
        )
        .setOrigin(0, 0);

      this.add([rowBg, accent]);

      objective.inputIds.forEach((id, idx) => {
        const val = row.inputs[id] ?? false;
        const colCenterX = startX + idx * INPUT_COL_WIDTH + INPUT_COL_WIDTH / 2;
        const cell = this.scene.add
          .text(colCenterX, centerY, formatBit(val), {
            ...CIRCUIT_TYPOGRAPHY.styles.truthTableCell,
            color: val
              ? CIRCUIT_COLORS.textPrimary.hex
              : CIRCUIT_COLORS.textMuted.hex,
          })
          .setOrigin(0.5);
        this.add(cell);
      });

      const expectedCell = this.scene.add
        .text(outColX, centerY, formatBit(row.expected), {
          ...CIRCUIT_TYPOGRAPHY.styles.truthTableCell,
          fontStyle: 'bold',
          color: row.expected
            ? CIRCUIT_COLORS.signalHigh.hex
            : CIRCUIT_COLORS.textSecondary.hex,
        })
        .setOrigin(0.5);

      const statusText = this.scene.add
        .text(statusColX, centerY, '-', {
          ...CIRCUIT_TYPOGRAPHY.styles.truthTableCell,
          fontStyle: 'bold',
          color: CIRCUIT_COLORS.textMuted.hex,
        })
        .setOrigin(0.5);

      this.add([expectedCell, statusText]);
      this.rowVisuals.push({ bg: rowBg, accent, statusText });
    });
  }

  private updateHeaderStatus(result: ObjectiveResult): void {
    if (!this.statusBadgeBg || !this.statusBadgeText || !this.background) {
      return;
    }

    if (!result.ok) {
      this.statusBadgeBg
        .setFillStyle(CIRCUIT_COLORS.error.num, 0.2)
        .setStrokeStyle(1, CIRCUIT_COLORS.error.num);
      this.statusBadgeText
        .setText('INVALID')
        .setColor(CIRCUIT_COLORS.error.hex);
      this.background.setStrokeStyle(1.5, CIRCUIT_COLORS.error.num);
      return;
    }

    if (result.satisfied) {
      this.statusBadgeBg
        .setFillStyle(CIRCUIT_COLORS.success.num, 0.22)
        .setStrokeStyle(1, CIRCUIT_COLORS.success.num);
      this.statusBadgeText
        .setText('SOLVED')
        .setColor(CIRCUIT_COLORS.success.hex);
      this.background.setStrokeStyle(1.5, CIRCUIT_COLORS.success.num);
      return;
    }

    if (this.objective.type === ObjectiveType.TRUTH_TABLE) {
      const total = this.objective.rows.length;
      const passed = total - result.failedRows.length;
      this.statusBadgeBg
        .setFillStyle(CIRCUIT_COLORS.warning.num, 0.18)
        .setStrokeStyle(1, CIRCUIT_COLORS.warning.num);
      this.statusBadgeText
        .setText(`${passed}/${total}`)
        .setColor(CIRCUIT_COLORS.warning.hex);
    } else {
      this.statusBadgeBg
        .setFillStyle(CIRCUIT_COLORS.warning.num, 0.18)
        .setStrokeStyle(1, CIRCUIT_COLORS.warning.num);
      this.statusBadgeText
        .setText('MISMATCH')
        .setColor(CIRCUIT_COLORS.warning.hex);
    }
    this.background.setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);
  }

  private updateErrorBanner(result: ObjectiveResult): void {
    if (!this.errorBanner) return;
    if (result.ok) {
      this.errorBanner.setVisible(false).setText('');
      return;
    }
    const message = result.errors[0] ?? 'Invalid circuit';
    this.errorBanner.setText(message).setVisible(true);
  }

  private updateOutputStateView(
    objective: OutputStateObjective,
    result: ObjectiveResult,
  ): void {
    if (!this.currentValueBg || !this.currentValueText || !this.expectedValueText) {
      return;
    }

    if (!result.ok || this.currentOutput === null) {
      this.currentValueBg
        .setFillStyle(CIRCUIT_COLORS.surfaceMuted.num, 1)
        .setStrokeStyle(1.5, CIRCUIT_COLORS.error.num);
      this.currentValueText
        .setText('--')
        .setColor(CIRCUIT_COLORS.error.hex);
      return;
    }

    const matches = this.currentOutput === objective.expected;
    const borderColor = matches
      ? CIRCUIT_COLORS.success.num
      : CIRCUIT_COLORS.error.num;
    const textColor = matches
      ? CIRCUIT_COLORS.success.hex
      : CIRCUIT_COLORS.error.hex;

    this.currentValueBg
      .setFillStyle(borderColor, 0.18)
      .setStrokeStyle(1.5, borderColor);
    this.currentValueText
      .setText(this.currentOutput ? '1 (ON)' : '0 (OFF)')
      .setColor(textColor);
  }

  private updateTruthTableView(result: ObjectiveResult): void {
    if (!result.ok) {
      this.rowVisuals.forEach((row, index) => {
        row.bg.setFillStyle(
          index % 2 === 0
            ? CIRCUIT_COLORS.surfaceMuted.num
            : CIRCUIT_COLORS.surface.num,
          0.85,
        );
        row.accent.setFillStyle(CIRCUIT_COLORS.border.num, 1);
        row.statusText.setText('-').setColor(CIRCUIT_COLORS.textMuted.hex);
      });
      return;
    }

    const failedSet = new Set<number>(result.failedRows);
    this.rowVisuals.forEach((row, index) => {
      const failed = failedSet.has(index);
      if (failed) {
        row.bg.setFillStyle(CIRCUIT_COLORS.error.num, 0.18);
        row.accent.setFillStyle(CIRCUIT_COLORS.error.num, 1);
        row.statusText.setText('✗').setColor(CIRCUIT_COLORS.error.hex);
      } else {
        row.bg.setFillStyle(CIRCUIT_COLORS.success.num, 0.08);
        row.accent.setFillStyle(CIRCUIT_COLORS.success.num, 0.9);
        row.statusText.setText('✓').setColor(CIRCUIT_COLORS.success.hex);
      }
    });
  }
}
