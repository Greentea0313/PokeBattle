'use client';

import { useMemo, useState } from 'react';
import { TYPE_LABELS } from '@/lib/core/recommendation';
import { TYPES, type Pokemon, type TypeName } from '@/lib/core/types';
import PokemonSprite from './PokemonSprite';

const SHOWN = 24;

/** FR-01-08: most used Pokémon with a type filter, for picking by picture. */
export default function PopularPicker({ pokemon, selected, disabled, onPick }: { pokemon: readonly Pokemon[]; selected: readonly string[]; disabled?: boolean; onPick: (id: string) => void }) {
  const [type, setType] = useState<TypeName | null>(null);
  const shown = useMemo(
    () =>
      [...pokemon]
        .filter((p) => !type || p.types.includes(type))
        .sort((a, b) => a.usageRank - b.usageRank || Number(Boolean(a.mega)) - Number(Boolean(b.mega)))
        .slice(0, SHOWN),
    [pokemon, type],
  );
  return (
    <section aria-labelledby="popular-title" className="space-y-2">
      <h2 id="popular-title" className="text-sm font-semibold">
        많이 쓰이는 포켓몬
      </h2>
      <div className="flex flex-wrap gap-1" role="group" aria-label="타입으로 거르기">
        <FilterButton active={type === null} onClick={() => setType(null)}>
          전체
        </FilterButton>
        {TYPES.map((t) => (
          <FilterButton key={t} active={type === t} onClick={() => setType(type === t ? null : t)}>
            {TYPE_LABELS[t]}
          </FilterButton>
        ))}
      </div>
      <ul className="grid grid-cols-4 gap-1 sm:grid-cols-6">
        {shown.map((p) => {
          const picked = selected.includes(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                disabled={disabled || picked}
                onClick={() => onPick(p.id)}
                aria-pressed={picked}
                className="flex w-full flex-col items-center rounded-lg border border-transparent p-1 text-xs hover:border-line hover:bg-surface disabled:opacity-40"
              >
                <PokemonSprite pokemon={p} size={56} />
                <span className="line-clamp-2 text-center leading-tight">{p.nameKo}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-2 py-0.5 text-xs ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-line bg-surface'}`}
    >
      {children}
    </button>
  );
}
