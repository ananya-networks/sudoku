import type { ThemeSeed } from './buildTheme.js';

/**
 * Curated theme seeds matching src/shared/theme/tokens.ts:
 * default, midnight, warm-cream, sage, rose, and lavender.
 */
export const THEME_SEEDS: Readonly<Record<string, ThemeSeed>> = {
  default: {
    mode: 'light',
    background: '#F4F5F9',
    surface: '#FFFFFF',
    textPrimary: '#28303E',
    accent: '#1964EB',
    error: '#B42332',
    success: '#2F7A55',
    lostBackdrop: 'rgba(15, 23, 42, 0.34)',
    lostMessage: 'Every mistake is just part of the puzzle. Take a breath and give it another shot!',
  },
  midnight: {
    mode: 'dark',
    background: '#14181B',
    surface: '#1D2124',
    textPrimary: '#E2E7EC',
    accent: '#1D74DF',
    error: '#FF7580',
    success: '#46C08A',
    lostBackdrop: 'rgba(10, 12, 14, 0.74)',
    lostMessage: "Tough board, great effort! You're sharper than you think—ready for another round?",
  },
  'warm-cream': {
    mode: 'light',
    background: '#FEF4E8',
    surface: '#FFFFFF',
    textPrimary: '#1E2738',
    accent: '#9E3B00',
    error: '#B42332',
    success: '#2F7A55',
    lostBackdrop: 'rgba(42, 28, 16, 0.42)',
    lostMessage: 'A thoughtful game! Shake it off and try a fresh perspective on the next run.',
  },
  sage: {
    mode: 'light',
    background: '#F3F4EE',
    surface: '#FFFFFF',
    textPrimary: '#182A1F',
    accent: '#175738',
    error: '#AE3D32',
    success: '#21784D',
    lostBackdrop: 'rgba(16, 32, 23, 0.38)',
    lostMessage: "Good practice builds great focus. You're doing awesome—give it another go!",
  },
  rose: {
    mode: 'light',
    background: '#FDF2F5',
    surface: '#FFFFFF',
    textPrimary: '#331D26',
    accent: '#9F2B56',
    error: '#A63A1E',
    success: '#2F7A55',
    lostBackdrop: 'rgba(51, 29, 38, 0.38)',
    lostMessage: 'Every puzzle brings a fresh start. Breathe and enjoy the next board!',
  },
  lavender: {
    mode: 'light',
    background: '#F5F3FF',
    surface: '#FFFFFF',
    textPrimary: '#231D38',
    accent: '#5B3FD9',
    error: '#B42332',
    success: '#2F7A55',
    lostBackdrop: 'rgba(35, 29, 56, 0.38)',
    lostMessage: 'Calm focus wins the next round. Ready when you are!',
  },
};
