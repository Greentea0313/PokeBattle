// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SiteFooter from './SiteFooter';

describe('SiteFooter', () => {
  it('shows the unofficial notice and all three data sources (FR-10-02, FR-10-03)', () => {
    render(<SiteFooter />);
    expect(screen.getByText(/비공식 팬 프로젝트/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Pokemon Champions Battle Data' }).getAttribute('href')).toBe(
      'https://championsbattledata.com/',
    );
    expect(screen.getByRole('link', { name: '배틀 데이터베이스 챔피언스' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'PokeAPI' })).toBeTruthy();
  });
});
