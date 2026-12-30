import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CategoryInput,
  type Created,
  dishPhotos,
  type ItemChange,
  type ItemInput,
  type Locale,
  type MenuOrder,
  type NewItem,
  type Translated,
} from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, eq, max } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { record } from '../kiosk/audit.js';
import { startEditing } from './edit.js';

const { menuCategories, menuItems } = schema;

type ItemRow = typeof menuItems.$inferSelect;

@Injectable()
export class MenuEditorService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  addCategory(actor: Actor, { name }: CategoryInput): Promise<Created> {
    const { restaurantId } = actor;
    return this.edit(actor, async (tx, locale) => {
      requireText(name, locale);
      const [last] = await tx
        .select({ position: max(menuCategories.position) })
        .from(menuCategories)
        .where(eq(menuCategories.restaurantId, restaurantId));
      const [added] = await tx
        .insert(menuCategories)
        .values({ restaurantId, name, position: nextTo(last?.position) })
        .returning({ id: menuCategories.id });
      await record(tx, actor, 'menu.category_added', added!.id, { name });
      return added!;
    });
  }

  renameCategory(actor: Actor, categoryId: string, { name }: CategoryInput) {
    return this.edit(actor, async (tx, locale) => {
      requireText(name, locale);
      const category = await findCategory(tx, actor, categoryId);
      await tx
        .update(menuCategories)
        .set({ name })
        .where(eq(menuCategories.id, categoryId));
      await record(tx, actor, 'menu.category_renamed', categoryId, {
        name,
        previousName: category.name,
      });
    });
  }

  /** Its dishes go with it. */
  removeCategory(actor: Actor, categoryId: string) {
    return this.edit(actor, async (tx) => {
      const { name } = await findCategory(tx, actor, categoryId);
      await tx.delete(menuCategories).where(eq(menuCategories.id, categoryId));
      await record(tx, actor, 'menu.category_removed', categoryId, { name });
    });
  }

  addItem(actor: Actor, { categoryId, ...input }: NewItem): Promise<Created> {
    const { restaurantId } = actor;
    return this.edit(actor, async (tx, locale) => {
      requireText(input.name, locale);
      if (input.description) requireText(input.description, locale);
      await findCategory(tx, actor, categoryId);
      const [last] = await tx
        .select({ position: max(menuItems.position) })
        .from(menuItems)
        .where(eq(menuItems.categoryId, categoryId));
      const [added] = await tx
        .insert(menuItems)
        .values({
          ...input,
          photo: findPhoto(input.photo),
          restaurantId,
          categoryId,
          position: nextTo(last?.position),
        })
        .returning({ id: menuItems.id });
      await record(tx, actor, 'menu.item_added', added!.id, {
        name: input.name,
      });
      return added!;
    });
  }

  changeItem(actor: Actor, itemId: string, change: ItemChange) {
    return this.edit(actor, async (tx, locale) => {
      if (change.name) requireText(change.name, locale);
      if (change.description) requireText(change.description, locale);
      const before = await findItem(tx, actor, itemId);
      const fields = changedFields(before, change);
      if (fields.length === 0) return;
      const { photo, ...columns } = change;
      await tx
        .update(menuItems)
        .set({
          ...columns,
          ...(photo !== undefined && { photo: findPhoto(photo) }),
        })
        .where(eq(menuItems.id, itemId));
      await record(tx, actor, 'menu.item_changed', itemId, {
        name: change.name ?? before.name,
        fields,
        before: pickShort(before, fields),
        after: pickShort({ ...before, ...change }, fields),
      });
    });
  }

  removeItem(actor: Actor, itemId: string) {
    return this.edit(actor, async (tx) => {
      const { name } = await findItem(tx, actor, itemId);
      await tx.delete(menuItems).where(eq(menuItems.id, itemId));
      await record(tx, actor, 'menu.item_removed', itemId, { name });
    });
  }

  /** Refuses an order that was made from an outdated menu, because it could lose a dish. */
  reorder(actor: Actor, { categories }: MenuOrder) {
    const { restaurantId } = actor;
    return this.edit(actor, async (tx) => {
      const savedCategories = await tx
        .select({ id: menuCategories.id })
        .from(menuCategories)
        .where(eq(menuCategories.restaurantId, restaurantId));
      const savedItems = await tx
        .select({
          id: menuItems.id,
          categoryId: menuItems.categoryId,
          position: menuItems.position,
        })
        .from(menuItems)
        .where(eq(menuItems.restaurantId, restaurantId));
      const isCurrent =
        hasSameIds(
          savedCategories,
          categories.map(({ id }) => id),
        ) &&
        hasSameIds(
          savedItems,
          categories.flatMap(({ itemIds }) => itemIds),
        );
      if (!isCurrent) throw new CodedException(409, 'OUTDATED');

      for (const [position, { id, itemIds }] of categories.entries()) {
        await tx
          .update(menuCategories)
          .set({ position })
          .where(eq(menuCategories.id, id));
        for (const [place, itemId] of itemIds.entries()) {
          const saved = savedItems.find((item) => item.id === itemId)!;
          if (saved.categoryId === id && saved.position === place) continue;
          await tx
            .update(menuItems)
            .set({ categoryId: id, position: place })
            .where(eq(menuItems.id, itemId));
        }
      }
      await record(tx, actor, 'menu.reordered', restaurantId);
    });
  }

  private edit<T>(
    actor: Actor,
    work: (tx: Transaction, mainLocale: Locale) => Promise<T>,
  ): Promise<T> {
    return withTenant(this.db, actor, async (tx) => {
      const { defaultLocale } = await startEditing(tx, actor.restaurantId);
      return work(tx, defaultLocale);
    });
  }
}

const nextTo = (position: number | null | undefined) => (position ?? -1) + 1;

function requireText(text: Translated, locale: Locale) {
  if (!text[locale]) throw new CodedException(400, 'VALIDATION_FAILED');
}

function findPhoto(src: string | null) {
  if (src === null) return null;
  const photo = dishPhotos.find((candidate) => candidate.src === src);
  if (!photo) throw new CodedException(400, 'VALIDATION_FAILED');
  return photo;
}

async function findCategory(
  tx: Transaction,
  { restaurantId }: Actor,
  id: string,
) {
  const [category] = await tx
    .select()
    .from(menuCategories)
    .where(
      and(
        eq(menuCategories.id, id),
        eq(menuCategories.restaurantId, restaurantId),
      ),
    );
  if (!category) throw new NotFoundException();
  return category;
}

async function findItem(tx: Transaction, { restaurantId }: Actor, id: string) {
  const [item] = await tx
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.id, id), eq(menuItems.restaurantId, restaurantId)));
  if (!item) throw new NotFoundException();
  return item;
}

/** PostgreSQL returns the keys of a text in its own order. */
const textOf = (text: Translated | null | undefined) =>
  JSON.stringify([text?.en, text?.hu]);

function changedFields(before: ItemRow, change: ItemChange) {
  const isSame: Record<keyof ItemInput, () => boolean> = {
    name: () => textOf(change.name) === textOf(before.name),
    description: () =>
      textOf(change.description) === textOf(before.description),
    price: () => change.price === before.price,
    allergens: () =>
      change.allergens?.toSorted().join() ===
      before.allergens.toSorted().join(),
    photo: () => change.photo === (before.photo?.src ?? null),
    isAvailable: () => change.isAvailable === before.isAvailable,
  };
  return (Object.keys(isSame) as (keyof ItemInput)[]).filter(
    (field) => change[field] !== undefined && !isSame[field](),
  );
}

function pickShort(
  { name, price, isAvailable }: Pick<ItemRow, 'name' | 'price' | 'isAvailable'>,
  fields: (keyof ItemInput)[],
) {
  return Object.fromEntries(
    Object.entries({ name, price, isAvailable }).filter(([field]) =>
      fields.includes(field as keyof ItemInput),
    ),
  );
}

function hasSameIds(saved: { id: string }[], sent: string[]) {
  const ids = new Set(sent);
  return (
    ids.size === sent.length &&
    ids.size === saved.length &&
    saved.every(({ id }) => ids.has(id))
  );
}
