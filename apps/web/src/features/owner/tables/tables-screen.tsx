'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRestaurant } from '../owner-data';
import { Loaded, PageTitle } from '../parts';
import { PlanEditor } from './plan-editor';

export function TablesScreen() {
  const t = useTranslations('Owner.tables');
  const restaurant = useRestaurant();
  // A new editor starts from what is saved
  const [version, setVersion] = useState(0);
  const [wasSaved, setWasSaved] = useState(false);
  return (
    <>
      <PageTitle title={t('title')} text={t('text')} />
      <Loaded query={restaurant}>
        {(loaded) => (
          <PlanEditor
            key={version}
            restaurant={loaded}
            wasSaved={wasSaved}
            onRestart={(saved) => {
              setWasSaved(saved);
              setVersion(version + 1);
            }}
          />
        )}
      </Loaded>
    </>
  );
}
