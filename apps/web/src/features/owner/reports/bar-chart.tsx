import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

interface BarChartProps {
  title: string;
  /** Shown instead of bars that would all be zero. */
  empty: string;
  bars: { key: string; label: string; shortLabel: string; value: number }[];
  format: (value: number) => string;
}

export function BarChart({ title, empty, bars, format }: BarChartProps) {
  const t = useTranslations('Owner.reports');
  const id = useId();
  const [pointed, setPointed] = useState<string>();
  const highest = Math.max(...bars.map(({ value }) => value), 0);
  const peak = bars.find(({ value }) => value === highest);
  const active = bars.find(({ key }) => key === pointed);
  const shown = active ?? peak;
  const labelEvery = Math.ceil(bars.length / 6);

  if (highest === 0) {
    return (
      <section aria-labelledby={id}>
        <h2 id={id} className="type-title">
          {title}
        </h2>
        <p className="mt-1 text-on-bg-muted">{empty}</p>
      </section>
    );
  }

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="type-title">
        {title}
      </h2>
      <p aria-hidden className="mt-1 text-on-bg-muted tabular-nums">
        {shown &&
          t(active ? 'bar' : 'peak', {
            label: shown.label,
            value: format(shown.value),
          })}
      </p>
      {/* The table below says the same to those who can't point at a bar */}
      <div aria-hidden className="mt-4">
        <div
          className="flex h-48 border-b border-wall"
          onPointerLeave={() => setPointed(undefined)}
        >
          {bars.map(({ key, value }) => (
            <div
              key={key}
              className="flex h-full min-w-0 flex-1 items-end px-px"
              onPointerEnter={() => setPointed(key)}
              onPointerDown={() => setPointed(key)}
            >
              <div
                style={{ height: `${(value / highest) * 100}%` }}
                className={cn(
                  'mx-auto w-full max-w-10 rounded-t-sm transition-colors duration-200',
                  key === pointed ? 'bg-ink' : 'bg-wall',
                )}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex type-small text-on-bg-muted tabular-nums">
          {bars.map(({ key, shortLabel }, index) => (
            <span key={key} className="min-w-0 flex-1 whitespace-nowrap">
              {index % labelEvery === 0 && shortLabel}
            </span>
          ))}
        </div>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center type-small font-semibold underline underline-offset-4">
          {t('table', { title })}
        </summary>
        <table className="w-full tabular-nums">
          <thead className="sr-only">
            <tr>
              <th scope="col">{t('when')}</th>
              <th scope="col">{title}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bars.map(({ key, label, value }) => (
              <tr key={key}>
                <th scope="row" className="py-1.5 text-left font-normal">
                  {label}
                </th>
                <td className="py-1.5 text-right">{format(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
