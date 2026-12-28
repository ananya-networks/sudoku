import { contrastRatio, ensureContrast, mixHex, normalizeHex, pickOnColor } from './color.js';

export type DifficultyKey = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert' | 'extreme';

export interface DifficultyTokenSet {
  readonly difficultyCardGradients: Readonly<Record<DifficultyKey, readonly [string, string]>>;
  readonly difficultyAccents: Readonly<Record<DifficultyKey, string>>;
  readonly difficultyBadgeBackgrounds: Readonly<Record<DifficultyKey, string>>;
}

export interface GeneratedTheme extends DifficultyTokenSet {
  readonly background: string;
  readonly surface: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly highlightText: string;
  readonly border: string;
  readonly shadow: string;
  readonly disabled: string;
  readonly selectedCell: string;
  readonly peerCell: string;
  readonly matchingCell: string;
  readonly error: string;
  readonly success: string;
  readonly gridLine: string;
  readonly boxLine: string;
  readonly pageGradient: readonly [string, string, string, string];
  readonly primaryGradient: readonly [string, string];
  readonly win: {
    readonly headline: string;
    readonly pillBg: string;
  };
  readonly lost: {
    readonly backdrop: string;
    readonly message: string;
  };
}

export interface ThemeSeed {
  readonly mode: 'light' | 'dark';
  readonly background: string;
  readonly surface: string;
  readonly accent: string;
  readonly textPrimary?: string;
  readonly error?: string;
  readonly success?: string;
  readonly lostBackdrop?: string;
  readonly lostMessage?: string;
  readonly difficulty?: DifficultyTokenSet;
}

export interface ContrastCheckResult {
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
  readonly ratio: number;
  readonly minRatio: number;
  readonly passed: boolean;
}

export const LIGHT_DIFFICULTY_TOKENS: DifficultyTokenSet = {
  difficultyCardGradients: {
    beginner: ['#EAFBF0', '#F0FCF4'],
    easy: ['#E8F4FF', '#EFF8FF'],
    medium: ['#FFF7E2', '#FFFBF0'],
    hard: ['#FFEDE4', '#FFF5EF'],
    expert: ['#F2ECFC', '#F7F4FE'],
    extreme: ['#FDEBF7', '#FEF3FA'],
  },
  difficultyAccents: {
    beginner: '#1F7A48',
    easy: '#186D96',
    medium: '#9C5705',
    hard: '#B0410E',
    expert: '#7C47CC',
    extreme: '#AD2A8B',
  },
  difficultyBadgeBackgrounds: {
    beginner: '#D6F3DF',
    easy: '#D7EAF9',
    medium: '#FDE9C4',
    hard: '#FCE0D4',
    expert: '#EAE0FA',
    extreme: '#FADDF2',
  },
};

export const DARK_DIFFICULTY_TOKENS: DifficultyTokenSet = {
  difficultyCardGradients: {
    beginner: ['#143338', '#112A2F'],
    easy: ['#132B45', '#10243B'],
    medium: ['#342D25', '#2A241D'],
    hard: ['#37212D', '#2D1A24'],
    expert: ['#252444', '#1E1D38'],
    extreme: ['#2E1F3C', '#241830'],
  },
  difficultyAccents: {
    beginner: '#38C784',
    easy: '#38BDF8',
    medium: '#F59E28',
    hard: '#FF8A6E',
    expert: '#BC99FF',
    extreme: '#F780D6',
  },
  difficultyBadgeBackgrounds: {
    beginner: '#1D4A45',
    easy: '#154060',
    medium: '#4D3B22',
    hard: '#4B242B',
    expert: '#2E2C54',
    extreme: '#41264D',
  },
};

const DEFAULT_LOST_MESSAGE = 'Every mistake is just part of the puzzle. Take a breath and give it another shot!';

export function buildTheme(seed: ThemeSeed): GeneratedTheme {
  const isDark = seed.mode === 'dark';
  const background = normalizeHex(seed.background);
  const surface = normalizeHex(seed.surface);
  const rawAccent = normalizeHex(seed.accent);
  const pole = isDark ? '#FFFFFF' : '#0B1120';

  const textPrimary = normalizeHex(seed.textPrimary ?? (isDark ? '#E8EAED' : '#1E2738'));
  const textSecondary = ensureContrast(
    mixHex(textPrimary, surface, isDark ? 0.28 : 0.22),
    surface,
    pole,
    4.5,
  );
  const accent = ensureContrast(rawAccent, surface, pole, 4.5);
  const onAccent = pickOnColor(accent);
  const highlightText = ensureContrast(
    mixHex(accent, pole, isDark ? 0.35 : 0.22),
    surface,
    pole,
    4.5,
  );

  const border = mixHex(surface, textPrimary, isDark ? 0.16 : 0.16);
  const shadow = isDark ? '#000000' : mixHex(textPrimary, background, 0.2);
  const disabled = mixHex(textPrimary, surface, isDark ? 0.52 : 0.56);
  const gridLine = border;
  const boxLine = ensureContrast(
    mixHex(surface, textPrimary, isDark ? 0.52 : 0.72),
    surface,
    pole,
    3.0,
  );

  const peerCell = mixHex(surface, accent, isDark ? 0.08 : 0.06);
  const matchingCell = mixHex(surface, accent, isDark ? 0.18 : 0.18);
  const selectedCell = mixHex(surface, accent, isDark ? 0.28 : 0.28);

  const error = ensureContrast(
    seed.error ?? (isDark ? '#FF707A' : '#B42332'),
    surface,
    pole,
    4.5,
  );
  const success = ensureContrast(
    seed.success ?? (isDark ? '#55C792' : '#2F7A55'),
    surface,
    pole,
    4.5,
  );

  const pageGradient: readonly [string, string, string, string] = [
    mixHex(background, rawAccent, isDark ? 0.2 : 0.24),
    mixHex(background, rawAccent, isDark ? 0.1 : 0.12),
    mixHex(background, surface, 0.45),
    surface,
  ];
  const primaryGradient: readonly [string, string] = [
    mixHex(accent, '#FFFFFF', isDark ? 0.14 : 0.1),
    mixHex(accent, '#000000', isDark ? 0.12 : 0.08),
  ];

  const difficulty = seed.difficulty ?? (isDark ? DARK_DIFFICULTY_TOKENS : LIGHT_DIFFICULTY_TOKENS);

  return {
    background,
    surface,
    textPrimary,
    textSecondary,
    accent,
    onAccent,
    highlightText,
    border,
    shadow,
    disabled,
    selectedCell,
    peerCell,
    matchingCell,
    error,
    success,
    gridLine,
    boxLine,
    pageGradient,
    primaryGradient,
    ...difficulty,
    win: {
      headline: isDark ? '#FFFFFF' : highlightText,
      pillBg: mixHex(surface, accent, isDark ? 0.16 : 0.14),
    },
    lost: {
      backdrop: seed.lostBackdrop ?? (isDark ? 'rgba(2, 6, 23, 0.72)' : 'rgba(15, 23, 42, 0.38)'),
      message: seed.lostMessage ?? DEFAULT_LOST_MESSAGE,
    },
  };
}

export function validateThemeContrast(theme: GeneratedTheme): ContrastCheckResult[] {
  const checks: readonly [string, string, string, number][] = [
    ['textPrimary on surface', theme.textPrimary, theme.surface, 4.5],
    ['textSecondary on surface', theme.textSecondary, theme.surface, 4.5],
    ['textPrimary on background', theme.textPrimary, theme.background, 4.5],
    ['onAccent on accent', theme.onAccent, theme.accent, 4.5],
    ['accent on surface', theme.accent, theme.surface, 4.5],
    ['textPrimary on selectedCell', theme.textPrimary, theme.selectedCell, 4.5],
    ['accent on selectedCell', theme.accent, theme.selectedCell, 3.0],
    ['error on surface', theme.error, theme.surface, 4.5],
    ['boxLine on surface', theme.boxLine, theme.surface, 3.0],
  ];

  return checks.map(([label, foreground, background, minRatio]) => {
    const ratio = Number(contrastRatio(foreground, background).toFixed(2));
    return {
      label,
      foreground,
      background,
      ratio,
      minRatio,
      passed: ratio >= minRatio,
    };
  });
}
