'use client';

import { useEffect, useMemo, useState } from 'react';
import { checklistKey, readChecklist, writeChecklist } from '@/lib/client/checklist';
import { loadSetFile } from '@/lib/client/setsClient';
import { ABILITY_EFFECTS } from '@/lib/core/abilityModifier';
import { josa } from '@/lib/core/hangul';
import { focusText, natureText, STAT_LABELS } from '@/lib/core/statLabels';
import type { ClientSetFile, NatureUsage, TypeName } from '@/lib/core/types';
import GlossaryTooltip, { abilityGlossaryText, type GlossaryTermKey } from './GlossaryTooltip';
import TypeBadge from './TypeBadge';

interface Props {
  memberId: string;
  /** Set rank the API assigned so held items do not clash (FR-07-06); null when there is no set data. */
  setRank: number | null;
  inputIds: readonly string[];
  dataVersion: string;
  /** Mega stone name (English) when the member is a mega form: the item cannot change. */
  megaItem?: string | null;
  /** Items the other members hold in their assigned sets, to check alternatives (FR-07-06). */
  takenItems?: readonly { item: string; by: string }[];
  load?: typeof loadSetFile;
}

type State = { status: 'loading' } | { status: 'ready'; file: ClientSetFile } | { status: 'missing' };

/** SCR-04 (UC-07): the set in game input order with usage bars, alternatives and a checklist. */
export default function SetPanel({ memberId, setRank, inputIds, dataVersion, megaItem, takenItems = [], load = loadSetFile }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [rank, setShownRank] = useState(setRank ?? 1);
  const key = checklistKey(dataVersion, inputIds, memberId, rank);
  const [checked, setChecked] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    load(memberId, dataVersion).then((file) => {
      if (alive) setState(file ? { status: 'ready', file } : { status: 'missing' });
    });
    return () => {
      alive = false;
    };
  }, [memberId, dataVersion, load]);

  useEffect(() => setChecked(readChecklist(key)), [key]);

  const toggle = (item: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      writeChecklist(key, next);
      return next;
    });
  };

  const set = useMemo(() => (state.status === 'ready' ? state.file.sets.find((s) => s.rank === rank) ?? state.file.sets[0] : undefined), [state, rank]);

  if (state.status === 'loading') return <p className="text-content-muted">세트를 불러오는 중이에요…</p>;
  if (state.status === 'missing') return <p className="text-content-muted">세트를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>;
  const { file } = state;

  if (!set) {
    if (file.moves.length === 0 && file.items.length === 0) return <p className="text-content-muted">아직 충분한 데이터가 없어요.</p>;
    return (
      <div className="space-y-2">
        <p className="text-content-muted">세트를 만들 만큼 데이터가 많지 않아, 많이 쓰는 기술과 지닌물건만 보여 드려요.</p>
        <UsageList title="많이 쓰는 기술" items={file.moves} />
        <UsageList title="많이 쓰는 지닌물건" items={file.items} />
      </div>
    );
  }

  const natureDetail = (nature: NatureUsage) => {
    if (!nature.up || !nature.down) return `${nature.ko}: 능력치 보정이 없는 성격이에요.`;
    const up = STAT_LABELS[nature.up];
    const down = STAT_LABELS[nature.down];
    return `${nature.ko}: ${up}${josa(up, '가', '이')} 10% 오르고 ${down}${josa(down, '가', '이')} 10% 내려가요.`;
  };
  const abilityDetail = abilityGlossaryText(set.ability.name) ?? ABILITY_EFFECTS[set.ability.name]?.note;

  const rows: { id: string; step: string; help?: { term: GlossaryTermKey; detail?: string }; label: React.ReactNode; pct: number; note?: string }[] = [
    { id: 'ability', step: '특성', help: { term: 'ability', detail: abilityDetail }, label: set.ability.ko, pct: set.ability.pct },
    { id: 'nature', step: '성격', help: { term: 'nature', detail: natureDetail(set.nature) }, label: natureText(set.nature), pct: set.nature.pct },
    { id: 'spread', step: '능력 포인트', help: { term: 'spread' }, label: focusText(set.spread.focus), pct: set.spread.pct, note: '이 배분을 쓰는 비율' },
    {
      id: 'item',
      step: '지닌물건',
      label: set.item.ko,
      pct: set.item.pct,
      note: megaItem && set.item.name === megaItem ? '메가진화에 꼭 필요해요' : undefined,
    },
    ...set.moves.map((move, i) => ({
      id: `move:${move.name}`,
      step: i === 0 ? '기술' : '',
      label: <MoveLabel name={move.ko} type={move.type} />,
      pct: move.pct,
    })),
  ];

  return (
    <div className="space-y-3">
      {file.sets.length > 1 && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="세트 고르기">
          {file.sets.map((s) => (
            <button
              key={s.rank}
              type="button"
              aria-pressed={s.rank === rank}
              onClick={() => setShownRank(s.rank)}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${s.rank === rank ? 'border-primary bg-primary text-primary-foreground' : 'border-line bg-surface'}`}
            >
              {s.rank}위 세트{s.rank === setRank ? ' (추천)' : ''}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-content-muted">항목마다 상위권에서 가장 많이 쓰는 선택을 모은 세트예요. 순위는 지닌물건(메가진화는 능력 포인트) 기준이에요.</p>
      {rank !== (setRank ?? 1) && <ClashNote item={set.item} takenItems={takenItems} />}
      {file.sparse && <p className="text-xs text-content-muted">데이터가 적은 포켓몬이라 일부 항목은 참고만 해 주세요.</p>}
      <ol className="space-y-1.5" aria-label="게임 입력 순서">
        {rows.map((row) => (
          <li key={row.id} className="grid grid-cols-[4.5rem_1fr] items-center gap-x-2">
            <span className="text-xs text-content-muted">{row.step}</span>
            <label className="flex min-w-0 items-center gap-2">
              <input type="checkbox" checked={checked.has(row.id)} onChange={() => toggle(row.id)} className="h-4 w-4 shrink-0 accent-primary" />
              <span className={`min-w-0 flex-1 ${checked.has(row.id) ? 'text-content-muted line-through' : ''}`}>
                <span className="flex flex-wrap items-center gap-1">
                  {row.label}
                  {row.help && <GlossaryTooltip term={row.help.term} detail={row.help.detail} />}
                </span>
                <UsageBar pct={row.pct} note={row.note} />
              </span>
            </label>
          </li>
        ))}
      </ol>
      {checked.size > 0 && (
        <button type="button" onClick={() => { setChecked(new Set()); writeChecklist(key, new Set()); }} className="text-xs text-content-muted underline">
          체크 지우기
        </button>
      )}
    </div>
  );
}

function ClashNote({ item, takenItems }: { item: { name: string; ko: string }; takenItems: readonly { item: string; by: string }[] }) {
  const clash = takenItems.find((t) => t.item === item.name);
  if (clash) {
    return (
      <p role="alert" className="text-xs font-medium text-danger">
        이 세트의 {item.ko}{josa(item.ko, '는', '은')} {clash.by}의 지닌물건과 겹쳐요. 한 팀에 같은 지닌물건은 하나만 쓸 수 있어요.
      </p>
    );
  }
  return <p className="text-xs text-content-muted">다른 세트예요. 지닌물건이 다른 팀원과 겹치지 않아요.</p>;
}

function MoveLabel({ name, type }: { name: string; type: TypeName | null }) {
  return (
    <>
      {type && <TypeBadge type={type} size="xs" />}
      <span>{name}</span>
    </>
  );
}

function UsageBar({ pct, note }: { pct: number; note?: string }) {
  const width = Math.max(0, Math.min(100, pct));
  return (
    <span className="mt-0.5 flex items-center gap-2 text-xs text-content-muted">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <span className="block h-full rounded-full bg-primary/70" style={{ width: `${width}%` }} />
      </span>
      <span className="w-24 shrink-0 text-right tabular-nums">
        {note ? `${note} ` : '사용률 '}
        {pct.toFixed(1)}%
      </span>
    </span>
  );
}

function UsageList({ title, items }: { title: string; items: ClientSetFile['moves'] | ClientSetFile['items'] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="text-xs font-semibold">{title}</h4>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.name}>
            <span className="flex items-center gap-1">{'type' in item ? <MoveLabel name={item.ko} type={item.type} /> : item.ko}</span>
            <UsageBar pct={item.pct} />
          </li>
        ))}
      </ul>
    </div>
  );
}
