// FR-10-01, FR-10-04: data-basis wording is built from data/version.json, never typed by hand.
import type { DataVersion } from './types';

export function dataBadge(version: DataVersion): string {
  return `레귤레이션 ${version.regulation} · 시즌 ${version.season} · ${formatDate(version.sourceDate)} 데이터 기준`;
}

export function coOccurrenceNote(version: DataVersion): string {
  const supplemented = version.coOccurrenceSeason !== version.season;
  return `함께 쓰는 비율은 상위권 팀 공개 데이터 시즌 ${version.coOccurrenceSeason} 기준${supplemented ? `(시즌 ${version.season} 자료가 부족해 보충)` : ''}이에요. 수집일 ${formatDate(version.collectedAt)}.`;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}
