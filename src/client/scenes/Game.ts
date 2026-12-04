import { GameObjects, Input, Scene } from 'phaser';
import { evaluateCircuit } from '../../engine/CircuitEvaluator';
import {
  addConnection,
  cloneInitialCircuit,
  removeConnection,
  setGateType,
  setInputValue,
} from '../../engine/modifications';
import { GateType } from '../../engine/types';
import type { Circuit, Connection, NodeId } from '../../engine/types';
import { generatePuzzle, getPuzzleById } from '../../puzzles/PuzzleRegistry';
import { checkObjective } from '../../puzzles/objective';
import { PuzzleType } from '../../puzzles/types';
import type { Puzzle } from '../../puzzles/types';
import { CircuitBoard } from '../circuit/CircuitBoard';
import type { PortRef } from '../circuit/CircuitBoard';
import { TruthTablePanel } from '../circuit/TruthTablePanel';
import { CIRCUIT_COLORS, CIRCUIT_TYPOGRAPHY } from '../circuit/theme';
import type { GameSceneData } from './MainMenu';

const TWO_INPUT_GATE_CYCLE: readonly GateType[] = [
  GateType.AND,
  GateType.OR,
  GateType.XOR,
];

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
    hint: 'Click logic gates to cycle their type and match the truth table',
    colorNum: CIRCUIT_COLORS.accentGate.num,
    colorHex: CIRCUIT_COLORS.accentGate.hex,
  },
  [PuzzleType.CONNECTION]: {
    label: 'CONNECTION',
    hint: 'Click a wire to remove it, or click two ports to connect them',
    colorNum: CIRCUIT_COLORS.accentConnection.num,
    colorHex: CIRCUIT_COLORS.accentConnection.hex,
  },
};

type HudButton = {
  readonly container: GameObjects.Container;
  readonly bg: GameObjects.Rectangle;
  readonly label: GameObjects.Text;
  setEnabled: (enabled: boolean) => void;
};

function createFallbackPuzzle(): Puzzle {
  const curated = getPuzzleById('gate-example');
  if (curated) return curated;
  const generated = generatePuzzle(PuzzleType.GATE, 20261204);
  if (generated.ok) return generated.puzzle;
  throw new Error('Failed to load fallback puzzle');
}

function nextGateInCycle(current: GateType): GateType {
  const idx = TWO_INPUT_GATE_CYCLE.indexOf(current);
  if (idx === -1) return GateType.AND;
  return TWO_INPUT_GATE_CYCLE[(idx + 1) % TWO_INPUT_GATE_CYCLE.length] ?? GateType.AND;
}

export class Game extends Scene {
  private puzzle!: Puzzle;
  private circuit!: Circuit;
  private undoStack: Circuit[] = [];
  private selectedPort: PortRef | null = null;
  private solved = false;

  private bgGraphics: GameObjects.Graphics | null = null;
  private hudContainer: GameObjects.Container | null = null;
  private board: CircuitBoard | null = null;
  private truthPanel: TruthTablePanel | null = null;

  private movesText: GameObjects.Text | null = null;
  private statusText: GameObjects.Text | null = null;
  private undoBtn: HudButton | null = null;
  private resetBtn: HudButton | null = null;
  private menuBtn: HudButton | null = null;

  private resizeHandler: (() => void) | null = null;
  private previewMoveHandler: ((pointer: Input.Pointer) => void) | null = null;

  constructor() {
    super('Game');
  }

  init(data?: GameSceneData): void {
    this.puzzle = data?.puzzle
      ? {
          ...data.puzzle,
          initialCircuit: cloneInitialCircuit(data.puzzle.initialCircuit),
        }
      : createFallbackPuzzle();

    this.circuit = cloneInitialCircuit(this.puzzle.initialCircuit);
    this.undoStack = [];
    this.selectedPort = null;
    this.solved = false;

    this.bgGraphics = null;
    this.hudContainer = null;
    this.board = null;
    this.truthPanel = null;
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
    this.buildTruthPanel();

    this.evaluateAndCheckWin(false);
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
      puzzleType: this.puzzle.type,
      callbacks: {
        onToggleInput: (nodeId, nextValue) => this.handleToggleInput(nodeId, nextValue),
        onCycleGate: (nodeId, currentType) => this.handleCycleGate(nodeId, currentType),
        onPortClick: (port) => this.handlePortClick(port),
        onWireClick: (connection) => this.handleWireClick(connection),
      },
    });
    this.add.existing(this.board);
  }

  private buildTruthPanel(): void {
    const labels = new Map<NodeId, string>();
    for (const node of this.circuit.nodes) {
      labels.set(node.id, node.label);
    }

    this.truthPanel = new TruthTablePanel(this, {
      objective: this.puzzle.objective,
      nodeLabels: labels,
    });
    this.add.existing(this.truthPanel);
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

  private handleCycleGate(nodeId: NodeId, currentType: GateType): void {
    if (this.solved || this.puzzle.type !== PuzzleType.GATE) return;
    const nextType = nextGateInCycle(currentType);
    const result = setGateType(this.circuit, nodeId, nextType);
    if (!result.ok) {
      this.setStatus(result.errors[0] ?? 'Unable to change gate', true);
      return;
    }
    this.commitMove(result.circuit, false);
  }

  private handleWireClick(connection: Connection): void {
    if (this.solved || this.puzzle.type !== PuzzleType.CONNECTION) return;
    const result = removeConnection(this.circuit, connection.id);
    if (!result.ok) {
      this.setStatus(result.errors[0] ?? 'Unable to remove wire', true);
      return;
    }
    this.clearPortSelection();
    this.commitMove(result.circuit, true);
  }

  private handlePortClick(port: PortRef): void {
    if (this.solved || this.puzzle.type !== PuzzleType.CONNECTION) return;

    if (!this.selectedPort) {
      this.selectedPort = port;
      this.board?.setSelectedPort(port);
      const targetDir = port.direction === 'OUTPUT' ? 'input' : 'output';
      this.setStatus(`Select a target ${targetDir} port to connect`, false);
      return;
    }

    if (
      this.selectedPort.nodeId === port.nodeId &&
      this.selectedPort.direction === port.direction &&
      this.selectedPort.portIndex === port.portIndex
    ) {
      this.clearPortSelection();
      this.setStatus('', false);
      return;
    }

    if (this.selectedPort.direction === port.direction) {
      this.selectedPort = port;
      this.board?.setSelectedPort(port);
      this.board?.setPreviewWire(null, null);
      return;
    }

    const fromNodeId =
      this.selectedPort.direction === 'OUTPUT'
        ? this.selectedPort.nodeId
        : port.nodeId;
    const toNodeId =
      this.selectedPort.direction === 'INPUT'
        ? this.selectedPort.nodeId
        : port.nodeId;
    const toPort =
      this.selectedPort.direction === 'INPUT'
        ? this.selectedPort.portIndex
        : port.portIndex;

    let workingCircuit = this.circuit;
    const existing = workingCircuit.connections.find(
      (c) => c.to === toNodeId && c.toPort === toPort,
    );
    if (existing) {
      const removed = removeConnection(workingCircuit, existing.id);
      if (!removed.ok) {
        this.clearPortSelection();
        this.setStatus(removed.errors[0] ?? 'Unable to replace connection', true);
        return;
      }
      workingCircuit = removed.circuit;
    }

    const added = addConnection(workingCircuit, fromNodeId, toNodeId, toPort);
    this.clearPortSelection();

    if (!added.ok) {
      this.setStatus(added.errors[0] ?? 'Invalid connection', true);
      return;
    }

    this.commitMove(added.circuit, true);
  }

  private commitMove(nextCircuit: Circuit, topologyChanged: boolean): void {
    this.undoStack.push(this.circuit);
    this.circuit = nextCircuit;
    this.setStatus('', false);

    if (topologyChanged) {
      this.board?.setCircuit(this.circuit);
      this.refreshLayout();
    } else {
      this.board?.updateSignals(this.circuit);
    }

    this.refreshControlStates();
    this.evaluateAndCheckWin(true);
  }

  private handleUndo(): void {
    if (this.solved || this.undoStack.length === 0) return;
    const previous = this.undoStack.pop();
    if (!previous) return;

    this.circuit = previous;
    this.clearPortSelection();
    this.setStatus('', false);
    this.board?.setCircuit(this.circuit);
    this.refreshLayout();
    this.refreshControlStates();
    this.evaluateAndCheckWin(false);
  }

  private handleReset(): void {
    if (this.solved) return;
    this.circuit = cloneInitialCircuit(this.puzzle.initialCircuit);
    this.undoStack = [];
    this.clearPortSelection();
    this.setStatus('Circuit reset', false);
    this.board?.setCircuit(this.circuit);
    this.refreshLayout();
    this.refreshControlStates();
    this.evaluateAndCheckWin(false);
  }

  private clearPortSelection(): void {
    this.selectedPort = null;
    this.board?.setSelectedPort(null);
    this.board?.setPreviewWire(null, null);
  }

  private refreshControlStates(): void {
    this.movesText?.setText(`Moves: ${this.undoStack.length}`);
    const hasMoves = this.undoStack.length > 0 && !this.solved;
    this.undoBtn?.setEnabled(hasMoves);
    this.resetBtn?.setEnabled(hasMoves);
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
    const evalResult = evaluateCircuit(this.circuit);
    const currentOutput = evalResult.ok
      ? (evalResult.values.get(this.puzzle.objective.outputId) ?? null)
      : null;

    const objectiveResult = checkObjective(this.circuit, this.puzzle.objective);
    this.truthPanel?.updateState(objectiveResult, currentOutput);

    if (allowWinTransition && objectiveResult.ok && objectiveResult.satisfied && !this.solved) {
      this.solved = true;
      this.refreshControlStates();
      this.statusText
        ?.setText('Puzzle solved!')
        .setColor(CIRCUIT_COLORS.success.hex);

      this.time.delayedCall(500, () => {
        this.scene.start('GameOver', {
          puzzle: this.puzzle,
          puzzleType: this.puzzle.type,
          moves: this.undoStack.length,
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

    // Position TruthTablePanel on the right
    let panelReserveWidth = 0;
    if (this.truthPanel) {
      const panelSize = this.truthPanel.getPanelSize();
      const maxPanelHeight = Math.max(120, height - topHudHeight - bottomPad);
      const panelScale = Math.min(1, maxPanelHeight / panelSize.height);
      this.truthPanel.setScale(panelScale);

      const scaledW = panelSize.width * panelScale;
      const scaledH = panelSize.height * panelScale;
      const panelX = width - rightPad - scaledW;
      const panelY = topHudHeight + Math.max(0, (maxPanelHeight - scaledH) / 2);
      this.truthPanel.setPosition(panelX, panelY);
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
