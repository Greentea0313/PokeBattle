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

describe('josa', () => {
  it('picks the particle from the last syllable', async () => {
    const { josa } = await import('./hangul');
    expect(josa('한카리아스', '와', '과')).toBe('와');
    expect(josa('누리레느', '와', '과')).toBe('와');
    expect(josa('아머까오', '를', '을')).toBe('를');
    expect(josa('블래키', '는', '은')).toBe('는');
    expect(josa('킬가르도', '와', '과')).toBe('와');
    expect(josa('따라큐', '와', '과')).toBe('와');
    expect(josa('타부자고', '와', '과')).toBe('와');
    expect(josa('윈디(히스이의 모습)', '와', '과')).toBe('와');
    expect(josa('메가한카리아스Z', '와', '과')).toBe('와');
    expect(josa('대검귀(히스이의 모습)', '와', '과')).toBe('와');
    expect(josa('하마돈', '와', '과')).toBe('과');
  });
});
