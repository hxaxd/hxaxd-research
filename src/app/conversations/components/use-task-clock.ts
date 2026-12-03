import { useEffect, useState } from 'react';

export function useTaskClock(ticking: boolean, initial?: string | null) {
  const [now, setNow] = useState(() => initial ? Math.max(Date.parse(initial), Date.now()) : Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

export function taskElapsed(startedAt: string, now: number) {
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
