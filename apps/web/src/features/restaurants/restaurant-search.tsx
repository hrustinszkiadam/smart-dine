import {
  cities,
  cityNames,
  cuisineNames,
  cuisines,
} from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import Form from 'next/form';
import { SubmitButton } from '@/components/site/submit-button';
import { Field, Input } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { getPathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import {
  maxSearchLength,
  restaurantsPath,
  type RestaurantFilters,
} from './filters';

/** Sends its fields to the list as a plain address, so it works without JavaScript too. */
export function RestaurantSearch({
  filters = {},
  withText = false,
  className,
}: {
  filters?: RestaurantFilters;
  withText?: boolean;
  className?: string;
}) {
  const t = useTranslations('Restaurants.search');
  const locale = useLocale();

  return (
    <search aria-label={t('label')}>
      <Form
        // The fields start over when the address changes without them
        key={restaurantsPath(filters)}
        action={getPathname({ href: '/restaurants', locale })}
        className={cn('grid gap-3', className)}
      >
        {withText && (
          <Field label={t('q')} className="col-span-full lg:col-span-1">
            <Input
              type="search"
              name="q"
              autoComplete="off"
              defaultValue={filters.q}
              maxLength={maxSearchLength}
            />
          </Field>
        )}
        <Field label={t('city')}>
          <Select name="city" defaultValue={filters.city}>
            <option value="">{t('anyCity')}</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {cityNames[city][locale]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('cuisine')}>
          <Select name="cuisine" defaultValue={filters.cuisine}>
            <option value="">{t('anyCuisine')}</option>
            {cuisines.map((cuisine) => (
              <option key={cuisine} value={cuisine}>
                {cuisineNames[cuisine][locale]}
              </option>
            ))}
          </Select>
        </Field>
        <SubmitButton
          className={cn('col-span-full self-end', withText && 'lg:col-span-1')}
        >
          {t('submit')}
        </SubmitButton>
      </Form>
    </search>
  );
}
