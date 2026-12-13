// Dark only. Colors from the spec.
export const color = {
  bg: '#0b0d12',
  card: '#141821',
  card2: '#1a1f2b',
  border: '#2a3140',
  ink: '#eef1f6',
  text: '#c4cad6',
  muted: '#8a93a6',
  red: '#e2483d', // accent: the red string
  gold: '#f2c14e', // the gold pin
  green: '#3fbf74', // yes
  onGreen: '#06120b',
  onGold: '#1a1405',
} as const;

export const heatColor: Record<string, string> = {
  strong: '#5fd38f',
  some: '#f2c14e',
  rumor: '#b99cff',
  longshot: '#8a93a6',
  denied: '#ff7a6e',
  crew: '#6ec3ff',
};

export const font = {
  head: 'Oswald_700Bold',
  headMed: 'Oswald_500Medium',
  body: 'Inter_400Regular',
  bodyMed: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const radius = 14;
/** Minimum tap target, in points. */
export const TAP = 44;
