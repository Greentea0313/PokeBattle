'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import pokemonData from '@/data/pokemon.json';
import versionData from '@/data/version.json';
import { requestRecommendation, RETRY_COOLDOWN_MS, type RecommendOutcome } from '@/lib/client/recommendClient';
import { sameSpecies } from '@/lib/client/search';
import { dataBadge } from '@/lib/core/dataLabel';
import type { Recommendation } from '@/lib/core/recommendation';
import type { DataVersion, Pokemon } from '@/lib/core/types';
import InstallPrompt from './InstallPrompt';
import OfflineNotice, { useOnline } from './OfflineNotice';
import PokemonSprite from './PokemonSprite';
import PopularPicker from './PopularPicker';
import RecommendProgress from './RecommendProgress';
import ResultView from './ResultView';
import SearchBox from './SearchBox';

const pokemon = pokemonData as unknown as Pokemon[];
const version = versionData as DataVersion;
const MAX_PICKS = 2;

type Phase = 'input' | 'loading' | 'result';
type Problem = { message: string; reload?: boolean } | null;

/** SCR-01 → SCR-02 → SCR-03 with RecommendController behaviour (UC-01, UC-02, UC-06). */
export default function HomeApp() {
  const byId = useMemo(() => new Map(pokemon.map((p) => [p.id, p])), []);
  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('input');
  const [result, setResult] = useState<Recommendation | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const abortRef = useRef<AbortController | null>(null);
  const online = useOnline();

  const wait = Math.max(0, Math.ceil((waitUntil - now) / 1000));
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [wait]);

  // EX-03: a request in progress is cancelled when the connection drops.
  useEffect(() => {
    if (!online) abortRef.current?.abort();
  }, [online]);

  const pick = (id: string) => {
    setProblem(null);
    setSelected((current) => {
      if (current.includes(id) || current.length >= MAX_PICKS) return current;
      if (current.some((other) => sameSpecies(pokemon, other, id))) {
        setProblem({ message: '같은 종의 다른 모습은 함께 고를 수 없어요.' });
        return current;
      }
      return [...current, id];
    });
  };

  const handle = useCallback((outcome: RecommendOutcome, startedAt: number) => {
    const at = Date.now();
    setNow(at);
    setWaitUntil(Math.max(at, startedAt) + RETRY_COOLDOWN_MS);
    switch (outcome.kind) {
      case 'ok':
        setResult(outcome.result);
        setPhase('result');
        window.scrollTo({ top: 0 });
        return;
      case 'rate_limited':
        setWaitUntil(at + outcome.retryAfter * 1000);
        setProblem({ message: `잠시 후 다시 시도해 주세요(${outcome.retryAfter}초).` });
        break;
      case 'version_mismatch':
        setProblem({ message: outcome.message, reload: true });
        break;
      case 'offline':
        setProblem({ message: '인터넷에 연결되면 추천을 받을 수 있어요.' });
        break;
      case 'timeout':
        setProblem({ message: '응답이 너무 늦어요. 잠시 뒤에 다시 시도해 주세요.' });
        break;
      default:
        setProblem({ message: outcome.message });
    }
    setPhase((p) => (p === 'loading' ? (result ? 'result' : 'input') : p));
  }, [result]);

  const recommend = async (retry = false) => {
    if (selected.length === 0 || wait > 0) return;
    setProblem(null);
    setPhase('loading');
    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = Date.now();
    const outcome = await requestRecommendation({ pokemon: selected, dataVersion: version.dataVersion, retry, signal: controller.signal });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    if (controller.signal.aborted && outcome.kind !== 'ok') {
      setPhase(result ? 'result' : 'input');
      return;
    }
    handle(outcome, startedAt);
  };

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase(result ? 'result' : 'input');
  };

  const badge = dataBadge(version);

  return (
    <>
      {!online && <OfflineNotice />}
      {problem && (
        <div role="alert" className="mb-4 flex items-center gap-3 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm">
          <p className="flex-1">{problem.message}</p>
          {problem.reload && (
            <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-danger px-3 py-1.5 text-white">
              새로고침
            </button>
          )}
        </div>
      )}
      {phase === 'loading' && <RecommendProgress onCancel={cancel} />}
      {phase === 'result' && result && (
        <ResultView
          result={result}
          byId={byId}
          badge={badge}
          retryWait={wait}
          onRetry={() => recommend(true)}
          onBack={() => {
            setPhase('input');
            setProblem(null);
          }}
        />
      )}
      <InstallPrompt visible={phase === 'result' && Boolean(result)} />
      {phase === 'input' && (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="inline-block rounded-full bg-surface-2 px-3 py-1 text-xs text-content-muted">{badge}</p>
            <h1 className="text-2xl font-bold">포켓몬 배틀 도우미</h1>
            <p className="text-content-muted">팀에 넣고 싶은 포켓몬 1~2마리를 고르면 나머지 팀원과 역할, 타입 약점을 알려 드려요.</p>
          </div>
          <SearchBox pokemon={pokemon} selected={selected} disabled={selected.length >= MAX_PICKS} onPick={pick} />
          <ul className="flex min-h-[3rem] flex-wrap gap-2" aria-label="고른 포켓몬">
            {selected.length === 0 && <li className="self-center text-sm text-content-muted">아직 고른 포켓몬이 없어요.</li>}
            {selected.map((id) => {
              const p = byId.get(id)!;
              return (
                <li key={id} className="flex items-center gap-1 rounded-full border border-line bg-surface py-0.5 pl-1 pr-2">
                  <PokemonSprite pokemon={p} size={36} />
                  <span className="text-sm font-medium">{p.nameKo}</span>
                  <button
                    type="button"
                    onClick={() => setSelected((current) => current.filter((x) => x !== id))}
                    aria-label={`${p.nameKo} 빼기`}
                    className="ml-1 rounded-full px-1.5 text-content-muted hover:bg-surface-2"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => recommend(false)}
            disabled={selected.length === 0 || wait > 0 || !online}
            className="w-full rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground disabled:opacity-50"
          >
            {wait > 0 ? `추천 받기 (${wait}초)` : '추천 받기'}
          </button>
          <PopularPicker pokemon={pokemon} selected={selected} disabled={selected.length >= MAX_PICKS} onPick={pick} />
        </section>
      )}
    </>
  );
}
