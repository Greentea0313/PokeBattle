import type { Recommendation } from '@/lib/core/recommendation';
import type { Pokemon } from '@/lib/core/types';
import MemberCard from './MemberCard';
import WeaknessTable from './WeaknessTable';

interface Props {
  result: Recommendation;
  byId: ReadonlyMap<string, Pokemon>;
  badge: string;
  retryWait: number;
  onRetry: () => void;
  onBack: () => void;
}

/** SCR-03 (UC-06): badge, fallback banner, summary, six cards, tactics, weakness table. */
export default function ResultView({ result, byId, badge, retryWait, onRetry, onBack }: Props) {
  const members = result.team.filter((m) => byId.has(m.id));
  const inputs = members.filter((m) => m.isInput).map((m) => byId.get(m.id)!.nameKo);
  const inputNames = inputs.join('·');
  const context = {
    inputIds: members.filter((m) => m.isInput).map((m) => m.id),
    dataVersion: result.dataVersion,
    teamItems: members.filter((m) => m.item).map((m) => ({ id: m.id, item: m.item!.name, by: byId.get(m.id)!.nameKo })),
  };
  return (
    <section className="space-y-6">
      <p className="inline-block rounded-full bg-surface-2 px-3 py-1 text-xs text-content-muted">{badge}</p>
      {result.status === 'fallback' && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm sm:flex-row sm:items-center">
          <p className="flex-1">{result.notice}</p>
          <RetryButton wait={retryWait} onClick={onRetry} />
        </div>
      )}
      {result.status === 'ai' && result.notice && <p className="rounded-lg bg-surface-2 p-3 text-sm">{result.notice}</p>}
      <div className="space-y-2">
        <h1 className="text-xl font-bold">추천 팀</h1>
        <p className="leading-relaxed">{result.summary}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {members.map((m) => (
          <MemberCard key={m.id} member={m} pokemon={byId.get(m.id)!} inputNames={inputNames} context={context} />
        ))}
      </div>
      {result.tactics && (result.tactics.threats.length > 0 || result.tactics.leads.length > 0) && (
        <details className="rounded-xl border border-line bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-semibold">상세 전술 보기</summary>
          {result.tactics.threats.length > 0 && (
            <div className="mt-3 space-y-1">
              <h2 className="font-semibold">주요 상대 대응</h2>
              <ul className="list-disc space-y-1 pl-5">
                {result.tactics.threats.map((t, i) => (
                  <li key={`${i}-${t.opponent}`}>
                    <span className="font-medium">{t.opponent}</span>: {t.plan}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.tactics.leads.length > 0 && (
            <div className="mt-3 space-y-1">
              <h2 className="font-semibold">기본 선출 패턴</h2>
              <ul className="list-disc space-y-1 pl-5">
                {result.tactics.leads.map((lead) => (
                  <li key={lead}>{lead}</li>
                ))}
              </ul>
            </div>
          )}
        </details>
      )}
      <WeaknessTable members={members.map((m) => ({ pokemon: byId.get(m.id)!, ability: m.ability }))} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onBack} className="rounded-lg border border-line bg-surface px-4 py-2.5 font-medium">
          다른 포켓몬으로 다시 추천
        </button>
        {result.status === 'ai' && <RetryButton wait={retryWait} onClick={onRetry} label="같은 포켓몬으로 새로 추천 받기" />}
      </div>
    </section>
  );
}

function RetryButton({ wait, onClick, label = '다시 시도' }: { wait: number; onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={wait > 0} className="rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground disabled:opacity-50">
      {wait > 0 ? `${label} (${wait}초)` : label}
    </button>
  );
}
