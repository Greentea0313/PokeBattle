// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import GlossaryTooltip, { abilityGlossaryText } from './GlossaryTooltip';

afterEach(cleanup);

describe('GlossaryTooltip (UC-09, FR-09-01~03)', () => {
  it('opens on click, shows contextual detail plus base text, and closes on Escape or outside click', () => {
    render(
      <div>
        <GlossaryTooltip term="nature" detail="명랑: 스피드가 10% 오르고 특수공격이 10% 내려가요." />
        <button type="button">바깥</button>
      </div>,
    );
    const trigger = screen.getByRole('button', { name: '성격 도움말' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.click(trigger);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('명랑: 스피드가 10% 오르고');
    expect(tip.textContent).toContain('10% 높이고');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.click(trigger);
    expect(screen.getByRole('tooltip')).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole('button', { name: '바깥' }));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('reads one-line ability effects from data/glossary.json (FR-09-02, FR-09-03)', () => {
    expect(abilityGlossaryText('Intimidate')).toContain('공격');
    expect(abilityGlossaryText('Rough Skin')).toContain('피해');
    expect(abilityGlossaryText('Unknown Ability')).toBeUndefined();
  });
});
