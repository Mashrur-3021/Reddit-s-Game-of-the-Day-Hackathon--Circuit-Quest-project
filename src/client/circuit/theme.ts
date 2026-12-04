import type { Types } from 'phaser';
import type { GateType } from '../../engine/types';

export type ColorToken = {
  readonly num: number;
  readonly hex: string;
};

const token = (num: number, hex: string): ColorToken => ({ num, hex });

export const CIRCUIT_COLORS = {
  // Canvas & surfaces
  background: token(0x0b1120, '#0b1120'),
  surface: token(0x111c33, '#111c33'),
  surfaceHover: token(0x162544, '#162544'),
  surfaceMuted: token(0x0f172a, '#0f172a'),
  border: token(0x1e293b, '#1e293b'),
  borderStrong: token(0x334155, '#334155'),
  gridDot: token(0x1e293b, '#1e293b'),

  // Text
  textPrimary: token(0xf8fafc, '#f8fafc'),
  textSecondary: token(0xcbd5e1, '#cbd5e1'),
  textMuted: token(0x94a3b8, '#94a3b8'),
  textInverse: token(0x0b1120, '#0b1120'),

  // Signal & wire states
  signalHigh: token(0x34d399, '#34d399'),
  signalHighGlow: token(0x10b981, '#10b981'),
  signalLow: token(0x475569, '#475569'),
  signalUnresolved: token(0x334155, '#334155'),
  wireSelected: token(0x38bdf8, '#38bdf8'),
  wireEditable: token(0xfbbf24, '#fbbf24'),
  wireInvalid: token(0xf87171, '#f87171'),

  // Nodes & ports
  inputActive: token(0x34d399, '#34d399'),
  inputInactive: token(0x334155, '#334155'),
  gateFill: token(0x13203b, '#13203b'),
  gateStroke: token(0x38bdf8, '#38bdf8'),
  gateEditableStroke: token(0xfbbf24, '#fbbf24'),
  outputActive: token(0x34d399, '#34d399'),
  outputInactive: token(0x1e293b, '#1e293b'),
  portFill: token(0x0f172a, '#0f172a'),
  portStroke: token(0x64748b, '#64748b'),
  portActive: token(0x34d399, '#34d399'),
  portHighlight: token(0xfbbf24, '#fbbf24'),

  // Mechanic & semantic accents
  accentSwitch: token(0x34d399, '#34d399'),
  accentGate: token(0x38bdf8, '#38bdf8'),
  accentConnection: token(0xfbbf24, '#fbbf24'),
  success: token(0x22c55e, '#22c55e'),
  warning: token(0xf59e0b, '#f59e0b'),
  error: token(0xef4444, '#ef4444'),
  info: token(0x38bdf8, '#38bdf8'),
} as const;

export const GATE_TYPE_COLORS: Record<GateType, ColorToken> = {
  AND: token(0x38bdf8, '#38bdf8'),
  OR: token(0xa78bfa, '#a78bfa'),
  NOT: token(0xf472b6, '#f472b6'),
  XOR: token(0xfbbf24, '#fbbf24'),
};

export const CIRCUIT_FONT_FAMILIES = {
  sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  display: 'Arial Black, system-ui, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
} as const;

export const CIRCUIT_FONT_SIZES = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 24,
  title: 32,
} as const;

export type CircuitTextStyles = {
  readonly nodeLabel: Types.GameObjects.Text.TextStyle;
  readonly nodeValue: Types.GameObjects.Text.TextStyle;
  readonly gateSymbol: Types.GameObjects.Text.TextStyle;
  readonly portLabel: Types.GameObjects.Text.TextStyle;
  readonly hudTitle: Types.GameObjects.Text.TextStyle;
  readonly hudSubtitle: Types.GameObjects.Text.TextStyle;
  readonly hudBadge: Types.GameObjects.Text.TextStyle;
  readonly truthTableHeader: Types.GameObjects.Text.TextStyle;
  readonly truthTableCell: Types.GameObjects.Text.TextStyle;
  readonly button: Types.GameObjects.Text.TextStyle;
};

export const CIRCUIT_TEXT_STYLES: CircuitTextStyles = {
  nodeLabel: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.sm}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
  nodeValue: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.md}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
  gateSymbol: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.md}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
  portLabel: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.xs}px`,
    color: CIRCUIT_COLORS.textMuted.hex,
  },
  hudTitle: {
    fontFamily: CIRCUIT_FONT_FAMILIES.display,
    fontSize: `${CIRCUIT_FONT_SIZES.xl}px`,
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
  hudSubtitle: {
    fontFamily: CIRCUIT_FONT_FAMILIES.sans,
    fontSize: `${CIRCUIT_FONT_SIZES.sm}px`,
    color: CIRCUIT_COLORS.textMuted.hex,
  },
  hudBadge: {
    fontFamily: CIRCUIT_FONT_FAMILIES.sans,
    fontSize: `${CIRCUIT_FONT_SIZES.xs}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.accentGate.hex,
  },
  truthTableHeader: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.xs}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.textSecondary.hex,
  },
  truthTableCell: {
    fontFamily: CIRCUIT_FONT_FAMILIES.mono,
    fontSize: `${CIRCUIT_FONT_SIZES.sm}px`,
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
  button: {
    fontFamily: CIRCUIT_FONT_FAMILIES.sans,
    fontSize: `${CIRCUIT_FONT_SIZES.sm}px`,
    fontStyle: 'bold',
    color: CIRCUIT_COLORS.textPrimary.hex,
  },
};

export const CIRCUIT_TYPOGRAPHY = {
  fontFamily: CIRCUIT_FONT_FAMILIES,
  fontSize: CIRCUIT_FONT_SIZES,
  styles: CIRCUIT_TEXT_STYLES,
} as const;

export const CIRCUIT_SIZING = {
  node: {
    inputWidth: 88,
    inputHeight: 48,
    gateWidth: 96,
    gateHeight: 56,
    outputWidth: 96,
    outputHeight: 52,
    cornerRadius: 10,
    strokeWidth: 2,
    strokeWidthActive: 3,
  },
  port: {
    radius: 6,
    hitRadius: 16,
    strokeWidth: 2,
    spacing: 22,
  },
  wire: {
    width: 3,
    widthActive: 4,
    widthHover: 5,
    glowWidth: 10,
    glowAlpha: 0.25,
    hitWidth: 14,
    stubLength: 18,
    cornerRadius: 8,
  },
  layout: {
    layerGapX: 190,
    nodeGapY: 92,
    boardPadding: 48,
    gridSpacing: 24,
    hudTopHeight: 72,
    hudBottomHeight: 96,
  },
  animation: {
    pulseDurationMs: 260,
    hoverTransitionMs: 120,
    signalStepMs: 90,
  },
} as const;

export const CIRCUIT_THEME = {
  colors: CIRCUIT_COLORS,
  gateColors: GATE_TYPE_COLORS,
  typography: CIRCUIT_TYPOGRAPHY,
  sizing: CIRCUIT_SIZING,
} as const;

export type CircuitTheme = typeof CIRCUIT_THEME;
