// Korean search helpers (FR-01-01, FR-01-07). Pure string functions shared by the data CLI and the browser.

const CHOSUNG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const SYLLABLE_START = 0xac00;
const SYLLABLE_END = 0xd7a3;

/** "메가한카리아스Z" → "ㅁㄱㅎㅋㄹㅇㅅ". Non-Hangul characters are dropped. */
export function toChosung(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= SYLLABLE_START && code <= SYLLABLE_END) {
      out += CHOSUNG[Math.floor((code - SYLLABLE_START) / 588)];
    } else if (CHOSUNG.includes(ch)) {
      out += ch;
    }
  }
  return out;
}

/** True when every character is a Hangul initial consonant (ㄱ..ㅎ), i.e. a 초성 query. */
export function isChosungQuery(text: string): boolean {
  const compact = normalizeSearchText(text);
  return compact.length > 0 && [...compact].every((ch) => CHOSUNG.includes(ch));
}

/**
 * Lowercase, NFKC, and drop whitespace so "메가 한카리아스" matches "메가한카리아스".
 * Compatibility jamo (ㄱ..ㅎ) are left alone: NFKC would turn them into conjoining jamo.
 */
export function normalizeSearchText(text: string): string {
  return text
    .replace(/[^\u3131-\u318e]/g, (ch) => ch.normalize('NFKC'))
    .toLowerCase()
    .replace(/\s+/g, '');
}
