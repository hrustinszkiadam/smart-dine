import type { FloorTable } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';

export interface Alternative {
  table: FloorTable;
  time: string;
}

interface TableTakenNoticeProps {
  lostLabel: string;
  lostTime: string;
  alternatives: readonly Alternative[];
  onChoose: (alternative: Alternative) => void;
  formatTime: (time: string) => string;
}

export function TableTakenNotice({
  lostLabel,
  lostTime,
  alternatives,
  onChoose,
  formatTime,
}: TableTakenNoticeProps) {
  const t = useTranslations('Booking.taken');

  return (
    <Notice tone="warning" role="alert">
      <p className="font-semibold">
        {t('title', { label: lostLabel, time: formatTime(lostTime) })}
      </p>
      <p className="type-small text-muted">{t('kept')}</p>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {alternatives.map((alternative) => (
          <li key={`${alternative.table.id}-${alternative.time}`}>
            <Button
              variant="secondary"
              className="min-h-11 w-full px-2 tabular-nums"
              onClick={() => onChoose(alternative)}
            >
              {t('option', {
                label: alternative.table.label,
                time: formatTime(alternative.time),
              })}
            </Button>
          </li>
        ))}
      </ul>
    </Notice>
  );
}
