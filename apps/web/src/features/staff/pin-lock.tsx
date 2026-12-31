import { type Kiosk, unlockSchema } from '@smartdine/contracts';
import { useMutation } from '@tanstack/react-query';
import { Delete, LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { ApiError } from '@/lib/api/api-error';
import { cn } from '@/lib/cn';

const length = 4;
const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const keyStyle = 'size-18 rounded-full p-0 text-[1.75rem] tabular-nums';

function problemOf(error: Error) {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === 'WRONG_PIN') return 'wrong';
  return code === 'RATE_LIMITED' ? 'tooMany' : 'failed';
}

interface PinLockProps {
  restaurantName: string;
  unlock: (pin: string) => Promise<Kiosk>;
  onUnlocked: (kiosk: Kiosk) => void;
  /** The server doesn't know yet that this kiosk is locked. */
  hasLockFailed: boolean;
}

export function PinLock({
  restaurantName,
  unlock,
  onUnlocked,
  hasLockFailed,
}: PinLockProps) {
  const t = useTranslations('Manage.pin');
  const [pin, setPin] = useState('');
  const unlocking = useMutation({
    mutationFn: unlock,
    scope: { id: 'kiosk' },
    networkMode: 'always',
    onSuccess: onUnlocked,
    onError: () => setPin(''),
  });

  const add = (digit: string) => {
    if (unlocking.isPending || pin.length === length) return;
    const next = pin + digit;
    setPin(next);
    if (unlockSchema.safeParse({ pin: next }).success) unlocking.mutate(next);
  };
  const remove = () => {
    if (!unlocking.isPending) setPin(pin.slice(0, -1));
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^\d$/.test(event.key)) add(event.key);
    if (event.key === 'Backspace') remove();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const key = (digit: string) => (
    <Button
      key={digit}
      variant="secondary"
      className={keyStyle}
      onClick={() => add(digit)}
    >
      {digit}
    </Button>
  );

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-4 text-center">
      <Logo />
      <div>
        <h1 className="type-heading">{restaurantName}</h1>
        <p className="mt-1 text-on-bg-muted">{t('title')}</p>
      </div>
      <output className="flex gap-4">
        <span className="sr-only">{t('entered', { count: pin.length })}</span>
        {Array.from({ length }, (_, index) => (
          <span
            key={index}
            aria-hidden
            className={cn(
              'size-4 rounded-full border-2 border-current',
              index < pin.length && 'bg-current',
            )}
          />
        ))}
      </output>
      <div
        className={cn(
          'grid grid-cols-3 gap-3',
          unlocking.isPending && 'opacity-50',
        )}
      >
        {digits.map(key)}
        <span />
        {key('0')}
        <IconButton
          label={t('delete')}
          className="size-18 rounded-full"
          onClick={remove}
        >
          <Delete aria-hidden size={28} strokeWidth={1.75} />
        </IconButton>
      </div>
      <div className="min-h-14 w-full max-w-md text-left">
        <output className="flex items-center justify-center gap-2">
          {unlocking.isPending && (
            <>
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {t('checking')}
            </>
          )}
        </output>
        {unlocking.isError ? (
          <Notice tone="danger" role="alert">
            {t(problemOf(unlocking.error))}
          </Notice>
        ) : (
          hasLockFailed && (
            <Notice tone="warning" role="alert">
              {t('lockFailed')}
            </Notice>
          )
        )}
      </div>
    </main>
  );
}
