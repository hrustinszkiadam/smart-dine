import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { JsonLd } from './json-ld';
import { breadcrumbData, type Crumb } from './structured-data';

/** The way from the home page, which it adds itself, to this page, which comes last. */
export function Breadcrumbs({ crumbs }: { crumbs: readonly Crumb[] }) {
  const t = useTranslations('Breadcrumbs');
  const locale = useLocale();
  const all = [{ name: t('home'), path: '/' }, ...crumbs];

  return (
    <nav aria-label={t('label')}>
      <ol className="flex flex-wrap items-center type-small">
        {all.map(({ name, path }, index) => (
          <li key={path} className="flex items-center">
            {index > 0 && (
              <span aria-hidden className="px-2 text-on-bg-muted">
                /
              </span>
            )}
            {index < all.length - 1 ? (
              <Link
                href={path}
                className="inline-flex min-h-11 min-w-6 items-center font-medium underline underline-offset-4 hover:decoration-2"
              >
                {name}
              </Link>
            ) : (
              <span aria-current="page" className="text-on-bg-muted">
                {name}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd data={breadcrumbData(all, locale)} />
    </nav>
  );
}
