'use client';

import { useTranslations } from 'next-intl';
import { useRestaurant } from '../owner-data';
import { Loaded, PageTitle } from '../parts';
import { PlanEditor } from './plan-editor';

export function TablesScreen() {
  const t = useTranslations('Owner.tables');
  const restaurant = useRestaurant();
  return (
    <>
      <PageTitle title={t('title')} text={t('text')} />
      <Loaded query={restaurant}>
        {(loaded) => (
          <PlanEditor
            restaurant={loaded}
            reload={async () => {
              const { data } = await restaurant.refetch({ throwOnError: true });
              return data!;
            }}
          />
        )}
      </Loaded>
    </>
  );
}
