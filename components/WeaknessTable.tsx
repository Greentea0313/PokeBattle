'use client';

import { useMemo, useState } from 'react';
import { ABILITY_EFFECTS } from '@/lib/core/abilityModifier';
import { TYPE_LABELS } from '@/lib/core/recommendation';
import type { Pokemon, TypeName } from '@/lib/core/types';
import { analyzeWeakness, type WeaknessMember } from '@/lib/core/weakness';
import GlossaryTooltip from './GlossaryTooltip';
import TypeBadge from './TypeBadge';

export interface WeaknessInput {
  pokemon: Pokemon;
  ability: { name: string; ko: string } | null;
}

const COLUMNS = [
  { key: 'quad', label: '4배' },
  { key: 'double', label: '2배' },
  { key: 'half', label: '반감' },
  { key: 'quarter', label: '1/4' },
  { key: 'immune', label: '무효' },
] as const;

/** UC-08 type weakness summary (FR-08-01~06). */
export default function WeaknessTable({ members }: { members: readonly WeaknessInput[] }) {
  const [open, setOpen] = useState<TypeName | null>(null);
  const summary = useMemo(
    () => analyzeWeakness(members.map<WeaknessMember>((m) => ({ id: m.pokemon.id, types: m.pokemon.types, ability: m.ability?.name ?? null }))),
    [members],
  );
  const byId = new Map(members.map((m) => [m.pokemon.id, m]));
  const notes = members
    .filter((m) => m.ability && ABILITY_EFFECTS[m.ability.name])
    .map((m) => ({ id: m.pokemon.id, text: `${m.pokemon.nameKo} — ${ABILITY_EFFECTS[m.ability!.name].note}` }));

  return (
    <section aria-labelledby="weakness-title" className="space-y-3">
      <h2 id="weakness-title" className="flex items-center text-lg font-bold">
        <span>팀 타입 약점</span>
        <GlossaryTooltip term="multiplier" />
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">주의할 타입</span>
        {summary.warnings.length ? summary.warnings.map((t) => <TypeBadge key={t} type={t} />) : <span className="text-content-muted">크게 겹치는 약점이 없어요</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">든든한 타입</span>
        {summary.solid.length ? summary.solid.map((t) => <TypeBadge key={t} type={t} />) : <span className="text-content-muted">없음</span>}
      </div>
      <p className="text-xs text-content-muted">
        칸의 숫자는 그 타입 공격을 받을 때 해당하는 팀원 수예요. 빨강은 약점 3마리 이상인데 막아 줄 팀원이 없는 타입, 노랑은 약점 2마리 이상인 타입이에요. 타입을 누르면 막아 줄 팀원을 보여 줘요.
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-center text-sm">
          <thead className="bg-surface-2 text-xs">
            <tr>
              <th scope="col" className="px-2 py-1.5 text-left">
                공격 타입
              </th>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" className="px-1 py-1.5">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((row) => {
              const tone = row.highlight === 'red' ? 'bg-danger/15' : row.highlight === 'yellow' ? 'bg-warning/15' : '';
              const adjusted = row.members.some((m) => m.adjusted);
              return (
                <tr key={row.type} className={`border-t border-line ${tone}`} data-highlight={row.highlight ?? undefined}>
                  <th scope="row" className="px-2 py-1 text-left font-normal">
                    <button
                      type="button"
                      onClick={() => setOpen(open === row.type ? null : row.type)}
                      aria-expanded={open === row.type}
                      className="flex items-center gap-1"
                    >
                      <TypeBadge type={row.type} />
                      {adjusted && (
                        <span className="text-xs text-primary" title="특성으로 바뀐 칸이 있어요">
                          ✦
                        </span>
                      )}
                    </button>
                    {open === row.type && (
                      <p className="mt-1 text-xs text-content-muted">
                        {row.coveredBy.length
                          ? `${TYPE_LABELS[row.type]} 공격을 막아 줄 팀원: ${row.coveredBy.map((id) => byId.get(id)?.pokemon.nameKo).join(', ')}`
                          : `${TYPE_LABELS[row.type]} 공격을 반감 이하로 받는 팀원이 없어요.`}
                      </p>
                    )}
                  </th>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className={`px-1 py-1 tabular-nums ${row[c.key] === 0 ? 'text-content-muted/50' : 'font-semibold'}`}>
                      {row[c.key] || '·'}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <ul className="space-y-0.5 text-xs text-content-muted">
          {notes.map((n) => (
            <li key={n.id}>✦ {n.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
