'use client';

import { useState } from 'react';
import { TYPE_COLORS } from '@/lib/core/typeColors';
import type { Pokemon } from '@/lib/core/types';

/** Sprite with a type-colored circle when the image is missing or fails to load (EX-13). */
export default function PokemonSprite({ pokemon, size = 48 }: { pokemon: Pick<Pokemon, 'sprite' | 'types' | 'nameKo'>; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!pokemon.sprite || failed) {
    const [a, b = a] = pokemon.types;
    return (
      <span
        aria-hidden="true"
        className="inline-block shrink-0 rounded-full"
        style={{ width: size, height: size, background: `linear-gradient(135deg, ${TYPE_COLORS[a].bg} 50%, ${TYPE_COLORS[b].bg} 50%)` }}
      />
    );
  }
  return (
    // Static export without the image optimizer: a plain img with fixed size is enough for 96px sprites.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={pokemon.sprite}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 [image-rendering:pixelated]"
      onError={() => setFailed(true)}
    />
  );
}
