export const themes = {
  default: {
    background: '#F2F4FA', surface: '#FFFFFF', textPrimary: '#28303E', textSecondary: '#697386',
    accent: '#075CE5', onAccent: '#FFFFFF', highlightText: '#075CE5', border: '#CCD3E0', shadow: '#202B3E', disabled: '#A8AFBC', selectedCell: '#DCEAFF', peerCell: '#EFF5FF',
    matchingCell: '#DCEAFF', error: '#B42332', success: '#2F7A55', gridLine: '#CCD3E0', boxLine: '#34435C',
    pageGradient: ['#F3F6FB', '#F2F5FA'] as const,
    resumeGradient: ['#49B4FB', '#075CE5'] as const,
    difficultyCardGradients: {
      beginner: ['#ECFAFD', '#EBF9FA'], easy: ['#E8F5FE', '#E9F6FF'], medium: ['#E8F2FB', '#EAF3FC'],
      hard: ['#E6EDFD', '#FFFFFF'], expert: ['#E9EEF4', '#FFFFFF'], extreme: ['#EBEDFA', '#FEFEFE'],
    },
    difficultyAccents: {
      beginner: '#43A66D', easy: '#329CB8', medium: '#3976CC', hard: '#D88416', expert: '#8D55C8', extreme: '#D94C8A',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#DDF3E5', easy: '#DDF2F5', medium: '#DCEAFF', hard: '#FFF0D4', expert: '#EFDEFC', extreme: '#F9DFEB',
    },
  },
  midnight: {
    background: '#131725', surface: '#222D49', textPrimary: '#E8EAED', textSecondary: '#9A9EA7',
    accent: '#265EE8', onAccent: '#FFFFFF', highlightText: '#448AFF', border: '#34425F', shadow: '#000000', disabled: '#788598', selectedCell: '#263B65', peerCell: '#1B2841',
    matchingCell: '#263B65', error: '#FF707A', success: '#55C792', gridLine: '#34425F', boxLine: '#9AABC8',
    pageGradient: ['#0B0F1B', '#0D1321'] as const,
    resumeGradient: ['#448AFF', '#265EE8'] as const,
    difficultyCardGradients: {
      beginner: ['#15261E', '#162721'], easy: ['#13252F', '#12242E'], medium: ['#2B2316', '#2A2215'],
      hard: ['#211636', '#151C2E'], expert: ['#2D161C', '#151C2E'], extreme: ['#2A1327', '#151A2D'],
    },
    difficultyAccents: {
      beginner: '#70D89B', easy: '#62CBE5', medium: '#78A8FF', hard: '#F1B85A', expert: '#C49AF2', extreme: '#FA86BA',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#234333', easy: '#1F414A', medium: '#263B65', hard: '#4B3A22', expert: '#3E2C55', extreme: '#522D43',
    },
  },
  rose: {
    background: '#FFF5F6', surface: '#FFFFFF', textPrimary: '#2C0B13', textSecondary: '#6F5058',
    accent: '#C45A71', onAccent: '#FFFFFF', highlightText: '#C45A71', border: '#EBD5DA', shadow: '#49323A', disabled: '#AB989D', selectedCell: '#F5DDE2', peerCell: '#FCF0F2',
    matchingCell: '#F5DDE2', error: '#B42332', success: '#357B5B', gridLine: '#EBD5DA', boxLine: '#72545D',
    pageGradient: ['#FEF5F6', '#FEF3F1'] as const,
    resumeGradient: ['#E8879B', '#C45A71'] as const,
    difficultyCardGradients: {
      beginner: ['#EBF4EF', '#E7F4ED'], easy: ['#EAEDF6', '#E6EFF6'], medium: ['#F6EBE5', '#F7ECE6'],
      hard: ['#F5E5E8', '#FFFFFF'], expert: ['#F1E5E7', '#FFFFFF'], extreme: ['#F0E1E4', '#FEFEFE'],
    },
    difficultyAccents: {
      beginner: '#43885E', easy: '#347F93', medium: '#3F69A8', hard: '#B56F20', expert: '#8052A6', extreme: '#B64C78',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#DCEFE2', easy: '#DCEEF0', medium: '#E0E9F9', hard: '#F9E9D6', expert: '#EDE1F5', extreme: '#F6E0E9',
    },
  },
  sage: {
    background: '#EAF2E9', surface: '#FFFFFF', textPrimary: '#182A1F', textSecondary: '#566D61',
    accent: '#306B56', onAccent: '#FFFFFF', highlightText: '#306B56', border: '#D9E4D9', shadow: '#273A2F', disabled: '#98A99D', selectedCell: '#D2E6D7', peerCell: '#EFF6F0',
    matchingCell: '#D2E6D7', error: '#AE3D32', success: '#306B56', gridLine: '#D9E4D9', boxLine: '#526B5C',
    pageGradient: ['#E9F1E4', '#F9FAF5'] as const,
    resumeGradient: ['#58AB84', '#306B56'] as const,
    difficultyCardGradients: {
      beginner: ['#E9F3EA', '#E8F4EA'], easy: ['#E4EEE6', '#E3F0E6'], medium: ['#F2EEE3', '#F3EFE3'],
      hard: ['#E5E9EA', '#FFFFFF'], expert: ['#F4EDE7', '#FFFFFD'], extreme: ['#E9ECE5', '#FEFEFE'],
    },
    difficultyAccents: {
      beginner: '#387B55', easy: '#2F8090', medium: '#406A9E', hard: '#A86F2A', expert: '#795E94', extreme: '#A95476',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#D9EBDD', easy: '#D8EBEC', medium: '#DCE7F3', hard: '#F1E6D4', expert: '#E8E0EF', extreme: '#F2E0E8',
    },
  },
} as const;

export type ThemeId = keyof typeof themes;
export type ThemeColors = (typeof themes)[ThemeId];
export const colors = themes.default;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  card: 20,
  control: 14,
} as const;
