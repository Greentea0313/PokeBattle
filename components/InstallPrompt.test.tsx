// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_DISMISS_KEY } from '@/lib/client/installPrompt';
import InstallPrompt, { type BeforeInstallPromptEvent } from './InstallPrompt';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('InstallPrompt (FR-11-04, UC-11)', () => {
  it('stays hidden before the first recommendation, then shows on result and triggers prompt()', async () => {
    const { rerender } = render(<InstallPrompt visible={false} />);
    const prompt = vi.fn(async () => undefined);
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    }) as BeforeInstallPromptEvent;

    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(screen.queryByRole('complementary', { name: '앱 설치 안내' })).toBeNull();

    rerender(<InstallPrompt visible />);
    expect(screen.getByText(/홈 화면에 추가해 두고/)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '설치' }));
    });
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('complementary', { name: '앱 설치 안내' })).toBeNull();
  });

  it('hides for 7 days when dismissed', () => {
    const { rerender } = render(<InstallPrompt visible={false} />);
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    }) as BeforeInstallPromptEvent;
    act(() => {
      window.dispatchEvent(event);
    });
    rerender(<InstallPrompt visible />);
    fireEvent.click(screen.getByRole('button', { name: '7일간 보지 않기' }));
    expect(localStorage.getItem(INSTALL_DISMISS_KEY)).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: '앱 설치 안내' })).toBeNull();
  });
});
