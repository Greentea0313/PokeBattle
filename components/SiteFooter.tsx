// FR-10-02~04: sources, the co-occurrence season and the unofficial notice on every screen, worded from data/version.json.
import Link from 'next/link';
import versionData from '@/data/version.json';
import { coOccurrenceNote } from '@/lib/core/dataLabel';
import type { DataVersion } from '@/lib/core/types';

const version = versionData as DataVersion;

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface px-4 py-6 text-xs leading-relaxed text-content-muted">
      <div className="mx-auto max-w-3xl space-y-1">
        <p className="font-medium text-content">비공식 팬 프로젝트예요. 게임 회사와 관계가 없어요.</p>
        <p>
          데이터 출처:{' '}
          <a className="underline" href="https://championsbattledata.com/" target="_blank" rel="noreferrer">
            Pokemon Champions Battle Data
          </a>
          {' · '}
          <a className="underline" href="https://champs.pokedb.tokyo/" target="_blank" rel="noreferrer">
            배틀 데이터베이스 챔피언스
          </a>
          {' · '}
          <a className="underline" href="https://pokeapi.co/" target="_blank" rel="noreferrer">
            PokeAPI
          </a>
        </p>
        <p>{coOccurrenceNote(version)}</p>
        <p>
          <Link href="/about/" className="underline">
            소개·출처
          </Link>
        </p>
      </div>
    </footer>
  );
}
