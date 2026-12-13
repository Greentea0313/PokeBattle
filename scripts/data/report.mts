// MappingReport (SW-04 그림 2-6, FR-12-04): console summary of missing names and unmapped teammates.
import type { MappingReportData, NormalizeResult } from './normalize.mts';

export function hasMissing(report: MappingReportData): boolean {
  return Object.values(report.missing).some((list) => list.length > 0) || report.noMetadata.length > 0;
}

function top(counts: Record<string, number>, limit = 15): string {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => `${name}×${count}`)
    .join(', ');
}

export function formatReport(report: MappingReportData, result: Pick<NormalizeResult, 'pokemon' | 'version' | 'cooccurrence'>): string {
  const lines = [
    '── 매핑 리포트 ──',
    `데이터 버전: ${result.version.dataVersion}`,
    `포켓몬 ${result.pokemon.length}개(메가 ${result.pokemon.filter((p) => p.mega).length}개), 동시 등장 기준 ${result.cooccurrence.season} ${result.cooccurrence.teamCount}팀`,
  ];
  for (const [kind, list] of Object.entries(report.missing)) {
    lines.push(`한국어 이름 누락(${kind}): ${list.length ? list.join(', ') : '없음'}`);
  }
  if (report.noMetadata.length) lines.push(`메타데이터 폼 없음: ${report.noMetadata.join(', ')}`);
  if (report.megaWithoutForm.length) lines.push(`메가 폼 없음(건너뜀): ${report.megaWithoutForm.join(', ')}`);
  if (report.generated.length) lines.push(`규칙으로 만든 이름(확인 권장): ${report.generated.join(', ')}`);
  if (report.manualUsed.length) lines.push(`수동 매핑 사용: ${report.manualUsed.join(', ')}`);
  const unmapped = Object.keys(report.pokedbUnmapped).length;
  lines.push(`pokedb 폼 매핑 실패: ${unmapped ? top(report.pokedbUnmapped) : '없음'}`);
  lines.push(`pokedb 순위 밖 포켓몬(무시): ${Object.keys(report.pokedbOutsideRanking).length}종`);
  return lines.join('\n');
}
