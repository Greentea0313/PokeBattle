'use client';

import { useEffect, useState } from 'react';
import { isInstallDismissed, isIosSafari, isStandalone, recordInstallDismiss } from '@/lib/client/installPrompt';

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Props {
  /** Only show after the user has seen a recommendation result (FR-11-04). */
  visible: boolean;
}

/** UC-11 / FR-11-04 install banner: captures beforeinstallprompt on mount, displays only when visible is true. */
export default function InstallPrompt({ visible }: Props) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isStandalone() || isInstallDismissed()) {
      setHidden(true);
      return;
    }
    setHidden(false);
    setIos(isIosSafari());

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setHidden(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible || hidden || (!deferred && !ios)) return null;

  const dismiss = () => {
    recordInstallDismiss();
    setHidden(true);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    setDeferred(null);
    if (choice.outcome === 'accepted') setHidden(true);
  };

  return (
    <aside aria-label="앱 설치 안내" className="mt-6 flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm sm:flex-row sm:items-center">
      <div className="flex-1 space-y-1">
        <p className="font-medium">홈 화면에 추가해 두고 편하게 열어 보세요.</p>
        {!deferred && ios && (
          <p className="text-xs text-content-muted">Safari 하단의 공유 버튼을 누른 뒤 &lsquo;홈 화면에 추가&rsquo;를 선택해 보세요.</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {deferred && (
          <button type="button" onClick={install} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
            설치
          </button>
        )}
        <button type="button" onClick={dismiss} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-content-muted">
          7일간 보지 않기
        </button>
      </div>
    </aside>
  );
}
