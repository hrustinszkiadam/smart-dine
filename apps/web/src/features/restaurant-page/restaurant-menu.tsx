import { translate, type Menu, type MenuItem } from '@smartdine/contracts';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

export function RestaurantMenu({
  menu,
  className,
}: {
  menu: Menu;
  className?: string;
}) {
  const t = useTranslations('Restaurant');
  const locale = useLocale();

  return (
    <section id="menu" aria-labelledby="menu-title" className={className}>
      <h2 id="menu-title" className="type-heading">
        {t('menu')}
      </h2>
      <p className="mt-2 max-w-[65ch] type-small text-on-bg-muted">
        {t('allergensNote')}
      </p>
      <div className="mt-6 divide-y divide-line lg:mt-8">
        {menu.categories.map(({ id, name, items }) => {
          const title = translate(name, locale);
          return (
            <section
              key={id}
              aria-labelledby={id}
              className="grid grid-cols-1 gap-4 py-8 first:pt-0 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-12"
            >
              <h3 id={id} lang={title.locale} className="type-title">
                {title.text}
              </h3>
              <ul className="flex flex-col gap-6">
                {items.map((item) => (
                  <Dish key={item.id} item={item} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}

function Dish({ item }: { item: MenuItem }) {
  const t = useTranslations('Restaurant');
  const allergens = useTranslations('Allergens');
  const format = useFormatter();
  const locale = useLocale();
  const name = translate(item.name, locale);
  const description = item.description && translate(item.description, locale);

  return (
    <li>
      <div className="flex items-baseline justify-between gap-6">
        <h4
          lang={name.locale}
          className={cn(
            'min-w-0 font-semibold break-words',
            !item.isAvailable && 'text-on-bg-muted',
          )}
        >
          {name.text}
        </h4>
        <span className="whitespace-nowrap tabular-nums">
          {formatMoney(item.price, locale)}
        </span>
      </div>
      {!item.isAvailable && (
        <p className="type-small font-semibold">{t('unavailable')}</p>
      )}
      {description && (
        <p lang={description.locale} className="max-w-[60ch]">
          {description.text}
        </p>
      )}
      {item.allergens.length > 0 && (
        <p className="mt-0.5 max-w-[60ch] type-small text-on-bg-muted">
          {t('allergens', {
            list: format.list(
              item.allergens.map((allergen) => allergens(allergen)),
              { type: locale === 'hu' ? 'unit' : 'conjunction' },
            ),
          })}
        </p>
      )}
    </li>
  );
}
