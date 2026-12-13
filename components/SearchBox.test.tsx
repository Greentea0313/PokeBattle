// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import pokemon from '@/data/pokemon.json';
import type { Pokemon } from '@/lib/core/types';
import SearchBox from './SearchBox';

const list = pokemon as unknown as Pokemon[];

describe('SearchBox (FR-01-02, FR-01-06)', () => {
  it('shows up to 8 options with sprite, name and types, and picks with the keyboard', () => {
    const onPick = vi.fn();
    render(<SearchBox pokemon={list} selected={[]} onPick={onPick} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: '메가' } });
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(8);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[1].getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledTimes(1);
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('closes with Escape and says when nothing is found', () => {
    render(<SearchBox pokemon={list} selected={[]} onPick={() => {}} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: '뮤츠' } });
    expect(screen.getByText(/찾을 수 없어요/)).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
