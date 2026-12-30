import { cityNames, translate, type Restaurant } from '@smartdine/contracts';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { sitePage } from '@/components/site/styles';
import { groupOpeningHours } from '@/features/restaurants/opening-hours';
import { clockTime } from '@/lib/clock-time';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { MapLink } from './map-link';

export function RestaurantInfo({ restaurant }: { restaurant: Restaurant }) {
  const locale = useLocale();
  const description = translate(restaurant.description, locale);

  return (
    <div
      className={cn(
        sitePage,
        'grid gap-x-6 gap-y-10 pb-12 md:grid-cols-2 lg:grid-cols-12 lg:pb-18',
      )}
    >
      <p
        lang={description.locale}
        className="max-w-[65ch] md:col-span-2 lg:col-span-5"
      >
        {description.text}
      </p>
      <OpeningHours restaurant={restaurant} />
      <Contact restaurant={restaurant} />
    </div>
  );
}

function OpeningHours({
  restaurant: { openingHours, closures, depositPerGuest },
}: {
  restaurant: Restaurant;
}) {
  const t = useTranslations('Restaurant');
  const locale = useLocale();
  const format = useFormatter();
  // 5 January 1970 was a Monday
  const weekday = (day: number) =>
    format.dateTime(new Date(Date.UTC(1970, 0, 4 + day)), {
      weekday: 'long',
      timeZone: 'UTC',
    });

  return (
    <section aria-labelledby="hours" className="lg:col-span-4">
      <h2 id="hours" className="type-title">
        {t('hours')}
      </h2>
      <dl className="mt-2 divide-y divide-line">
        {groupOpeningHours(openingHours).map(({ from, to, periods }) => (
          <div key={from} className="flex justify-between gap-4 py-2">
            <dt className="first-letter:uppercase">
              {from === to
                ? weekday(from)
                : t(to - from === 1 ? 'dayPair' : 'dayRange', {
                    from: weekday(from),
                    to: weekday(to),
                  })}
            </dt>
            <dd className="text-right tabular-nums">
              {periods.length === 0
                ? t('closed')
                : periods.map(({ opens, closes }) => (
                    <span key={opens} className="block whitespace-nowrap">
                      {t('period', {
                        opens: clockTime(format, opens),
                        closes: clockTime(format, closes),
                      })}
                    </span>
                  ))}
            </dd>
          </div>
        ))}
      </dl>
      {closures.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">{t('closures')}</h3>
          <ul className="mt-1 flex flex-col gap-1">
            {closures.map(({ date, reason }) => {
              const text = reason && translate(reason, locale);
              return (
                <li key={date}>
                  <time dateTime={date}>
                    {format.dateTime(new Date(`${date}T12:00:00Z`), {
                      dateStyle: 'long',
                      timeZone: 'UTC',
                    })}
                  </time>
                  {text && (
                    <span lang={text.locale} className="text-on-bg-muted">
                      {' · '}
                      {text.text}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {depositPerGuest && (
        <>
          <h3 className="mt-6 font-semibold">{t('depositTitle')}</h3>
          <p className="mt-1">
            {t('deposit', { amount: formatMoney(depositPerGuest, locale) })}
          </p>
        </>
      )}
    </section>
  );
}

function Contact({ restaurant }: { restaurant: Restaurant }) {
  const t = useTranslations('Restaurant');
  const locale = useLocale();
  const { address, postalCode, city, country, phone } = restaurant;

  return (
    <section aria-labelledby="contact" className="lg:col-span-3">
      <h2 id="contact" className="type-title">
        {t('contact')}
      </h2>
      <address className="mt-3 not-italic">
        {address}
        <br />
        {postalCode} {cityNames[city][locale]}
        <br />
        {new Intl.DisplayNames(locale, { type: 'region' }).of(country)}
        <span className="mt-2 block tabular-nums">{phone}</span>
      </address>
      <MapLink
        name={restaurant.name}
        latitude={restaurant.latitude}
        longitude={restaurant.longitude}
      >
        {t('map')}
      </MapLink>
      <p className="mt-1 max-w-[45ch] type-small text-on-bg-muted">
        {t('madeUp')}
      </p>
    </section>
  );
}
