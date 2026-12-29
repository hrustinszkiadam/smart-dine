import { useTranslations } from 'next-intl';

export function RestaurantFacts({
  cuisine,
  city,
  priceLevel,
}: {
  cuisine: string;
  city: string;
  priceLevel: number;
}) {
  const t = useTranslations('Restaurants.price');
  return (
    <p className="type-small text-on-bg-muted">
      {[cuisine, city, t(String(priceLevel) as '1' | '2' | '3')].join(' · ')}
    </p>
  );
}
