// Korean wording for natures and stat-point directions (FR-07-03, FR-07-04).
import type { NatureUsage, StatKey } from './types';

export const STAT_LABELS: Record<StatKey, string> = {
  hp: 'HP',
  atk: '공격',
  def: '방어',
  spa: '특수공격',
  spd: '특수방어',
  spe: '스피드',
};

/** "명랑: 스피드↑ 특수공격↓", or "성실: 능력 변화 없음" for a neutral nature. */
export function natureText(nature: Pick<NatureUsage, 'ko' | 'up' | 'down'>): string {
  if (!nature.up || !nature.down) return `${nature.ko}: 능력 변화 없음`;
  return `${nature.ko}: ${STAT_LABELS[nature.up]}↑ ${STAT_LABELS[nature.down]}↓`;
}

/** "공격·스피드 중심", or "고르게 배분" when no stat stands out. */
export function focusText(focus: readonly StatKey[]): string {
  return focus.length ? `${focus.map((s) => STAT_LABELS[s]).join('·')} 중심` : '고르게 배분';
}
