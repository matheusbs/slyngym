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

// ---------- Estilo "vidro" (glassmorphism): superfícies translúcidas sobre um fundo colorido ----------
// As superfícies têm transparência (rgba): o desfoque (blur) vem do componente Vidro.

export const vidroEscura = {
  bg: '#080C18',
  surface: 'rgba(255, 255, 255, 0.07)',
  surfaceRaised: 'rgba(255, 255, 255, 0.12)',
  border: 'rgba(255, 255, 255, 0.14)',
  borderStrong: 'rgba(255, 255, 255, 0.26)',
  inputBorder: 'rgba(255, 255, 255, 0.55)',

  text: '#F5F7FF',
  textSecondary: '#BAC3DD',
  textMuted: '#98A3C2',

  accent: '#A5C8FF',
  onAccent: '#0A1226',
  accentSoft: 'rgba(165, 200, 255, 0.16)',
  accentPressed: 'rgba(165, 200, 255, 0.30)',
  accentHover: '#C2DAFF',

  danger: '#FF8A8F',
  dangerSoft: 'rgba(255, 138, 143, 0.16)',
  warning: '#FFC266',

  scrim: 'rgba(3, 6, 14, 0.55)',
  hover: 'rgba(255, 255, 255, 0.09)',
  ripple: 'rgba(255, 255, 255, 0.18)',
  rippleOnAccent: 'rgba(0, 0, 0, 0.16)',
  focus: '#A5C8FF',
  // cores das "manchas" luminosas do fundo
  orbe1: 'rgba(92, 120, 255, 0.55)',
  orbe2: 'rgba(168, 85, 247, 0.40)',
  orbe3: 'rgba(34, 211, 238, 0.30)',
};

export const vidroClara = {
  bg: '#E8EDF8',
  surface: 'rgba(255, 255, 255, 0.55)',
  surfaceRaised: 'rgba(255, 255, 255, 0.78)',
  border: 'rgba(255, 255, 255, 0.85)',
  borderStrong: 'rgba(16, 22, 43, 0.20)',
  inputBorder: '#59637F',

  text: '#10162B',
  textSecondary: '#414B69',
  textMuted: '#59637F',

  accent: '#1F4FD8',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(31, 79, 216, 0.10)',
  accentPressed: 'rgba(31, 79, 216, 0.22)',
  accentHover: '#183FB0',

  danger: '#C62828',
  dangerSoft: 'rgba(198, 40, 40, 0.10)',
  warning: '#A15C00',

  scrim: 'rgba(16, 22, 43, 0.35)',
  hover: 'rgba(16, 22, 43, 0.06)',
  ripple: 'rgba(16, 22, 43, 0.12)',
  rippleOnAccent: 'rgba(255, 255, 255, 0.28)',
  focus: '#183FB0',
  orbe1: 'rgba(99, 132, 255, 0.45)',
  orbe2: 'rgba(236, 130, 255, 0.35)',
  orbe3: 'rgba(56, 220, 200, 0.30)',
};
