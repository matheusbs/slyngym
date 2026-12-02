// Paletas de cor do SlynGym. As duas têm as MESMAS chaves; o tema escolhe uma em index.js.
// Contraste conferido (WCAG 2.1 AA): texto ≥ 4,5:1; bordas de campos (`inputBorder`) ≥ 3:1.

export const escura = {
  bg: '#0B0D10',
  surface: '#151921',
  surfaceRaised: '#1C222C',
  border: '#232A35',
  borderStrong: '#2F3845',
  inputBorder: '#6B7788',

  text: '#F4F6F8',
  textSecondary: '#A8B2C0',
  textMuted: '#8591A1',

  accent: '#C6FF3D',
  onAccent: '#0B0D10',
  accentSoft: 'rgba(198, 255, 61, 0.12)',
  accentPressed: 'rgba(198, 255, 61, 0.28)',
  accentHover: '#D6FF73',

  danger: '#FF5A5F',
  dangerSoft: 'rgba(255, 90, 95, 0.12)',
  warning: '#FFB020',

  scrim: 'rgba(0, 0, 0, 0.6)',
  hover: 'rgba(255, 255, 255, 0.06)',
  ripple: 'rgba(255, 255, 255, 0.16)',
  rippleOnAccent: 'rgba(0, 0, 0, 0.18)',
  focus: '#C6FF3D',
};

export const clara = {
  bg: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceRaised: '#EEF1F5',
  border: '#DDE2E9',
  borderStrong: '#C3CBD6',
  inputBorder: '#6B7685',

  text: '#11151B',
  textSecondary: '#445063',
  textMuted: '#5E6A7A',

  accent: '#3A7500',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(58, 117, 0, 0.10)',
  accentPressed: 'rgba(58, 117, 0, 0.22)',
  accentHover: '#2F6000',

  danger: '#C62828',
  dangerSoft: 'rgba(198, 40, 40, 0.10)',
  warning: '#A15C00',

  scrim: 'rgba(0, 0, 0, 0.4)',
  hover: 'rgba(0, 0, 0, 0.05)',
  ripple: 'rgba(0, 0, 0, 0.12)',
  rippleOnAccent: 'rgba(255, 255, 255, 0.28)',
  focus: '#2F6000',
};
