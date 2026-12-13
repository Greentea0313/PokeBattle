// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

afterEach(cleanup);
import pokemon from '@/data/pokemon.json';
import { loadSnapshot } from '@/functions/lib/data';
import { scoreCandidates } from '@/functions/lib/candidates';
import { buildFallback } from '@/functions/lib/fallback';
import { FALLBACK_NOTICE, type Recommendation } from '@/lib/core/recommendation';
import type { Pokemon } from '@/lib/core/types';
import ResultView from './ResultView';

const byId = new Map((pokemon as unknown as Pokemon[]).map((p) => [p.id, p]));
const snapshot = loadSnapshot();

function fallbackFor(ids: string[]): Recommendation {
  const { team, summary } = buildFallback(ids, scoreCandidates(ids, snapshot, snapshot.scoring), snapshot);
  return { status: 'fallback', dataVersion: snapshot.version.dataVersion, team, summary, notice: FALLBACK_NOTICE };
}

describe('ResultView (AT-05, AT-08)', () => {
  it('shows the fallback banner with 다시 시도, six cards and the input mark', () => {
    const onRetry = vi.fn();
    render(<ResultView result={fallbackFor(['garchomp'])} byId={byId} badge="배지" retryWait={0} onRetry={onRetry} onBack={() => {}} />);
    const banner = screen.getByRole('alert');
    expect(banner.textContent).toContain(FALLBACK_NOTICE);
    fireEvent.click(within(banner).getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.getAllByText('내가 고른 포켓몬')).toHaveLength(1);
    expect(screen.queryByText('상세 전술 보기')).toBeNull();
  });

  it('disables 다시 시도 during the cooldown', () => {
    render(<ResultView result={fallbackFor(['garchomp'])} byId={byId} badge="배지" retryWait={3} onRetry={() => {}} onBack={() => {}} />);
    expect((within(screen.getByRole('alert')).getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows tactics only for AI answers and the weakness table with highlights (FR-06-05, FR-08-03)', () => {
    const base = fallbackFor(['garchomp', 'primarina']);
    const ai: Recommendation = { ...base, status: 'ai', notice: undefined, tactics: { threats: [{ opponent: '아머까오', plan: '불꽃 기술로 맞서요.' }], leads: ['한카리아스 선봉'] } };
    const { container } = render(<ResultView result={ai} byId={byId} badge="배지" retryWait={0} onRetry={() => {}} onBack={() => {}} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('상세 전술 보기')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(18);
    expect(screen.getAllByText(/상위권 팀의 \d+%가 한카리아스·누리레느와 함께 써요/, { selector: 'p' }).length).toBeGreaterThan(0);
  });
});
