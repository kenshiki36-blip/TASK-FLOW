export interface Palette {
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  textDim: string;
  textFaint: string;
  accent: string;
  accentSoft: string;
  accent2: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
}

export const dark: Palette = {
  mode: 'dark',
  bg: '#07070B',
  surface: '#131319',
  surface2: '#1C1C25',
  border: '#272733',
  text: '#F4F3FF',
  textDim: '#A3A1B8',
  textFaint: '#5F5D72',
  accent: '#8B5CF6',
  accentSoft: 'rgba(139,92,246,0.16)',
  accent2: '#C084FC',
  success: '#22C55E',
  successSoft: 'rgba(34,197,94,0.15)',
  danger: '#F43F5E',
  dangerSoft: 'rgba(244,63,94,0.15)',
  warning: '#F59E0B',
};

export const light: Palette = {
  mode: 'light',
  bg: '#F5F4FA',
  surface: '#FFFFFF',
  surface2: '#EFEDF7',
  border: '#E2DFEE',
  text: '#16141F',
  textDim: '#5E5A70',
  textFaint: '#9C98AE',
  accent: '#7C3AED',
  accentSoft: 'rgba(124,58,237,0.10)',
  accent2: '#9333EA',
  success: '#16A34A',
  successSoft: 'rgba(22,163,74,0.12)',
  danger: '#E11D48',
  dangerSoft: 'rgba(225,29,72,0.10)',
  warning: '#D97706',
};

export const PRIORITY_COLORS = {
  low: '#38BDF8',
  medium: '#F59E0B',
  high: '#F43F5E',
} as const;

export const radius = { sm: 10, md: 16, lg: 22, xl: 28 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
