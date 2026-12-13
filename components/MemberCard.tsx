'use client';

import { useState } from 'react';
import { josa } from '@/lib/core/hangul';
import { ROLE_LABELS, TYPE_LABELS, type TeamMember } from '@/lib/core/recommendation';
import type { Pokemon } from '@/lib/core/types';
import GlossaryTooltip from './GlossaryTooltip';
import PokemonSprite from './PokemonSprite';
import SetPanel from './SetPanel';
import TypeBadge from './TypeBadge';

/** One of the six result cards (UC-06, FR-06-01~04). Evidence numbers stay inside 자세히 보기. */
export interface CardContext {
  inputIds: readonly string[];
  dataVersion: string;
  /** Assigned held items of the whole team, with the holder's Korean name. */
  teamItems: readonly { id: string; item: string; by: string }[];
}

export default function MemberCard({ member, pokemon, inputNames, context }: { member: TeamMember; pokemon: Pokemon; inputNames: string; context: CardContext }) {
  const [setOpen, setSetOpen] = useState(false);
  const role = ROLE_LABELS[member.role];
  const share = member.evidence ? Math.round(member.evidence.coOccurrence * 100) : 0;
  return (
    <article className="rounded-xl border border-line bg-surface p-4 shadow-sm" aria-label={pokemon.nameKo}>
      <header className="flex items-center gap-3">
        <PokemonSprite pokemon={pokemon} size={64} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold">{pokemon.nameKo}</h3>
            {member.isInput && <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">내가 고른 포켓몬</span>}
          </div>
          <div className="flex gap-1">
            {pokemon.types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
          </div>
        </div>
      </header>
      <p className="mt-3 text-sm">
        <span className="mr-1.5 rounded-full bg-content px-2 py-0.5 text-xs font-semibold text-surface">{role.ko}</span>
        <span className="text-content-muted">{role.description}</span>
        <GlossaryTooltip term="role" />
      </p>
      <p className="mt-2 text-sm leading-relaxed">{member.reason}</p>
      <details className="mt-3 text-sm" onToggle={(event) => setSetOpen((event.currentTarget as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer font-medium text-primary">추천 세트</summary>
        <div className="mt-2">
          {setOpen && (
            <SetPanel memberId={member.id} setRank={member.setRank} inputIds={context.inputIds} dataVersion={context.dataVersion} megaItem={pokemon.mega?.item ?? null} takenItems={context.teamItems.filter((t) => t.id !== member.id)} />
          )}
        </div>
      </details>
      {!member.isInput && member.evidence && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-primary">자세히 보기(근거)</summary>
          <div className="mt-2 space-y-2">
            {member.evidence.sparse ? (
              <p>{inputNames}의 상위권 팀 자료가 적어서, 함께 자주 쓰이는 포켓몬 순위로 골랐어요.</p>
            ) : (
              <div>
                <p>
                  상위권 팀의 {share}%가 {inputNames}{josa(inputNames, '와', '과')} 함께 써요.
                </p>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${share}%`}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, share)}%` }} />
                </div>
              </div>
            )}
            {member.evidence.covers.length > 0 && (
              <p>
                고른 포켓몬의 약점 중 {member.evidence.covers.map((t) => TYPE_LABELS[t]).join('·')} 타입 공격을 반감 이하로 받아요.
              </p>
            )}
            {member.ability && <p className="text-content-muted">특성: {member.ability.ko}</p>}
          </div>
        </details>
      )}
    </article>
  );
}
