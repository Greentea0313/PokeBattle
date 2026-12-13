// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import dictionary from '@/data/dictionary.json';
import sets from '@/data/sets.json';
import type { ClientSetFile, Dictionary, PokemonSets } from '@/lib/core/types';
import { clientSets } from '@/scripts/data/publish.mjs';
import SetPanel from './SetPanel';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const all = sets as unknown as Record<string, PokemonSets>;
const file = (id: string) => clientSets(all[id], dictionary as unknown as Dictionary);
const loader = (result: ClientSetFile | null) => async () => result;

describe('SetPanel (UC-07, AT-08)', () => {
  it('lists the assigned set in game input order with usage', async () => {
    const { container } = render(<SetPanel memberId="garchomp" setRank={2} inputIds={['garchomp']} dataVersion="v1" load={loader(file('garchomp'))} />);
    await screen.findByRole('list', { name: '게임 입력 순서' });
    const steps = [...container.querySelectorAll('ol > li > span:first-child')].map((el) => el.textContent).filter(Boolean);
    expect(steps).toEqual(['특성', '성격', '능력 포인트', '지닌물건', '기술']);
    const set = all.garchomp.sets.find((s) => s.rank === 2)!;
    expect(screen.getByText(set.item.ko)).toBeTruthy();
    expect(screen.getByRole('button', { name: '2위 세트 (추천)' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/명랑: 스피드↑ 특수공격↓|: .+↑ .+↓|능력 변화 없음/)).toBeTruthy();
    expect(screen.getAllByRole('checkbox')).toHaveLength(8);
    expect(screen.getByRole('button', { name: '특성 도움말' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '성격 도움말' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '능력 포인트 도움말' })).toBeTruthy();
  });

  it('switches to another set and checks its item against the team (FR-07-06, FR-07-07)', async () => {
    const third = all.garchomp.sets[2].item;
    render(<SetPanel memberId="garchomp" setRank={1} inputIds={['garchomp']} dataVersion="v1" takenItems={[{ item: third.name, by: '누리레느' }]} load={loader(file('garchomp'))} />);
    fireEvent.click(await screen.findByRole('button', { name: '2위 세트' }));
    expect(screen.getByText(/겹치지 않아요/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '3위 세트' }));
    expect(screen.getAllByText(third.ko).length).toBeGreaterThan(0);
    expect(screen.getByRole('alert').textContent).toContain('누리레느의 지닌물건과 겹쳐요');
  });

  it('remembers checks per input combination in localStorage (FR-07-08)', async () => {
    const props = { memberId: 'garchomp', setRank: 1, dataVersion: 'v1', load: loader(file('garchomp')) };
    render(<SetPanel {...props} inputIds={['garchomp', 'primarina']} />);
    const [first] = await screen.findAllByRole('checkbox');
    fireEvent.click(first);
    expect((first as HTMLInputElement).checked).toBe(true);
    cleanup();
    render(<SetPanel {...props} inputIds={['primarina', 'garchomp']} />);
    await waitFor(() => expect((screen.getAllByRole('checkbox')[0] as HTMLInputElement).checked).toBe(true));
    cleanup();
    render(<SetPanel {...props} inputIds={['garchomp']} />);
    await screen.findAllByRole('checkbox');
    expect((screen.getAllByRole('checkbox')[0] as HTMLInputElement).checked).toBe(false);
  });

  it('notes the mega stone', async () => {
    render(<SetPanel memberId="garchompmegaz" setRank={1} inputIds={['garchompmegaz']} dataVersion="v1" megaItem="Garchompite Z" load={loader(file('garchompmegaz'))} />);
    expect(await screen.findByText(/메가진화에 꼭 필요해요/)).toBeTruthy();
  });

  it('shows top moves and items for thin data, and messages for no data or a failed load', async () => {
    render(<SetPanel memberId="ditto" setRank={null} inputIds={['ditto']} dataVersion="v1" load={loader(file('ditto'))} />);
    expect(await screen.findByText(/많이 쓰는 기술과 지닌물건만/)).toBeTruthy();
    expect(screen.getByText('변신')).toBeTruthy();
    cleanup();
    render(<SetPanel memberId="x" setRank={null} inputIds={['x']} dataVersion="v1" load={loader({ id: 'x', sparse: true, sets: [], moves: [], items: [] })} />);
    expect(await screen.findByText('아직 충분한 데이터가 없어요.')).toBeTruthy();
    cleanup();
    render(<SetPanel memberId="y" setRank={1} inputIds={['y']} dataVersion="v1" load={loader(null)} />);
    expect(await screen.findByText(/불러오지 못했어요/)).toBeTruthy();
  });
});
