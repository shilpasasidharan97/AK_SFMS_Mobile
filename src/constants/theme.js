import { Platform } from 'react-native';

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
};

export const RADII = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  full: 999,
};

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'],
};

export const DARK_THEME = {
  mode: 'dark',
  isDark: true,
  colors: {
    bg: '#090d16',
    surface: '#111827',
    surfaceAlt: '#172033',
    surfaceElevated: '#1a2438',
    border: '#1f2937',
    borderStrong: '#334155',

    primary: '#22c55e',
    primaryPressed: '#16a34a',
    primaryText: '#052e16',
    primarySoft: 'rgba(34, 197, 94, 0.14)',
    primaryBorder: 'rgba(34, 197, 94, 0.34)',

    heroGradient: ['#065f46', '#064e3b', '#0d1b2a'],
    heroAccent: '#4ade80',
    heroText: '#f8fafc',
    heroSubtext: 'rgba(240, 253, 244, 0.78)',

    text: '#f8fafc',
    textSecondary: '#94a3b8',
    textMuted: '#64748b',

    success: '#22c55e',
    successSoft: 'rgba(34, 197, 94, 0.15)',
    danger: '#f43f5e',
    dangerSoft: 'rgba(244, 63, 94, 0.15)',
    warning: '#f59e0b',
    warningSoft: 'rgba(245, 158, 11, 0.15)',
    info: '#38bdf8',
    infoSoft: 'rgba(56, 189, 248, 0.15)',

    tabBarBg: '#0d1424',
    tabBarBorder: '#1e293b',
    overlay: 'rgba(2, 6, 23, 0.72)',
  },
  shadow: {
    card: Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.28,
        shadowRadius: 14,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
};

export const LIGHT_THEME = {
  mode: 'light',
  isDark: false,
  colors: {
    bg: '#f2f6f4',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f3',
    surfaceElevated: '#ffffff',
    border: '#e2e8e5',
    borderStrong: '#cbd5e1',

    primary: '#16a34a',
    primaryPressed: '#15803d',
    primaryText: '#ffffff',
    primarySoft: 'rgba(22, 163, 74, 0.10)',
    primaryBorder: 'rgba(22, 163, 74, 0.26)',

    heroGradient: ['#16a34a', '#15803d', '#14532d'],
    heroAccent: '#bbf7d0',
    heroText: '#ffffff',
    heroSubtext: 'rgba(240, 253, 244, 0.86)',

    text: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#64748b',

    success: '#16a34a',
    successSoft: 'rgba(22, 163, 74, 0.11)',
    danger: '#e11d48',
    dangerSoft: 'rgba(225, 29, 72, 0.10)',
    warning: '#d97706',
    warningSoft: 'rgba(217, 119, 6, 0.12)',
    info: '#0284c7',
    infoSoft: 'rgba(2, 132, 199, 0.10)',

    tabBarBg: '#ffffff',
    tabBarBorder: '#e2e8e5',
    overlay: 'rgba(15, 23, 42, 0.48)',
  },
  shadow: {
    card: Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
};
