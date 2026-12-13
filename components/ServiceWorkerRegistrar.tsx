'use client';

import { useEffect, useState } from 'react';
import { registerServiceWorker } from '@/lib/client/registerServiceWorker';

/** Registers the service worker and shows "새 버전이 적용됐어요" when a new one takes over (FR-11-03). */
export default function ServiceWorkerRegistrar() {
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    if (!registerServiceWorker()) return;
    const sw = navigator.serviceWorker;
    const hadController = Boolean(sw.controller);
    const onChange = () => {
      if (hadController) setUpdated(true);
    };
    sw.addEventListener('controllerchange', onChange);
    return () => sw.removeEventListener('controllerchange', onChange);
  }, []);
  if (!updated) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-4 z-20 mx-auto flex w-fit items-center gap-3 rounded-full bg-content px-4 py-2 text-sm text-surface shadow-lg">
      새 버전이 적용됐어요.
      <button type="button" onClick={() => setUpdated(false)} className="underline">
        닫기
      </button>
    </div>
  );
}
