import { describe, expect, it } from 'vitest';
import { focusText, natureText } from './statLabels';

describe('stat labels (FR-07-03, FR-07-04)', () => {
  it('writes natures with the raised and lowered stats', () => {
    expect(natureText({ ko: '명랑', up: 'spe', down: 'spa' })).toBe('명랑: 스피드↑ 특수공격↓');
    expect(natureText({ ko: '겁쟁이', up: 'spe', down: 'atk' })).toBe('겁쟁이: 스피드↑ 공격↓');
    expect(natureText({ ko: '성실', up: null, down: null })).toBe('성실: 능력 변화 없음');
  });

  it('writes the stat-point direction', () => {
    expect(focusText(['atk', 'spe'])).toBe('공격·스피드 중심');
    expect(focusText(['hp', 'def', 'spd'])).toBe('HP·방어·특수방어 중심');
    expect(focusText([])).toBe('고르게 배분');
  });
});
