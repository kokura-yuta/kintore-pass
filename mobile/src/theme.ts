// Shared design tokens for the Apple Health–style light theme.
// Screens may still carry literal colors from before this file existed; new
// and touched styles should read from here so the look stays consistent.

export const colors = {
  background: '#F2F2F7', // grouped screen background
  card: '#FFFFFF',
  fill: '#EEEEF3', // inputs and chips inside a card
  separator: 'rgba(60, 60, 67, 0.2)',
  border: '#E5E5EA',
  label: '#000000',
  secondaryLabel: '#6C6C70',
  tertiaryLabel: '#8E8E93',
  brand: '#0A7EA4',
  brandTint: '#E4F2F7',
  onBrand: '#FFFFFF',
  danger: '#D70015',
  dangerTint: '#FDECEE',
  // Category colors (icons and fills). Use the *Text variant for text on white.
  training: '#FF5E3A',
  trainingText: '#C2370F',
  trainingTint: '#FFEDE8',
  nutrition: '#30B455',
  nutritionText: '#1E7D36',
  body: '#A550E6',
  bodyText: '#8436C2',
  coach: '#5E5CE6',
  coachText: '#4644C9',
} as const;

export const radius = { card: 14, control: 12, chip: 17, pill: 999 } as const;

export const spacing = { screen: 16, card: 16, gap: 14 } as const;

export const type = {
  largeTitle: { fontSize: 32, lineHeight: 40, fontWeight: '800' as const, color: colors.label },
  eyebrow: { fontSize: 13, fontWeight: '700' as const, color: colors.secondaryLabel },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '800' as const, color: colors.label },
  title3: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, color: colors.label },
  headline: { fontSize: 17, fontWeight: '700' as const, color: colors.label },
  body: { fontSize: 16, lineHeight: 23, color: colors.label },
  subhead: { fontSize: 15, lineHeight: 21, color: colors.secondaryLabel },
  footnote: { fontSize: 13, lineHeight: 18, color: colors.secondaryLabel },
  caption: { fontSize: 12, color: colors.secondaryLabel },
} as const;

export const cardStyle = {
  borderRadius: radius.card,
  backgroundColor: colors.card,
  padding: spacing.card,
} as const;
