import { GameObjects, Input, Scene } from 'phaser';
import { evaluateCircuit } from '../../engine/CircuitEvaluator';
import type { EvaluationResult } from '../../engine/CircuitEvaluator';
import {
  cloneInitialCircuit,
  cycleGateType,
  replaceConnectionSource,
  setInputValue,
} from '../../engine/modifications';
import type { Circuit, Connection, NodeId } from '../../engine/types';
import { getFixturePuzzle } from '../../puzzles/PuzzleRegistry';
import { checkObjective } from '../../puzzles/objective';
import { PuzzleType } from '../../puzzles/types';
import type { Puzzle } from '../../puzzles/types';
import { validatePuzzle } from '../../puzzles/validatePuzzle';
import { CircuitBoard } from '../circuit/CircuitBoard';
import type { PortRef } from '../circuit/CircuitBoard';
import { ObjectivePanel } from '../circuit/ObjectivePanel';
import {
  clearCompletion,
  loadCompletion,
  saveCompletion,
} from '../persistence/completionStorage';
import { CIRCUIT_COLORS, CIRCUIT_TYPOGRAPHY } from '../circuit/theme';
import type { GameSceneData } from './MainMenu';

const MECHANIC_INFO: Record<
  PuzzleType,
  { readonly label: string; readonly hint: string; readonly colorNum: number; readonly colorHex: string }
> = {
  [PuzzleType.SWITCH]: {
    label: 'SWITCH',
    hint: 'Click input switches to match the target output',
    colorNum: CIRCUIT_COLORS.accentSwitch.num,
    colorHex: CIRCUIT_COLORS.accentSwitch.hex,
  },
  [PuzzleType.GATE]: {
    label: 'GATE',
    hint: 'Click logic gates to cycle their type and match the target output',
    colorNum: CIRCUIT_COLORS.accentGate.num,
    colorHex: CIRCUIT_COLORS.accentGate.hex,
  },
  [PuzzleType.CONNECTION]: {
    label: 'CONNECTION',
    hint: 'Select a wire; click an output to change its source. Click wire again to deselect.',
    colorNum: CIRCUIT_COLORS.accentGate.num,
    colorHex: CIRCUIT_COLORS.accentGate.hex,
  },
};

type HudButton = {
  readonly container: GameObjects.Container;
  readonly bg: GameObjects.Rectangle;
  readonly label: GameObjects.Text;
  setEnabled: (enabled: boolean) => void;
};

function createFallbackPuzzle(): Puzzle {
  const fixture = getFixturePuzzle(PuzzleType.GATE);
  if (fixture) return fixture;
  throw new Error('Failed to load fallback puzzle');
}

export class Game extends Scene {
  private puzzle!: Puzzle;
  private circuit!: Circuit;
  private evaluation!: EvaluationResult;
  private undoStack: Circuit[] = [];
  private selectedPort: PortRef | null = null;
  private selectedWireId: string | null = null;
  private solved = false;
  private displayedMoves = 0;

  private bgGraphics: GameObjects.Graphics | null = null;
  private hudContainer: GameObjects.Container | null = null;
  private board: CircuitBoard | null = null;
  private objectivePanel: ObjectivePanel | null = null;

  private movesText: GameObjects.Text | null = null;
  private statusText: GameObjects.Text | null = null;
  private undoBtn: HudButton | null = null;
  private resetBtn: HudButton | null = null;
  private menuBtn: HudButton | null = null;

  private isDaily: boolean = false;
  private dateKey: string | null = null;

  private resizeHandler: (() => void) | null = null;
  private previewMoveHandler: ((pointer: Input.Pointer) => void) | null = null;

  constructor() {
    super('Game');
  }

  init(data?: GameSceneData): void {
    const puzzle = data?.puzzle ?? createFallbackPuzzle();
    const validation = validatePuzzle(puzzle);
    if (!validation.valid) {
      throw new Error(`Invalid puzzle "${puzzle.id}": ${validation.errors.join('; ')}`);
    }

    this.puzzle = {
      ...puzzle,
      initialCircuit: cloneInitialCircuit(puzzle.initialCircuit),
    };

    this.isDaily = data?.isDaily ?? false;
    this.dateKey = data?.dateKey ?? null;

    const completion = loadCompletion(this.puzzle);
    this.circuit = completion
      ? structuredClone(completion.circuit)
      : cloneInitialCircuit(this.puzzle.initialCircuit);
    this.evaluation = evaluateCircuit(this.circuit);
    this.undoStack = [];
    this.selectedPort = null;
    this.selectedWireId = null;
    this.solved = completion !== null;
    this.displayedMoves = completion?.moves ?? 0;

    this.bgGraphics = null;
    this.hudContainer = null;
    this.board = null;
    this.objectivePanel = null;
    this.movesText = null;
    this.statusText = null;
    this.undoBtn = null;
    this.resetBtn = null;
    this.menuBtn = null;
    this.resizeHandler = null;
    this.previewMoveHandler = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(CIRCUIT_COLORS.background.hex);

    this.bgGraphics = this.add.graphics();
    this.buildHud();
    this.buildBoard();
    this.buildObjectivePanel();

    this.evaluateAndCheckWin(false);
    if (this.solved) {
      this.setStatus('Puzzle solved!', false);
    }
    this.refreshControlStates();
    this.refreshLayout();

    this.resizeHandler = () => this.refreshLayout();
    this.scale.on('resize', this.resizeHandler);

    this.previewMoveHandler = (pointer: Input.Pointer) => {
      if (!this.board || !this.selectedPort || this.solved) return;
      const localX = (pointer.worldX - this.board.x) / this.board.scaleX;
      const localY = (pointer.worldY - this.board.y) / this.board.scaleY;
      this.board.setPreviewWire(this.selectedPort.point, { x: localX, y: localY }, true);
    };
    this.input.on('pointermove', this.previewMoveHandler);

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      if (this.previewMoveHandler) {
        this.input.off('pointermove', this.previewMoveHandler);
        this.previewMoveHandler = null;
      }
    });
  }

  private buildHud(): void {
    const hud = this.add.container(0, 0);
    const meta = MECHANIC_INFO[this.puzzle.type];

    const badgeBg = this.add
      .rectangle(24, 28, 108, 24, meta.colorNum, 0.16)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1.5, meta.colorNum);

    const badgeText = this.add
      .text(78, 28, meta.label, {
        ...CIRCUIT_TYPOGRAPHY.styles.hudBadge,
        color: meta.colorHex,
      })
      .setOrigin(0.5);

    const titleText = this.add
      .text(146, 28, this.puzzle.id, {
        ...CIRCUIT_TYPOGRAPHY.styles.nodeLabel,
        color: CIRCUIT_COLORS.textPrimary.hex,
      })
      .setOrigin(0, 0.5);

    const hintText = this.add
      .text(24, 54, meta.hint, {
        ...CIRCUIT_TYPOGRAPHY.styles.hudSubtitle,
      })
      .setOrigin(0, 0.5);

    this.movesText = this.add
      .text(0, 28, 'Moves: 0', {
        ...CIRCUIT_TYPOGRAPHY.styles.nodeLabel,
        color: CIRCUIT_COLORS.textSecondary.hex,
      })
      .setOrigin(1, 0.5);

    this.undoBtn = this.createHudButton('Undo', () => this.handleUndo());
    this.resetBtn = this.createHudButton('Reset', () => this.handleReset());
    this.menuBtn = this.createHudButton('Menu', () => {
      this.scene.start('MainMenu');
    });

    this.statusText = this.add
      .text(24, 0, '', {
        ...CIRCUIT_TYPOGRAPHY.styles.hudSubtitle,
        color: CIRCUIT_COLORS.textMuted.hex,
      })
      .setOrigin(0, 1);

    hud.add([
      badgeBg,
      badgeText,
      titleText,
      hintText,
      this.movesText,
      this.undoBtn.container,
      this.resetBtn.container,
      this.menuBtn.container,
      this.statusText,
    ]);

    this.hudContainer = hud;
  }

  private createHudButton(labelText: string, onClick: () => void): HudButton {
    const width = 76;
    const height = 30;
    const container = this.add.container(0, 0);

    const bg = this.add
      .rectangle(0, 0, width, height, CIRCUIT_COLORS.surface.num, 0.95)
      .setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(0, 0, labelText, {
        ...CIRCUIT_TYPOGRAPHY.styles.button,
      })
      .setOrigin(0.5);

    let isEnabled = true;

    bg.on('pointerover', () => {
      if (!isEnabled) return;
      bg.setFillStyle(CIRCUIT_COLORS.surfaceHover.num, 1);
      bg.setStrokeStyle(1.5, CIRCUIT_COLORS.accentGate.num);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(CIRCUIT_COLORS.surface.num, isEnabled ? 0.95 : 0.45);
      bg.setStrokeStyle(1.5, CIRCUIT_COLORS.borderStrong.num);
    });
    bg.on('pointerdown', () => {
      if (!isEnabled) return;
      onClick();
    });

    container.add([bg, label]);

    const setEnabled = (enabled: boolean): void => {
      isEnabled = enabled;
      bg.setAlpha(enabled ? 1 : 0.45);
      label.setAlpha(enabled ? 1 : 0.45);
      if (enabled) {
        bg.setInteractive({ useHandCursor: true });
      } else {
        bg.disableInteractive();
      }
    };

    return { container, bg, label, setEnabled };
  }

  private buildBoard(): void {
    this.board = new CircuitBoard(this, {
      circuit: this.circuit,
      evaluation: this.evaluation,
      puzzleType: this.puzzle.type,
      callbacks: {
        onToggleInput: (nodeId, nextValue) => this.handleToggleInput(nodeId, nextValue),
        onCycleGate: (nodeId) => this.handleCycleGate(nodeId),
        onPortClick: (port) => this.handlePortClick(port),
        onWireClick: (connection) => this.handleWireClick(connection),
      },
    });
    this.add.existing(this.board);
  }

  private buildObjectivePanel(): void {
    this.objectivePanel = new ObjectivePanel(this, {
      objective: this.puzzle.objective,
      outputLabel:
        this.circuit.nodes.find((node) => node.id === this.puzzle.objective.outputId)?.label ??
        this.puzzle.objective.outputId,
    });
    this.add.existing(this.objectivePanel);
  }

  private handleToggleInput(nodeId: NodeId, nextValue: boolean): void {
    if (this.solved || this.puzzle.type !== PuzzleType.SWITCH) return;
    const result = setInputValue(this.circuit, nodeId, nextValue);
    if (!result.ok) {
      this.setStatus(result.errors[0] ?? 'Unable to toggle input', true);
      return;
    }
    this.commitMove(result.circuit, false);
  }

  private handleCycleGate(nodeId: NodeId): void {
    if (this.solved || this.puzzle.type !== PuzzleType.GATE) return;
    const result = cycleGateType(this.circuit, nodeId);
    if (!result.ok) {
      this.setStatus(result.errors[0] ?? 'Unable to change gate', true);
      return;
    }
    this.commitMove(result.circuit, false);
  }

  private handleWireClick(connection: Connection): void {
    if (this.solved || this.puzzle.type !== PuzzleType.CONNECTION) return;

    if (this.selectedWireId === connection.id) {
      this.clearPortSelection();
      this.setStatus('Deselected.', false);
      return;
    }

    this.clearPortSelection();
    this.selectedWireId = connection.id;
    this.setStatus('Selected wire. Click an output port to change its source.', false);
  }

  private handlePortClick(port: PortRef): void {
    if (this.solved || this.puzzle.type !== PuzzleType.CONNECTION) return;

    if (this.selectedWireId) {
      const connection = this.circuit.connections.find(
        (candidate) => candidate.id === this.selectedWireId,
      );
      if (!connection) {
        this.clearPortSelection();
        this.setStatus('Selected connection no longer exists', true);
        return;
      }

      if (port.direction !== 'OUTPUT') {
        this.setStatus('Select an output port to change the wire source.', true);
        return;
      }

      const updated = replaceConnectionSource(this.circuit, connection.id, port.nodeId);
      if (!updated.ok) {
        this.setStatus(updated.errors[0] ?? 'Invalid connection', true);
        return;
      }
      this.clearPortSelection();
      this.commitMove(updated.circuit, true);
      this.setStatus('Connection source updated.', false);
      return;
    }

    // No wire selected - do nothing for CONNECTION puzzles
    this.setStatus('Select a wire first to change its source.', true);
  }

  private commitMove(nextCircuit: Circuit, topologyChanged: boolean): void {
    this.undoStack.push(this.circuit);
    this.displayedMoves = this.undoStack.length;
    this.circuit = nextCircuit;
    this.setStatus('', false);
    this.refreshCircuitState(topologyChanged, true);
  }

  private handleUndo(): void {
    if (this.solved || this.undoStack.length === 0) return;
    const previous = this.undoStack.pop();
    if (!previous) return;

    this.circuit = previous;
    this.displayedMoves = this.undoStack.length;
    this.clearPortSelection();
    this.setStatus('', false);
    this.refreshCircuitState(true, false);
  }

  private handleReset(): void {
    clearCompletion(this.puzzle.id);
    this.solved = false;
    this.circuit = cloneInitialCircuit(this.puzzle.initialCircuit);
    this.undoStack = [];
    this.displayedMoves = 0;
    this.clearPortSelection();
    this.setStatus('Circuit reset', false);
    this.refreshCircuitState(true, false);
  }

  private refreshCircuitState(rebuildBoard: boolean, allowWinTransition: boolean): void {
    this.evaluation = evaluateCircuit(this.circuit);
    if (rebuildBoard) {
      this.board?.setCircuit(this.circuit, this.evaluation);
      this.refreshLayout();
    } else {
      this.board?.updateSignals(this.circuit, this.evaluation);
    }
    this.refreshControlStates();
    this.evaluateAndCheckWin(allowWinTransition);
  }

  private clearPortSelection(): void {
    this.selectedPort = null;
    this.selectedWireId = null;
    this.board?.setSelectedPort(null);
    this.board?.setPreviewWire(null, null);
  }

  private refreshControlStates(): void {
    this.movesText?.setText(`Moves: ${this.displayedMoves}`);
    const hasMoves = this.undoStack.length > 0 && !this.solved;
    this.undoBtn?.setEnabled(hasMoves);
    this.resetBtn?.setEnabled(hasMoves || this.solved);
  }

  private setStatus(message: string, isError: boolean): void {
    if (!this.statusText) return;
    this.statusText
      .setText(message)
      .setColor(
        isError ? CIRCUIT_COLORS.error.hex : CIRCUIT_COLORS.textMuted.hex,
      );
  }

  private evaluateAndCheckWin(allowWinTransition: boolean): void {
    const currentOutput = this.evaluation.ok
      ? (this.evaluation.values.get(this.puzzle.objective.outputId) ?? null)
      : null;

    const objectiveResult = checkObjective(
      this.circuit,
      this.puzzle.objective,
    );
    this.objectivePanel?.updateState(objectiveResult, currentOutput);

    if (allowWinTransition && objectiveResult.ok && objectiveResult.satisfied && !this.solved) {
      this.solved = true;
      this.displayedMoves = this.undoStack.length;
      saveCompletion(this.puzzle, this.circuit, this.displayedMoves);
      this.refreshControlStates();
      this.statusText
        ?.setText('Puzzle solved!')
        .setColor(CIRCUIT_COLORS.success.hex);

      this.time.delayedCall(500, () => {
        this.scene.start('GameOver', {
          puzzle: this.puzzle,
          puzzleType: this.puzzle.type,
          moves: this.displayedMoves,
          isDaily: this.isDaily,
          dateKey: this.dateKey,
          completedAt: Date.now(),
        });
      });
    }
  }

  private refreshLayout(): void {
    const width = this.scale.width;
    const height = this.scale.height;

    this.cameras.resize(width, height);
    this.drawBackgroundGrid(width, height);

    const rightPad = 24;
    const topHudHeight = 78;
    const bottomPad = 36;

    // Position HUD controls on the top right
    if (this.hudContainer) {
      const btnY = 28;
      const menuX = width - rightPad - 38;
      const resetX = menuX - 86;
      const undoX = resetX - 86;

      this.undoBtn?.container.setPosition(undoX, btnY);
      this.resetBtn?.container.setPosition(resetX, btnY);
      this.menuBtn?.container.setPosition(menuX, btnY);

      this.movesText?.setPosition(undoX - 56, btnY);
      this.statusText?.setPosition(24, height - 12);
    }

    // Position the objective panel on the right
    let panelReserveWidth = 0;
    if (this.objectivePanel) {
      const panelSize = this.objectivePanel.getPanelSize();
      const maxPanelHeight = Math.max(120, height - topHudHeight - bottomPad);
      const panelScale = Math.min(1, maxPanelHeight / panelSize.height);
      this.objectivePanel.setScale(panelScale);

      const scaledW = panelSize.width * panelScale;
      const scaledH = panelSize.height * panelScale;
      const panelX = width - rightPad - scaledW;
      const panelY = topHudHeight + Math.max(0, (maxPanelHeight - scaledH) / 2);
      this.objectivePanel.setPosition(panelX, panelY);
      panelReserveWidth = scaledW + rightPad + 20;
    }

    // Fit and center CircuitBoard in the remaining play area
    if (this.board) {
      const playLeft = 20;
      const playWidth = Math.max(200, width - panelReserveWidth - playLeft);
      const playHeight = Math.max(180, height - topHudHeight - bottomPad);

      const bounds = this.board.getLayout().bounds;
      const scaleX = bounds.width > 0 ? playWidth / bounds.width : 1;
      const scaleY = bounds.height > 0 ? playHeight / bounds.height : 1;
      const boardScale = Math.min(1.15, scaleX, scaleY);

      this.board.setScale(boardScale);
      const centerX = playLeft + playWidth / 2;
      const centerY = topHudHeight + playHeight / 2;
      const boundsCenterX = (bounds.minX + bounds.maxX) / 2;
      const boundsCenterY = (bounds.minY + bounds.maxY) / 2;

      this.board.setPosition(
        centerX - boundsCenterX * boardScale,
        centerY - boundsCenterY * boardScale,
      );
    }
  }

  private drawBackgroundGrid(width: number, height: number): void {
    if (!this.bgGraphics) return;
    this.bgGraphics.clear();
    this.bgGraphics.fillStyle(CIRCUIT_COLORS.background.num, 1);
    this.bgGraphics.fillRect(0, 0, width, height);

    this.bgGraphics.fillStyle(CIRCUIT_COLORS.gridDot.num, 0.7);
    const spacing = 28;
    for (let x = spacing; x < width; x += spacing) {
      for (let y = spacing; y < height; y += spacing) {
        this.bgGraphics.fillCircle(x, y, 1);
      }
    }

    this.bgGraphics.lineStyle(1, CIRCUIT_COLORS.border.num, 0.9);
    this.bgGraphics.lineBetween(0, 72, width, 72);
  }
}
