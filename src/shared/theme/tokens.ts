export const themes = {
  default: {
    background: '#F4F5F9', surface: '#FFFFFF', textPrimary: '#28303E', textSecondary: '#697386',
    accent: '#1B6CFB', onAccent: '#FFFFFF', highlightText: '#1C61FC', border: '#CCD3E0', shadow: '#202B3E', disabled: '#A8AFBC', selectedCell: '#E4EDFD', peerCell: '#ECF3FB',
    matchingCell: '#DCEAFF', error: '#B42332', success: '#2F7A55', gridLine: '#CCD3E0', boxLine: '#34435C',
    pageGradient: ['#EFF4F7', '#F4F5F9'] as const,
    resumeGradient: ['#3D8BFF', '#1B6CFB'] as const,
    difficultyCardGradients: {
      beginner: ['#EAFBF0', '#F0FCF4'], easy: ['#E8F4FF', '#EFF8FF'], medium: ['#FFF7E2', '#FFFBF0'],
      hard: ['#FFEDE4', '#FFF5EF'], expert: ['#F2ECFC', '#F7F4FE'], extreme: ['#FDEBF7', '#FEF3FA'],
    },
    difficultyAccents: {
      beginner: '#339962', easy: '#2B93C4', medium: '#D98218', hard: '#E06420', expert: '#7C47CC', extreme: '#C944A6',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#D6F3DF', easy: '#D7EAF9', medium: '#FDE9C4', hard: '#FCE0D4', expert: '#EAE0FA', extreme: '#FADDF2',
    },
  },
  midnight: {
    background: '#0F1829', surface: '#1D2939', textPrimary: '#E8EAED', textSecondary: '#9A9EA7',
    accent: '#2DB8F3', onAccent: '#08101E', highlightText: '#38BDF8', border: '#2F3E56', shadow: '#000000', disabled: '#788598', selectedCell: '#1D5272', peerCell: '#1F354C',
    matchingCell: '#1D4666', error: '#FF707A', success: '#55C792', gridLine: '#2F3E56', boxLine: '#8AA1C1',
    pageGradient: ['#0F1626', '#0B1220'] as const,
    resumeGradient: ['#3FC4FA', '#26A9E8'] as const,
    difficultyCardGradients: {
      beginner: ['#143338', '#112A2F'], easy: ['#132B45', '#10243B'], medium: ['#342D25', '#2A241D'],
      hard: ['#37212D', '#2D1A24'], expert: ['#252444', '#1E1D38'], extreme: ['#2E1F3C', '#241830'],
    },
    difficultyAccents: {
      beginner: '#38C784', easy: '#38BDF8', medium: '#F59E28', hard: '#F97352', expert: '#A77BF0', extreme: '#F266CB',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#1D4A45', easy: '#154060', medium: '#4D3B22', hard: '#522930', expert: '#34325E', extreme: '#472B54',
    },
  },
  rose: {
    background: '#FEF4E8', surface: '#FFFFFF', textPrimary: '#1E2738', textSecondary: '#6B5B53',
    accent: '#EA6400', onAccent: '#FFFFFF', highlightText: '#E55E00', border: '#E9D6C5', shadow: '#493220', disabled: '#A6958A', selectedCell: '#FDE3B2', peerCell: '#FEEED5',
    matchingCell: '#FDE3B2', error: '#B42332', success: '#2F7A55', gridLine: '#E9D6C5', boxLine: '#634A3C',
    pageGradient: ['#FFF8ED', '#FEF2E4'] as const,
    resumeGradient: ['#FF851B', '#E55B00'] as const,
    difficultyCardGradients: {
      beginner: ['#E6EECF', '#DCE5BC'], easy: ['#FCE39C', '#FAD57C'], medium: ['#FDC376', '#FAAE58'],
      hard: ['#FC9669', '#FA7848'], expert: ['#E99C98', '#DF8380'], extreme: ['#E789AB', '#DC6E96'],
    },
    difficultyAccents: {
      beginner: '#387A45', easy: '#9B5D00', medium: '#A64600', hard: '#9E2B08', expert: '#7E2424', extreme: '#7C1E4B',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#F1F6E1', easy: '#FEF0C7', medium: '#FDE0B8', hard: '#FDD5C2', expert: '#F6D3D1', extreme: '#F5CADA',
    },
  },
  sage: {
    background: '#F3F4EE', surface: '#FFFFFF', textPrimary: '#182A1F', textSecondary: '#566D61',
    accent: '#21784D', onAccent: '#FFFFFF', highlightText: '#1C714A', border: '#D5E1D5', shadow: '#273A2F', disabled: '#95A69A', selectedCell: '#DBE6D8', peerCell: '#EAF1EA',
    matchingCell: '#D2E6D7', error: '#AE3D32', success: '#21784D', gridLine: '#D5E1D5', boxLine: '#2B6247',
    pageGradient: ['#EEF5ED', '#F3F4EE'] as const,
    resumeGradient: ['#338B60', '#1C6A44'] as const,
    difficultyCardGradients: {
      beginner: ['#E0EEDF', '#E8F3E7'], easy: ['#D7EAE6', '#E3F2EE'], medium: ['#EAE8CF', '#F1EFE0'],
      hard: ['#ECE1CF', '#F3EBDE'], expert: ['#DEE3DD', '#E8ECE7'], extreme: ['#E9DFDE', '#F2E9E9'],
    },
    difficultyAccents: {
      beginner: '#338354', easy: '#2B7F71', medium: '#8F701F', hard: '#B8551E', expert: '#51794B', extreme: '#9E4768',
    },
    difficultyBadgeBackgrounds: {
      beginner: '#C4E1C3', easy: '#C2DFDA', medium: '#E0DBB1', hard: '#EACFBA', expert: '#D0DBD0', extreme: '#E4CFD4',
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
