'use client';

import { useEffect, useId, useRef, useState } from 'react';
import glossaryData from '@/data/glossary.json';

export type GlossaryTermKey = keyof typeof glossaryData.terms;

interface GlossarySchema {
  terms: Record<GlossaryTermKey, { label: string; text: string }>;
  abilities: Record<string, string>;
}

const glossary = glossaryData as GlossarySchema;

/** Look up a one-line Korean effect description for an ability (FR-09-02, FR-09-03). */
export function abilityGlossaryText(abilityName: string): string | undefined {
  return glossary.abilities[abilityName];
}

interface Props {
  term: GlossaryTermKey;
  /** Optional contextual detail shown ahead of or alongside the base term text (FR-09-02). */
  detail?: string;
}

/** UC-09 glossary popover: opens on click/Enter, closes on Esc or outside tap (FR-09-01~03). */
export default function GlossaryTooltip({ term, detail }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();
  const entry = glossary.terms[term];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span ref={rootRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? tipId : undefined}
        aria-label={`${entry.label} 도움말`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-line bg-surface-2 text-[11px] font-semibold leading-none text-content-muted hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        ?
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-surface p-2.5 text-left text-xs font-normal leading-relaxed text-content shadow-md"
        >
          {detail ? (
            <>
              <span className="block font-medium">{detail}</span>
              <span className="mt-1 block text-content-muted">{entry.text}</span>
            </>
          ) : (
            entry.text
          )}
        </span>
      )}
    </span>
  );
}
