import { getTranslations } from 'next-intl/server';
import { getReadiness } from './get-readiness';

export async function ApiStatus() {
  const readiness = await getReadiness();
  const t = await getTranslations('ApiStatus');

  if (!readiness) {
    return (
      <div role="alert" className="rounded border-red-700 border p-4">
        <p className="font-medium">{t('offlineTitle')}</p>
        <p>{t('offlineDescription')}</p>
      </div>
    );
  }

  return (
    <dl className="grid grid-cols-2 gap-1">
      <dt>{t('database')}</dt>
      <dd>{t(readiness.checks.database)}</dd>
      <dt>{t('redis')}</dt>
      <dd>{t(readiness.checks.redis)}</dd>
    </dl>
  );
}
