export const colors = {
  primary: '#087E8B',
  primaryDark: '#06636D',
  primaryLight: '#E6F4F5',
  background: '#F5F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F5F7',
  textPrimary: '#172B3A',
  textSecondary: '#718096',
  textMuted: '#9AA8B6',
  success: '#16865B',
  successLight: '#E7F5EF',
  warning: '#D99027',
  warningLight: '#FDF4E6',
  danger: '#D94B4B',
  dangerLight: '#FDECEC',
  border: '#E6EDF1',
  white: '#FFFFFF',
  overlay: 'rgba(23, 43, 58, 0.45)',
} as const;

export type ColorToken = keyof typeof colors;
