import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import type { Alternative } from './alternatives';

interface TableTakenNoticeProps {
  lostLabel: string;
  lostTime: string;
  alternatives: readonly Alternative[];
  onChoose: (alternative: Alternative) => void;
  formatTime: (time: string) => string;
  isBusy: boolean;
}

export function TableTakenNotice({
  lostLabel,
  lostTime,
  alternatives,
  onChoose,
  formatTime,
  isBusy,
}: TableTakenNoticeProps) {
  const t = useTranslations('Booking.taken');
  const title = useRef<HTMLParagraphElement>(null);

  // The button that had the focus is disabled now
  useEffect(() => title.current?.focus(), []);

  return (
    <Notice tone="warning" role="alert">
      <p ref={title} tabIndex={-1} className="font-semibold outline-none">
        {t('title', { label: lostLabel, time: formatTime(lostTime) })}
      </p>
      <p className="type-small text-muted">
        {t(alternatives.length > 0 ? 'kept' : 'keptOnly')}
      </p>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {alternatives.map((alternative) => (
          <li key={`${alternative.table.id}-${alternative.slot.time}`}>
            <Button
              variant="secondary"
              className="min-h-11 w-full px-2 tabular-nums"
              isLoading={isBusy}
              onClick={() => onChoose(alternative)}
            >
              {t('option', {
                label: alternative.table.label,
                time: formatTime(alternative.slot.time),
              })}
            </Button>
          </li>
        ))}
      </ul>
    </Notice>
  );
}
