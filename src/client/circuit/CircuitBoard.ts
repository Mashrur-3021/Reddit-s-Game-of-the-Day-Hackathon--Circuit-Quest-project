import { GameObjects, Geom, Input, Scene } from 'phaser';
import type { EvaluationResult } from '../../engine/CircuitEvaluator';
import { getGateInputCount } from '../../engine/GraphUtils';
import type {
  Circuit,
  CircuitNode,
  Connection,
  GateNode,
  GateType,
  InputNode,
  NodeId,
  OutputNode,
} from '../../engine/types';
import { PuzzleType } from '../../puzzles/types';
import { layoutCircuit } from './layout';
import type {
  CircuitLayout,
  ConnectionLayout,
  LayoutOptions,
  NodeLayout,
  Point,
} from './layout';
import {
  CIRCUIT_COLORS,
  CIRCUIT_SIZING,
  CIRCUIT_TYPOGRAPHY,
  GATE_TYPE_COLORS,
} from './theme';

export type PortRef = {
  readonly nodeId: NodeId;
  readonly direction: 'INPUT' | 'OUTPUT';
  readonly portIndex: number;
  readonly point: Point;
};

export type CircuitBoardCallbacks = {
  readonly onToggleInput?: (nodeId: NodeId, nextValue: boolean) => void;
  readonly onCycleGate?: (nodeId: NodeId, currentGateType: GateType) => void;
  readonly onPortClick?: (port: PortRef) => void;
  readonly onWireClick?: (connection: Connection) => void;
};

export type CircuitBoardConfig = {
  readonly x?: number;
  readonly y?: number;
  readonly circuit: Circuit;
  readonly puzzleType?: PuzzleType;
  readonly evaluation: EvaluationResult;
  readonly layoutOptions?: LayoutOptions;
  readonly callbacks?: CircuitBoardCallbacks;
};

type NodeVisual = {
  readonly layout: NodeLayout;
  readonly bg: GameObjects.Rectangle;
  readonly labelText: GameObjects.Text;
  readonly primaryText: GameObjects.Text;
  readonly signalText: GameObjects.Text | null;
  readonly statusDot: GameObjects.Arc | null;
};

type PortVisual = {
  readonly ref: PortRef;
  readonly circle: GameObjects.Arc;
};

function distanceToSegmentSquared(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return px * px + py * py;
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq),
  );
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const distX = p.x - projX;
  const distY = p.y - projY;
  return distX * distX + distY * distY;
}

function isPointNearPolyline(
  point: Point,
  polyline: readonly Point[],
  threshold: number,
): boolean {
  const thresholdSq = threshold * threshold;
  for (let i = 0; i < polyline.length - 1; i += 1) {
    const a = polyline[i];
    const b = polyline[i + 1];
    if (!a || !b) continue;
    if (distanceToSegmentSquared(point, a, b) <= thresholdSq) {
      return true;
    }
  }
  return false;
}

export class CircuitBoard extends GameObjects.Container {
  private circuit: Circuit;
  private puzzleType: PuzzleType | null;
  private evaluation: EvaluationResult;
  private layoutOptions: LayoutOptions | undefined;
  private callbacks: CircuitBoardCallbacks;
  private layout: CircuitLayout;

  private wireGraphics: GameObjects.Graphics;
  private nodeLayer: GameObjects.Container;
  private portLayer: GameObjects.Container;
  private overlayGraphics: GameObjects.Graphics;

  private nodeVisuals = new Map<NodeId, NodeVisual>();
  private portVisuals: PortVisual[] = [];

  private selectedPort: PortRef | null = null;
  private hoveredConnectionId: string | null = null;
  private previewWire: {
    readonly from: Point;
    readonly to: Point;
    readonly isValid: boolean;
  } | null = null;

  constructor(scene: Scene, config: CircuitBoardConfig) {
    super(scene, config.x ?? 0, config.y ?? 0);
    this.circuit = config.circuit;
    this.puzzleType = config.puzzleType ?? null;
    this.evaluation = config.evaluation;
    this.layoutOptions = config.layoutOptions;
    this.callbacks = config.callbacks ?? {};

    this.wireGraphics = scene.add.graphics();
    this.nodeLayer = scene.add.container(0, 0);
    this.portLayer = scene.add.container(0, 0);
    this.overlayGraphics = scene.add.graphics();

    this.add([
      this.wireGraphics,
      this.nodeLayer,
      this.portLayer,
      this.overlayGraphics,
    ]);

    this.layout = layoutCircuit(this.circuit, this.layoutOptions);
    this.rebuildBoard();
    this.setupWireInteraction();
  }

  getLayout(): CircuitLayout {
    return this.layout;
  }

  setCircuit(circuit: Circuit, evaluation: EvaluationResult): void {
    this.circuit = circuit;
    this.evaluation = evaluation;
    this.layout = layoutCircuit(this.circuit, this.layoutOptions);
    this.rebuildBoard();
  }

  updateSignals(circuit: Circuit, evaluation: EvaluationResult): void {
    this.circuit = circuit;
    this.evaluation = evaluation;

    for (const node of circuit.nodes) {
      const visual = this.nodeVisuals.get(node.id);
      if (visual) {
        this.applyNodeSignalStyle(node, visual);
      }
    }

    this.refreshPortStyles();
    this.drawWires();
  }

  setSelectedPort(port: PortRef | null): void {
    this.selectedPort = port;
    this.refreshPortStyles();
  }

  setHoveredConnection(connectionId: string | null): void {
    if (this.hoveredConnectionId === connectionId) return;
    this.hoveredConnectionId = connectionId;
    this.drawWires();
  }

  setPreviewWire(
    from: Point | null,
    to: Point | null,
    isValid: boolean = true,
  ): void {
    if (!from || !to) {
      this.previewWire = null;
    } else {
      this.previewWire = { from, to, isValid };
    }
    this.drawOverlay();
  }

  private getSignalValue(nodeId: NodeId): boolean | undefined {
    return this.evaluation.ok
      ? this.evaluation.values.get(nodeId)
      : undefined;
  }

  private rebuildBoard(): void {
    this.nodeLayer.removeAll(true);
    this.portLayer.removeAll(true);
    this.nodeVisuals.clear();
    this.portVisuals = [];

    for (const nodeLayout of this.layout.nodeList) {
      this.buildNodeVisual(nodeLayout);
      this.buildPortVisuals(nodeLayout);
    }

    this.refreshPortStyles();
    this.drawWires();
    this.drawOverlay();
  }

  private buildNodeVisual(nodeLayout: NodeLayout): void {
    const { node, x, y, width, height } = nodeLayout;

    const bg = this.scene.add
      .rectangle(x, y, width, height, CIRCUIT_COLORS.surface.num, 1)
      .setStrokeStyle(
        CIRCUIT_SIZING.node.strokeWidth,
        CIRCUIT_COLORS.borderStrong.num,
      );

    let labelText: GameObjects.Text;
    let primaryText: GameObjects.Text;
    let signalText: GameObjects.Text | null = null;
    let statusDot: GameObjects.Arc | null = null;

    if (node.kind === 'INPUT') {
      labelText = this.scene.add
        .text(x, y - 12, `INPUT: ${node.label}`, {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeLabel,
        })
        .setOrigin(0.5);

      primaryText = this.scene.add
        .text(x, y + 10, node.value ? 'TRUE' : 'FALSE', {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
        })
        .setOrigin(0.5);

      this.nodeLayer.add([bg, labelText, primaryText]);
      this.bindInputInteraction(node, bg);
    } else if (node.kind === 'GATE') {
      labelText = this.scene.add
        .text(x, y - height / 2 + 12, node.label, {
          ...CIRCUIT_TYPOGRAPHY.styles.portLabel,
        })
        .setOrigin(0.5);

      primaryText = this.scene.add
        .text(x, y - 2, node.gateType, {
          ...CIRCUIT_TYPOGRAPHY.styles.gateSymbol,
        })
        .setOrigin(0.5);

      signalText = this.scene.add
        .text(x, y + height / 2 - 8, 'UNKNOWN', {
          ...CIRCUIT_TYPOGRAPHY.styles.portLabel,
        })
        .setOrigin(0.5);
      statusDot = this.scene.add.circle(
        x + width / 2 - 11,
        y - height / 2 + 11,
        4,
        CIRCUIT_COLORS.signalUnresolved.num,
      );

      this.nodeLayer.add([bg, labelText, primaryText, signalText, statusDot]);
      this.bindGateInteraction(node, bg);
    } else {
      labelText = this.scene.add
        .text(x, y - 15, `OUTPUT: ${node.label}`, {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeLabel,
        })
        .setOrigin(0.5);

      primaryText = this.scene.add
        .text(x, y + 12, 'UNKNOWN', {
          ...CIRCUIT_TYPOGRAPHY.styles.nodeValue,
        })
        .setOrigin(0.5);

      this.nodeLayer.add([bg, labelText, primaryText]);
    }

    const visual: NodeVisual = {
      layout: nodeLayout,
      bg,
      labelText,
      primaryText,
      signalText,
      statusDot,
    };

    this.nodeVisuals.set(node.id, visual);
    this.applyNodeSignalStyle(node, visual);
  }

  private applyNodeSignalStyle(node: CircuitNode, visual: NodeVisual): void {
    const signal = this.getSignalValue(node.id);

    if (node.kind === 'INPUT') {
      this.applyInputStyle(node, visual);
      return;
    }

    if (node.kind === 'GATE') {
      this.applyGateStyle(node, visual, signal);
      return;
    }

    this.applyOutputStyle(node, visual, signal);
  }

  private applyInputStyle(node: InputNode, visual: NodeVisual): void {
    const active = node.value;
    visual.bg
      .setFillStyle(
        active
          ? CIRCUIT_COLORS.inputActive.num
          : CIRCUIT_COLORS.inputInactive.num,
        active ? 0.22 : 0.75,
      )
      .setStrokeStyle(
        active
          ? CIRCUIT_SIZING.node.strokeWidthActive
          : CIRCUIT_SIZING.node.strokeWidth,
        active
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.borderStrong.num,
      );
    visual.primaryText
      .setText(active ? 'TRUE' : 'FALSE')
      .setColor(
        active
          ? CIRCUIT_COLORS.signalHigh.hex
          : CIRCUIT_COLORS.textMuted.hex,
      );
  }

  private applyGateStyle(
    node: GateNode,
    visual: NodeVisual,
    signal: boolean | undefined,
  ): void {
    const gateColor = GATE_TYPE_COLORS[node.gateType];
    const isEditableGate =
      this.puzzleType === PuzzleType.GATE &&
      getGateInputCount(node.gateType) > 1;
    const strokeColor =
      signal === true
        ? CIRCUIT_COLORS.signalHigh.num
        : isEditableGate
          ? CIRCUIT_COLORS.gateEditableStroke.num
          : gateColor.num;

    visual.bg
      .setFillStyle(CIRCUIT_COLORS.gateFill.num, 1)
      .setStrokeStyle(
        signal === true
          ? CIRCUIT_SIZING.node.strokeWidthActive
          : CIRCUIT_SIZING.node.strokeWidth,
        strokeColor,
      );

    visual.primaryText.setText(node.gateType).setColor(gateColor.hex);
    visual.signalText
      ?.setText(signal === undefined ? 'UNKNOWN' : signal ? 'TRUE' : 'FALSE')
      .setColor(
        signal === true
          ? CIRCUIT_COLORS.signalHigh.hex
          : signal === false
            ? CIRCUIT_COLORS.textSecondary.hex
            : CIRCUIT_COLORS.textMuted.hex,
      );

    if (visual.statusDot) {
      const dotColor =
        signal === true
          ? CIRCUIT_COLORS.signalHigh.num
          : signal === false
            ? CIRCUIT_COLORS.signalLow.num
            : CIRCUIT_COLORS.signalUnresolved.num;
      visual.statusDot.setFillStyle(dotColor, 1);
    }
  }

  private applyOutputStyle(
    _node: OutputNode,
    visual: NodeVisual,
    signal: boolean | undefined,
  ): void {
    if (signal === undefined) {
      visual.bg
        .setFillStyle(CIRCUIT_COLORS.outputInactive.num, 0.9)
        .setStrokeStyle(
          CIRCUIT_SIZING.node.strokeWidth,
          CIRCUIT_COLORS.error.num,
        );
      visual.primaryText.setText('UNKNOWN').setColor(CIRCUIT_COLORS.error.hex);
      return;
    }

    visual.bg
      .setFillStyle(
        signal
          ? CIRCUIT_COLORS.outputActive.num
          : CIRCUIT_COLORS.outputInactive.num,
        signal ? 0.24 : 0.9,
      )
      .setStrokeStyle(
        signal
          ? CIRCUIT_SIZING.node.strokeWidthActive
          : CIRCUIT_SIZING.node.strokeWidth,
        signal
          ? CIRCUIT_COLORS.signalHigh.num
          : CIRCUIT_COLORS.borderStrong.num,
      );

    visual.primaryText
      .setText(signal ? 'TRUE' : 'FALSE')
      .setColor(
        signal
          ? CIRCUIT_COLORS.signalHigh.hex
          : CIRCUIT_COLORS.textSecondary.hex,
      );
  }

  private bindInputInteraction(
    node: InputNode,
    bg: GameObjects.Rectangle,
  ): void {
    const canToggle =
      this.puzzleType === null || this.puzzleType === PuzzleType.SWITCH;
    if (!canToggle || !this.callbacks.onToggleInput) return;

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setStrokeStyle(
        CIRCUIT_SIZING.node.strokeWidthActive,
        CIRCUIT_COLORS.accentSwitch.num,
      );
    });
    bg.on('pointerout', () => {
      const current = this.circuit.nodes.find((n) => n.id === node.id);
      const visual = this.nodeVisuals.get(node.id);
      if (current && visual) {
        this.applyNodeSignalStyle(current, visual);
      }
    });
    bg.on('pointerdown', () => {
      const current = this.circuit.nodes.find((n) => n.id === node.id);
      const currentVal =
        current && current.kind === 'INPUT' ? current.value : node.value;
      this.callbacks.onToggleInput?.(node.id, !currentVal);
    });
  }

  private bindGateInteraction(
    node: GateNode,
    bg: GameObjects.Rectangle,
  ): void {
    const canEdit =
      this.puzzleType === null || this.puzzleType === PuzzleType.GATE;
    if (!canEdit || !this.callbacks.onCycleGate) return;
    if (getGateInputCount(node.gateType) <= 1) return;

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(CIRCUIT_COLORS.surfaceHover.num, 1);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(CIRCUIT_COLORS.gateFill.num, 1);
    });
    bg.on('pointerdown', () => {
      const current = this.circuit.nodes.find((n) => n.id === node.id);
      const currentType =
        current && current.kind === 'GATE' ? current.gateType : node.gateType;
      this.callbacks.onCycleGate?.(node.id, currentType);
    });
  }

  private buildPortVisuals(nodeLayout: NodeLayout): void {
    const { node, inputPorts, outputPort } = nodeLayout;

    inputPorts.forEach((point, portIndex) => {
      this.createPortVisual({
        nodeId: node.id,
        direction: 'INPUT',
        portIndex,
        point,
      });
    });

    if (outputPort) {
      this.createPortVisual({
        nodeId: node.id,
        direction: 'OUTPUT',
        portIndex: 0,
        point: outputPort,
      });
    }
  }

  private createPortVisual(ref: PortRef): void {
    const circle = this.scene.add
      .circle(
        ref.point.x,
        ref.point.y,
        CIRCUIT_SIZING.port.radius,
        CIRCUIT_COLORS.portFill.num,
        1,
      )
      .setStrokeStyle(
        CIRCUIT_SIZING.port.strokeWidth,
        CIRCUIT_COLORS.portStroke.num,
      );

    const canConnect =
      this.puzzleType === null ||
      this.puzzleType === PuzzleType.CONNECTION;
    if (canConnect && this.callbacks.onPortClick) {
      const hitRadius = CIRCUIT_SIZING.port.hitRadius;
      circle.setInteractive({
        hitArea: new Geom.Circle(
          CIRCUIT_SIZING.port.radius,
          CIRCUIT_SIZING.port.radius,
          hitRadius,
        ),
        hitAreaCallback: Geom.Circle.Contains,
        useHandCursor: true,
      });
      circle.on('pointerover', () => {
        circle.setScale(1.25);
        circle.setStrokeStyle(
          CIRCUIT_SIZING.port.strokeWidth,
          CIRCUIT_COLORS.portHighlight.num,
        );
      });
      circle.on('pointerout', () => {
        circle.setScale(1);
        this.applyPortStyle(ref, circle);
      });
      circle.on('pointerdown', () => {
        this.callbacks.onPortClick?.(ref);
      });
    }

    this.portLayer.add(circle);
    this.portVisuals.push({ ref, circle });
  }

  private refreshPortStyles(): void {
    for (const { ref, circle } of this.portVisuals) {
      this.applyPortStyle(ref, circle);
    }
  }

  private applyPortStyle(ref: PortRef, circle: GameObjects.Arc): void {
    const isSelected =
      this.selectedPort !== null &&
      this.selectedPort.nodeId === ref.nodeId &&
      this.selectedPort.direction === ref.direction &&
      this.selectedPort.portIndex === ref.portIndex;

    if (isSelected) {
      circle
        .setFillStyle(CIRCUIT_COLORS.portHighlight.num, 1)
        .setStrokeStyle(
          CIRCUIT_SIZING.port.strokeWidth + 1,
          CIRCUIT_COLORS.textPrimary.num,
        );
      return;
    }

    let signal: boolean | undefined;
    if (ref.direction === 'OUTPUT') {
      signal = this.getSignalValue(ref.nodeId);
    } else {
      const incoming = this.circuit.connections.find(
        (c) => c.to === ref.nodeId && c.toPort === ref.portIndex,
      );
      signal = incoming ? this.getSignalValue(incoming.from) : undefined;
    }

    if (signal === true) {
      circle
        .setFillStyle(CIRCUIT_COLORS.portActive.num, 1)
        .setStrokeStyle(
          CIRCUIT_SIZING.port.strokeWidth,
          CIRCUIT_COLORS.signalHigh.num,
        );
    } else if (signal === false) {
      circle
        .setFillStyle(CIRCUIT_COLORS.portFill.num, 1)
        .setStrokeStyle(
          CIRCUIT_SIZING.port.strokeWidth,
          CIRCUIT_COLORS.signalLow.num,
        );
    } else {
      circle
        .setFillStyle(CIRCUIT_COLORS.portFill.num, 1)
        .setStrokeStyle(
          CIRCUIT_SIZING.port.strokeWidth,
          CIRCUIT_COLORS.portStroke.num,
        );
    }
  }

  private drawWires(): void {
    this.wireGraphics.clear();

    for (const connLayout of this.layout.connectionList) {
      this.drawSingleWire(connLayout);
    }
  }

  private drawSingleWire(connLayout: ConnectionLayout): void {
    const { connection, points } = connLayout;
    if (points.length < 2) return;

    const signal = this.getSignalValue(connection.from);
    const isHovered = this.hoveredConnectionId === connection.id;
    const isConnectionMode = this.puzzleType === PuzzleType.CONNECTION;

    let color = CIRCUIT_COLORS.signalUnresolved.num;
    let width: number = CIRCUIT_SIZING.wire.width;

    if (signal === true) {
      color = CIRCUIT_COLORS.signalHigh.num;
      width = CIRCUIT_SIZING.wire.widthActive;
    } else if (signal === false) {
      color = CIRCUIT_COLORS.signalLow.num;
    }

    if (isHovered && isConnectionMode) {
      color = CIRCUIT_COLORS.wireEditable.num;
      width = CIRCUIT_SIZING.wire.widthHover;
    }

    if (signal === true) {
      this.wireGraphics.lineStyle(
        CIRCUIT_SIZING.wire.glowWidth,
        CIRCUIT_COLORS.signalHighGlow.num,
        CIRCUIT_SIZING.wire.glowAlpha,
      );
      this.strokePolyline(this.wireGraphics, points);
    }

    this.wireGraphics.lineStyle(width, color, 1);
    this.strokePolyline(this.wireGraphics, points);
  }

  private drawOverlay(): void {
    this.overlayGraphics.clear();
    if (!this.previewWire) return;

    const { from, to, isValid } = this.previewWire;
    const color = isValid
      ? CIRCUIT_COLORS.wireSelected.num
      : CIRCUIT_COLORS.wireInvalid.num;
    this.overlayGraphics.lineStyle(CIRCUIT_SIZING.wire.widthActive, color, 0.9);
    this.strokePolyline(this.overlayGraphics, [from, to]);
  }

  private strokePolyline(
    graphics: GameObjects.Graphics,
    points: readonly Point[],
  ): void {
    const first = points[0];
    if (!first) return;
    graphics.beginPath();
    graphics.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i += 1) {
      const p = points[i];
      if (p) {
        graphics.lineTo(p.x, p.y);
      }
    }
    graphics.strokePath();
  }

  private setupWireInteraction(): void {
    if (
      this.puzzleType !== null &&
      this.puzzleType !== PuzzleType.CONNECTION
    ) {
      return;
    }

    const findHitConnection = (
      worldX: number,
      worldY: number,
    ): Connection | null => {
      const localX = (worldX - this.x) / this.scaleX;
      const localY = (worldY - this.y) / this.scaleY;
      const point: Point = { x: localX, y: localY };

      for (const connLayout of this.layout.connectionList) {
        if (
          isPointNearPolyline(
            point,
            connLayout.points,
            CIRCUIT_SIZING.wire.hitWidth / 2,
          )
        ) {
          return connLayout.connection;
        }
      }
      return null;
    };

    const onPointerMove = (pointer: Input.Pointer): void => {
      if (!this.visible) return;
      const hit = findHitConnection(pointer.worldX, pointer.worldY);
      this.setHoveredConnection(hit ? hit.id : null);
    };

    const onPointerDown = (pointer: Input.Pointer): void => {
      if (!this.visible || !this.callbacks.onWireClick) return;
      const hit = findHitConnection(pointer.worldX, pointer.worldY);
      if (hit) {
        this.callbacks.onWireClick(hit);
      }
    };

    this.scene.input.on('pointermove', onPointerMove);
    this.scene.input.on('pointerdown', onPointerDown);
    this.once('destroy', () => {
      this.scene.input.off('pointermove', onPointerMove);
      this.scene.input.off('pointerdown', onPointerDown);
    });
  }
}
