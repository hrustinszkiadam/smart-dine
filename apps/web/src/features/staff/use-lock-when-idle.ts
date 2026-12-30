import { useEffect, useEffectEvent } from 'react';
import { useStaff } from './staff-context';

const lockMs = 5 * 60_000;
const checkMs = 5000;

/** The next person at the kiosk shouldn't work under the name of the last one. */
export function useLockWhenIdle() {
  const { lock, isDemo } = useStaff();
  const lockKiosk = useEffectEvent(lock);

  useEffect(() => {
    // Its visitor is the only employee, and is often busy on another screen
    if (isDemo) return;
    let touchedAt = Date.now();
    // Timers stand still while a tablet sleeps, so the clock decides
    const isIdle = () => Date.now() - touchedAt >= lockMs;
    const timer = setInterval(() => {
      if (isIdle()) lockKiosk();
    }, checkMs);
    const onInput = () => {
      if (isIdle()) lockKiosk();
      else touchedAt = Date.now();
    };
    const inputs = ['pointerdown', 'keydown'];
    for (const input of inputs) window.addEventListener(input, onInput, true);
    return () => {
      clearInterval(timer);
      for (const input of inputs) {
        window.removeEventListener(input, onInput, true);
      }
    };
  }, [isDemo]);
}
