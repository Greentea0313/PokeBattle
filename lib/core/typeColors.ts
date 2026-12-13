// Type colors for badges and the sprite fallback circle (EX-13). Text is white or dark for contrast.
import type { TypeName } from './types';

export const TYPE_COLORS: Record<TypeName, { bg: string; fg: string }> = {
  normal: { bg: '#9fa19f', fg: '#111827' },
  fire: { bg: '#e62829', fg: '#ffffff' },
  water: { bg: '#2980ef', fg: '#ffffff' },
  electric: { bg: '#fac000', fg: '#111827' },
  grass: { bg: '#3fa129', fg: '#ffffff' },
  ice: { bg: '#3dcef3', fg: '#111827' },
  fighting: { bg: '#ff8000', fg: '#111827' },
  poison: { bg: '#9141cb', fg: '#ffffff' },
  ground: { bg: '#915121', fg: '#ffffff' },
  flying: { bg: '#81b9ef', fg: '#111827' },
  psychic: { bg: '#ef4179', fg: '#ffffff' },
  bug: { bg: '#91a119', fg: '#ffffff' },
  rock: { bg: '#afa981', fg: '#111827' },
  ghost: { bg: '#704170', fg: '#ffffff' },
  dragon: { bg: '#5060e1', fg: '#ffffff' },
  dark: { bg: '#624d4e', fg: '#ffffff' },
  steel: { bg: '#60a1b8', fg: '#ffffff' },
  fairy: { bg: '#ef70ef', fg: '#111827' },
};
