'use client';

import { useEffect, useState } from 'react';

/** SCR-02: stage text, and a 'please wait' line after 10 seconds. */
export default function RecommendProgress({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const stage = seconds < 2 ? '후보 계산 중' : 'AI가 팀을 고르는 중';
  return (
    <section className="flex flex-col items-center gap-4 py-16 text-center" role="status" aria-live="polite">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" aria-hidden="true" />
      <p className="text-lg font-semibold">{stage}…</p>
      {seconds >= 10 && <p className="text-sm text-content-muted">조금만 더 기다려 주세요.</p>}
      <button type="button" onClick={onCancel} className="text-sm text-content-muted underline">
        취소
      </button>
    </section>
  );
}
