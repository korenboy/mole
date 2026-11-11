export const colors = {
  bg: '#0B0B0D',
  surface: '#16161A',
  raised: '#1F1F25',
  border: '#2E2E36',
  text: '#EDE6D6',
  muted: '#A8A196',
  accent: '#C8102E',
  accentPressed: '#9E0D25',
  onAccent: '#FFF6E8',
  amber: '#E0A526',
  success: '#4CAF7A',
  danger: '#E5484D',
  paper: '#E9E1CF',
  paperDark: '#D8CFB8',
  ink: '#1A1A1A',
  inkMuted: '#5A5448',
  overlay: 'rgba(0,0,0,0.72)',
  transparent: 'transparent',
} as const;

export type ColorName = keyof typeof colors;
