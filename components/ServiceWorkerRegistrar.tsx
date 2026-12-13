'use client';

import { useEffect } from 'react';
import { registerServiceWorker } from '@/lib/client/registerServiceWorker';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
