// Schwa brand: violet accent, lime highlight, ink text.
export const Brand = {
  violet: '#5B3DF5',
  lime: '#D4FF3F',
  ink: '#1A1238',
  coral: '#FF7A59',
} as const;

export const Colors = {
  light: {
    text: Brand.ink,
    textSecondary: '#5E5875',
    background: '#FFFFFF',
    tile: '#F2F0FE',
    tilePressed: '#E4DFFD',
    accent: Brand.violet,
    warning: '#E5484D',
  },
  dark: {
    text: '#F2F0FF',
    textSecondary: '#B3ADCC',
    background: '#0E0A1F',
    tile: '#1E1838',
    tilePressed: '#2A2350',
    accent: '#7C66FF',
    warning: '#FF6369',
  },
} as const;

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  md: 12,
  lg: 16,
} as const;
