import {
  minRestaurantsPerPage,
  type RestaurantFacets,
} from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { textLink } from '@/components/site/styles';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

const hasPage = ({ count }: { count: number }) =>
  count >= minRestaurantsPerPage;

/** Leads to the city and cuisine pages that exist. */
export function PlaceLinks({
  facets,
  className,
}: {
  facets: RestaurantFacets;
  className?: string;
}) {
  const t = useTranslations();
  const groups = [
    {
      title: t('Restaurants.byCity'),
      links: facets.cities.filter(hasPage).map(({ city }) => ({
        href: `/restaurants/in/${city}`,
        label: t(`Places.city.${city}.title`),
      })),
    },
    {
      title: t('Restaurants.byCuisine'),
      links: facets.cuisines.filter(hasPage).map(({ cuisine }) => ({
        href: `/restaurants/cuisine/${cuisine}`,
        label: t(`Places.cuisine.${cuisine}.title`),
      })),
    },
  ].filter(({ links }) => links.length > 0);

  return (
    <div className={cn('grid gap-8 md:grid-cols-2 md:gap-6', className)}>
      {groups.map(({ title, links }) => (
        <nav
          key={title}
          aria-label={title}
          className="border-t border-line pt-4"
        >
          <h2 className="type-title">{title}</h2>
          <ul className="mt-1 flex flex-wrap gap-x-6">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={cn(textLink, 'font-medium')}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
}
