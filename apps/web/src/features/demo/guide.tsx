import { type Demo, type DemoStep, demoSteps } from '@smartdine/contracts';
import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { siteLinks } from '@/components/site/site-links';
import { textLink } from '@/components/site/styles';
import { Button, IconButton } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { GuestView, Panel } from './panels';

interface Place {
  panel: Panel;
  guestView?: GuestView;
}

const places: Record<DemoStep, Place> = {
  booked: { panel: 'guest', guestView: 'book' },
  ordered: { panel: 'guest', guestView: 'table' },
  cooked: { panel: 'kitchen' },
};

/** The restaurant itself says what is done, so the steps also count when done on another device. */
export function Guide({
  done,
  table,
  panel,
  guestView,
  onGo,
  onHide,
}: {
  done: readonly DemoStep[];
  table: Demo['table'];
  panel: Panel;
  guestView: GuestView;
  onGo: (place: Place) => void;
  onHide: () => void;
}) {
  const t = useTranslations('Demo.guide');
  const demo = useTranslations('Demo');
  const current = demoSteps.find((step) => !done.includes(step));
  const place = current && places[current];
  const isStuck = current === 'ordered' && !table.isOpen;
  const isViewOpen = !place?.guestView || place.guestView === guestView;

  return (
    <section
      aria-label={t('label')}
      className="flex shrink-0 items-center gap-3 border-b border-line bg-surface py-2 pr-2 pl-4 text-ink"
    >
      <ol className="flex gap-2 xl:gap-4">
        {demoSteps.map((step, index) => {
          const isDone = done.includes(step);
          return (
            <li
              key={step}
              aria-current={step === current ? 'step' : undefined}
              className="flex items-center gap-2 text-muted aria-[current=step]:font-semibold aria-[current=step]:text-ink max-xl:not-aria-[current=step]:hidden"
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 type-small font-semibold',
                  isDone
                    ? 'border-ok text-ok'
                    : step === current
                      ? 'border-ink bg-ink text-surface'
                      : 'border-line',
                )}
              >
                {isDone ? (
                  <Check aria-hidden size={16} strokeWidth={2.5} />
                ) : (
                  index + 1
                )}
              </span>
              <span className="max-xl:sr-only">
                {t(`steps.${step}.title`, { table: table.label })}
              </span>
              {isDone && <span className="sr-only">{t('done')}</span>}
            </li>
          );
        })}
      </ol>
      <output className="min-w-0 flex-1 type-small xl:border-l xl:border-line xl:pl-4">
        {isStuck
          ? demo('tableClosed', { label: table.label })
          : current
            ? t(`steps.${current}.text`, { table: table.label })
            : t('finished')}
      </output>
      {current &&
        place &&
        !isStuck &&
        !(place.panel === panel && isViewOpen) && (
          <Button
            variant="secondary"
            size="sm"
            className={cn('shrink-0 px-4', isViewOpen && 'xl:hidden')}
            onClick={() => onGo(place)}
          >
            {t(`steps.${current}.go`, { table: table.label })}
          </Button>
        )}
      {!current && (
        <Link href={siteLinks.about} className={cn(textLink, 'shrink-0')}>
          {t('about')}
        </Link>
      )}
      <IconButton label={t('hide')} onClick={onHide}>
        <X aria-hidden size={20} strokeWidth={1.75} />
      </IconButton>
    </section>
  );
}
