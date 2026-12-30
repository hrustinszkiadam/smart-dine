import { useEffect, useState } from 'react';

const tickMs = 5000;

/** The time, often enough for minutes on a screen. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), tickMs);
    return () => clearInterval(timer);
  }, []);

  return now;
}
