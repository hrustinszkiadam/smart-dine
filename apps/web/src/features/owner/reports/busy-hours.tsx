import type { Report } from '@smartdine/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { clockTime } from '@/lib/clock-time';
import { weekdayName } from '@/lib/weekday';
import { hoursOf } from './report-bars';

const weekdays = [1, 2, 3, 4, 5, 6, 7];

/** The more guests arrive in an hour, the darker its cell. The number stays readable on all of them. */
export function BusyHours({ report }: { report: Report }) {
  const t = useTranslations('Owner.reports');
  const format = useFormatter();
  const hours = hoursOf(report);
  const guestsAt = new Map(
    report.hours.map(({ weekday, hour, guests }) => [
      `${weekday}-${hour}`,
      guests,
    ]),
  );
  const highest = Math.max(...guestsAt.values());
  if (hours.length === 0) return null;

  return (
    <section aria-labelledby="busy-hours">
      <h2 id="busy-hours" className="type-title">
        {t('busyHours')}
      </h2>
      <p className="mt-1 text-on-bg-muted">{t('busyHoursText')}</p>
      <section
        aria-labelledby="busy-hours"
        // A keyboard has to be able to scroll it
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="mt-4 overflow-x-auto"
      >
        <table className="w-full border-separate border-spacing-0.5 text-center tabular-nums">
          <thead className="type-small">
            <tr>
              <th aria-label={t('weekday')} />
              {hours.map((hour) => (
                <th key={hour} scope="col" className="pb-1 font-medium">
                  {clockTime(format, `${String(hour).padStart(2, '0')}:00`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((weekday) => (
              <tr key={weekday}>
                <th
                  scope="row"
                  className="pr-3 text-left font-medium first-letter:uppercase"
                >
                  {weekdayName(format, weekday, 'short')}
                </th>
                {hours.map((hour) => {
                  const guests = guestsAt.get(`${weekday}-${hour}`) ?? 0;
                  return (
                    <td
                      key={hour}
                      style={{
                        background: `color-mix(in srgb, var(--wall) ${(guests / highest) * 55}%, var(--surface))`,
                      }}
                      className="h-11 min-w-12 rounded-sm text-ink"
                    >
                      {format.number(guests)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
