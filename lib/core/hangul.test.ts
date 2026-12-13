import { describe, expect, it } from 'vitest';
import { isChosungQuery, normalizeSearchText, toChosung } from './hangul';

describe('hangul helpers', () => {
  it('extracts initial consonants and keeps bare consonants', () => {
    expect(toChosung('한카리아스')).toBe('ㅎㅋㄹㅇㅅ');
    expect(toChosung('메가한카리아스Z')).toBe('ㅁㄱㅎㅋㄹㅇㅅ');
    expect(toChosung('ㄲ꼬부기')).toBe('ㄲㄲㅂㄱ');
  });

  it('detects 초성-only queries', () => {
    expect(isChosungQuery('ㅎㅋ')).toBe(true);
    expect(isChosungQuery(' ㅎ ㅋ ')).toBe(true);
    expect(isChosungQuery('한ㅋ')).toBe(false);
    expect(isChosungQuery('')).toBe(false);
  });

  it('ignores spaces, width and case', () => {
    expect(normalizeSearchText(' 메가 한카리아스Ｚ ')).toBe('메가한카리아스z');
  });
});
