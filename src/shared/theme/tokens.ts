export const themes = {
  default: {
    background: '#F2F4FA', surface: '#FFFFFF', textPrimary: '#28303E', textSecondary: '#697386',
    accent: '#075CE5', border: '#CCD3E0', disabled: '#A8AFBC', selectedCell: '#DCEAFF', peerCell: '#EFF5FF',
    matchingCell: '#DCEAFF', error: '#B42332', success: '#2F7A55', gridLine: '#CCD3E0', boxLine: '#34435C',
  },
  midnight: {
    background: '#131725', surface: '#222D49', textPrimary: '#E8EAED', textSecondary: '#9A9EA7',
    accent: '#265EE8', border: '#34425F', disabled: '#788598', selectedCell: '#263B65', peerCell: '#1B2841',
    matchingCell: '#263B65', error: '#FF707A', success: '#55C792', gridLine: '#34425F', boxLine: '#9AABC8',
  },
  rose: {
    background: '#FFF5F6', surface: '#FFFFFF', textPrimary: '#2C0B13', textSecondary: '#6F5058',
    accent: '#C45A71', border: '#EBD5DA', disabled: '#AB989D', selectedCell: '#F5DDE2', peerCell: '#FCF0F2',
    matchingCell: '#F5DDE2', error: '#B42332', success: '#357B5B', gridLine: '#EBD5DA', boxLine: '#72545D',
  },
  sage: {
    background: '#EAF2E9', surface: '#FFFFFF', textPrimary: '#182A1F', textSecondary: '#566D61',
    accent: '#306B56', border: '#D9E4D9', disabled: '#98A99D', selectedCell: '#D2E6D7', peerCell: '#EFF6F0',
    matchingCell: '#D2E6D7', error: '#AE3D32', success: '#306B56', gridLine: '#D9E4D9', boxLine: '#526B5C',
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
