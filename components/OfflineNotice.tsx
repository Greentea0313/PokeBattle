'use client';

import { useEffect, useState } from 'react';

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** SCR-06 (EX-03): shown over the app shell while offline; it disappears by itself when the connection returns. */
export default function OfflineNotice() {
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-lg border border-line bg-surface-2 p-3 text-sm">
      <p className="flex-1">인터넷에 연결되면 추천을 받을 수 있어요.</p>
      <button type="button" onClick={() => window.location.reload()} className="rounded-md border border-line bg-surface px-3 py-1.5">
        다시 연결
      </button>
    </div>
  );
}
