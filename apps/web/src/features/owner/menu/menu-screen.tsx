'use client';

import {
  type Menu,
  type MenuItem,
  type MenuOrder,
  type Restaurant,
  translate,
} from '@smartdine/contracts';
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Button, IconButton } from '@/components/ui/button';
import { api } from '@/lib/api/browser';
import { reorderMenu } from '@/lib/api/generated';
import { formatMoney } from '@/lib/money';
import { useMenu, useOwnerChange, useRestaurant } from '../owner-data';
import { Loaded, PageTitle, Problem } from '../parts';
import { CategoryDialog } from './category-dialog';
import { ItemDialog } from './item-dialog';
import { moveCategory, moveItem, orderOf } from './menu-order';

export function MenuScreen() {
  const t = useTranslations('Owner.menu');
  const restaurant = useRestaurant();
  const menu = useMenu();

  return (
    <>
      <PageTitle title={t('title')} text={t('text')}>
        {restaurant.data && (
          <CategoryDialog
            restaurant={restaurant.data}
            trigger={
              <Button id="add-category" variant="secondary">
                <Plus aria-hidden size={20} strokeWidth={1.75} />
                {t('addCategory')}
              </Button>
            }
          />
        )}
      </PageTitle>
      <Loaded query={restaurant}>
        {(venue) => (
          <Loaded query={menu}>
            {(loaded) => <MenuEditor restaurant={venue} menu={loaded} />}
          </Loaded>
        )}
      </Loaded>
    </>
  );
}

function MenuEditor({
  restaurant,
  menu,
}: {
  restaurant: Restaurant;
  menu: Menu;
}) {
  const t = useTranslations('Owner.menu');
  const locale = useLocale();
  const reordering = useOwnerChange((body: MenuOrder, path) =>
    reorderMenu({ client: api, path, body }),
  );
  const order = orderOf(menu);

  const moveButtons = (
    id: string,
    name: string,
    move: typeof moveItem | typeof moveCategory,
  ) =>
    ([-1, 1] as const).map((by) => {
      const next = move(order, id, by);
      const direction = by === -1 ? 'up' : 'down';
      const buttonId = `${direction}-${id}`;
      const Icon = by === -1 ? ArrowUp : ArrowDown;
      const isLocked = !next || reordering.isPending;
      return (
        <IconButton
          key={direction}
          id={buttonId}
          label={t(direction, { name })}
          aria-disabled={isLocked || undefined}
          onClick={() => {
            if (isLocked) return;
            reordering.mutate(
              { categories: next },
              {
                // A dish that changes its category gets a new button
                onSuccess: () =>
                  requestAnimationFrame(() =>
                    document.getElementById(buttonId)?.focus(),
                  ),
              },
            );
          }}
        >
          <Icon aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
      );
    });

  return (
    <div className="mt-8 flex flex-col gap-10">
      {reordering.error && (
        // The dish that didn't move can be far down the page
        <div className="sticky top-4 z-10 bg-bg">
          <Problem error={reordering.error} />
        </div>
      )}
      {menu.categories.length === 0 && <p>{t('empty')}</p>}
      {menu.categories.map((category) => {
        const { text, locale: lang } = translate(category.name, locale);
        return (
          <section key={category.id} aria-labelledby={category.id}>
            <div className="flex flex-wrap items-center gap-x-2 border-b border-line pb-2">
              <h2
                id={category.id}
                tabIndex={-1}
                lang={lang}
                className="mr-auto min-w-0 type-title wrap-anywhere"
              >
                {text}
              </h2>
              <div className="flex">
                {moveButtons(category.id, text, moveCategory)}
                <CategoryDialog
                  restaurant={restaurant}
                  category={category}
                  trigger={
                    <IconButton label={t('editCategory', { name: text })}>
                      <Pencil aria-hidden size={20} strokeWidth={1.75} />
                    </IconButton>
                  }
                />
              </div>
            </div>
            <ul className="divide-y divide-line">
              {category.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  categoryId={category.id}
                  restaurant={restaurant}
                  moveButtons={moveButtons}
                />
              ))}
            </ul>
            <ItemDialog
              restaurant={restaurant}
              categoryId={category.id}
              trigger={
                <Button
                  variant="quiet"
                  className="-ml-2 px-2"
                  aria-label={t('addItemTo', { name: text })}
                >
                  <Plus aria-hidden size={20} strokeWidth={1.75} />
                  {t('addItem')}
                </Button>
              }
            />
          </section>
        );
      })}
    </div>
  );
}

function ItemRow({
  item,
  categoryId,
  restaurant,
  moveButtons,
}: {
  item: MenuItem;
  categoryId: string;
  restaurant: Restaurant;
  moveButtons: (
    id: string,
    name: string,
    move: typeof moveItem,
  ) => React.ReactNode;
}) {
  const t = useTranslations('Owner.menu');
  const locale = useLocale();
  const { text, locale: lang } = translate(item.name, locale);
  return (
    <li className="flex items-center gap-x-4 py-3 max-sm:gap-x-2">
      {item.photo && (
        <Image
          src={item.photo.src}
          alt=""
          width={56}
          height={56}
          className="size-14 rounded-md object-cover"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-x-4 sm:flex-row sm:items-center">
        <div className="min-w-0 sm:flex-1">
          <h3 lang={lang} className="font-semibold wrap-anywhere">
            {text}
          </h3>
          {!item.isAvailable && (
            <p className="type-small text-on-bg-muted">{t('soldOut')}</p>
          )}
        </div>
        <span className="tabular-nums">{formatMoney(item.price, locale)}</span>
      </div>
      <div className="flex shrink-0">
        {moveButtons(item.id, text, moveItem)}
        <ItemDialog
          restaurant={restaurant}
          categoryId={categoryId}
          item={item}
          trigger={
            <IconButton label={t('editItem', { name: text })}>
              <Pencil aria-hidden size={20} strokeWidth={1.75} />
            </IconButton>
          }
        />
      </div>
    </li>
  );
}
