'use client';

import type { ManagedRestaurant } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import { listManagedRestaurants, publishRestaurant } from '@/lib/api/generated';
import { refreshRestaurant } from '@/lib/api/refresh-restaurant';

const queryKey = ['admin', 'restaurants'];

export function AdminScreen() {
  const t = useTranslations('Admin');
  const [isPageOld, setIsPageOld] = useState(false);
  const restaurants = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      answerOf(listManagedRestaurants({ client: api, signal })),
    retry: (count, error) =>
      !(error instanceof ApiError && error.code) && count < 2,
  });

  if (restaurants.isPending) {
    return <output className="mt-8 block">{t('loading')}</output>;
  }
  if (!restaurants.data) {
    const { error } = restaurants;
    const isRefused =
      error instanceof ApiError &&
      (error.code === 'UNAUTHENTICATED' || error.code === 'FORBIDDEN');
    return (
      <Notice tone="danger" role="alert" className="mt-8">
        {t(isRefused ? 'refused' : 'failed')}
      </Notice>
    );
  }
  return (
    <>
      <p className="mt-4 max-w-[65ch]">{t('text')}</p>
      {isPageOld && (
        <Notice tone="warning" role="alert" className="mt-6">
          {t('oldPage')}
        </Notice>
      )}
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {restaurants.data.items.map((restaurant) => (
          <Row
            key={restaurant.id}
            restaurant={restaurant}
            onOldPage={() => setIsPageOld(true)}
          />
        ))}
      </ul>
    </>
  );
}

function Row({
  restaurant: { id, slug, name, isPublished },
  onOldPage,
}: {
  restaurant: ManagedRestaurant;
  onOldPage: () => void;
}) {
  const t = useTranslations('Admin');
  const queryClient = useQueryClient();
  const publishing = useMutation({
    mutationFn: async () => {
      await answerOf(
        publishRestaurant({
          client: api,
          path: { managedId: id },
          body: { isPublished: !isPublished },
        }),
      );
      await refreshRestaurant(slug).catch(onOldPage);
    },
    networkMode: 'always',
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  return (
    <li className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h2 className="font-semibold">{name}</h2>
        <p className="type-small text-on-bg-muted">
          {t(isPublished ? 'published' : 'hidden')} · {slug}
        </p>
      </div>
      {publishing.isError && (
        <p role="alert" className="text-danger">
          {t('changeFailed')}
        </p>
      )}
      <Button
        variant="secondary"
        isLoading={publishing.isPending}
        aria-label={t(isPublished ? 'hideName' : 'publishName', { name })}
        onClick={() => publishing.mutate()}
      >
        {t(isPublished ? 'hide' : 'publish')}
      </Button>
    </li>
  );
}
