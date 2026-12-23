/** Single source for colour, spacing and type. Screens never define their own. */
export const colors = {
  navy: '#000042',
  teal: '#00bac6',
  mint: '#11daac',
  yellow: '#ffd23f',
  ink: '#0d0d2b',
  soft: '#565872',
  background: '#ffffff',
  plane: '#eef7f8',
  line: '#cfe6e9',
  danger: '#c62f35',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, pill: 999 } as const;
export const type = {
  title: { fontSize: 26, fontWeight: '700' as const, color: colors.ink },
  heading: { fontSize: 17, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  caption: { fontSize: 13, color: colors.soft },
  label: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.2, color: colors.teal },
};

/** Surfaces and tints of the "Clear" look; yellow tints are reserved for "needs you". */
export const tint = {
  white: '#ffffff',
  night: '#00001f',
  mintSoft: '#dcf7ef',
  yellowSoft: '#fff4cc',
  hair: '#e6eaf0',
  track: '#eef0f5',
  onNavySoft: 'rgba(255,255,255,0.62)',
  onNavyTrack: 'rgba(255,255,255,0.14)',
  mintTint: 'rgba(17,218,172,0.38)',
  tealTint: 'rgba(0,186,198,0.28)',
  scrim: 'rgba(0,0,31,0.45)',
} as const;

export const round = { lg: 22, xl: 28 } as const;

/** Safe-area insets. */
export const inset = { top: 64, bottom: 28 } as const;

const tabular = ['tabular-nums'] as 'tabular-nums'[];
export const display = {
  giant: { fontSize: 54, fontWeight: '700' as const, letterSpacing: -1.5, color: colors.navy, fontVariant: tabular },
  big: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.8, color: colors.navy, fontVariant: tabular },
  number: { fontSize: 17, fontWeight: '700' as const, color: colors.navy, fontVariant: tabular },
  screenTitle: { fontSize: 32, fontWeight: '700' as const, letterSpacing: -0.8, color: colors.navy },
};

/** Onboarding design values. */
export const onboard = {
  grey: '#6a6d8c',
  greyLight: '#9a9cb3',
  hair: 'rgba(0,0,66,0.1)',
  wash: '#f4f5f8',
  tealWash: '#e8f8f9',
  band: '#e3e5ee',
  bandAlt: '#d2d5e2',
  mintRing: 'rgba(17,218,172,0.28)',
  onNavyChip: 'rgba(255,255,255,0.12)',
  tickMinor: 'rgba(0,0,66,0.3)',
  buttonHeight: 58,
  cardRadius: 28,
  tileRadius: 24,
  gutter: 24,
} as const;
