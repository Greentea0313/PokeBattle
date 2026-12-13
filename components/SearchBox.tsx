'use client';

import { useId, useMemo, useState } from 'react';
import { searchPokemon } from '@/lib/client/search';
import type { Pokemon } from '@/lib/core/types';
import PokemonSprite from './PokemonSprite';
import TypeBadge from './TypeBadge';

interface Props {
  pokemon: readonly Pokemon[];
  selected: readonly string[];
  disabled?: boolean;
  onPick: (id: string) => void;
}

/** SCR-01 search with an ARIA combobox: ↑↓ move, Enter picks, Esc closes (FR-01-06). */
export default function SearchBox({ pokemon, selected, disabled, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const results = useMemo(() => searchPokemon(pokemon, query, selected), [pokemon, query, selected]);
  const showList = open && query.trim().length > 0;

  const pick = (id: string) => {
    onPick(id);
    setQuery('');
    setActive(0);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (event.key === 'Enter') {
      if (showList && results[active]) {
        event.preventDefault();
        pick(results[active].id);
      }
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="mb-1 block text-sm font-medium">
        포켓몬 이름
      </label>
      <input
        id={`${listId}-input`}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${results[active].id}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={disabled ? '2마리까지 고를 수 있어요' : '예: 한카리아스, ㅎㅋㄹ'}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:bg-surface-2"
      />
      {showList && (
        <ul id={listId} role="listbox" className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-content-muted">레귤레이션 M-C에서 찾을 수 없어요.</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${p.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(p.id)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 ${i === active ? 'bg-primary/10' : ''}`}
            >
              <PokemonSprite pokemon={p} size={40} />
              <span className="flex-1 font-medium">{p.nameKo}</span>
              <span className="flex gap-1">
                {p.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
