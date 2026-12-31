import type { CategoryInput, Menu, Restaurant } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api } from '@/lib/api/browser';
import {
  addCategory,
  removeCategory,
  renameCategory,
} from '@/lib/api/generated';
import { focusSoon } from '@/lib/focus-soon';
import { ownerProblem, useOwnerChange } from '../owner-data';
import {
  draftOf,
  focusFirstError,
  FormDialog,
  Problem,
  textOf,
  TranslatedFields,
} from '../parts';

type Category = Menu['categories'][number];

interface CategoryFormProps {
  restaurant: Restaurant;
  /** Leave it out for a new one. */
  category?: Category;
  onDone: () => void;
}

export function CategoryDialog({
  trigger,
  ...props
}: Omit<CategoryFormProps, 'onDone'> & { trigger: ReactNode }) {
  const t = useTranslations('Owner.menu');
  return (
    <FormDialog
      trigger={trigger}
      title={t(props.category ? 'categoryTitle' : 'addCategory')}
    >
      {(close) => <CategoryForm {...props} onDone={close} />}
    </FormDialog>
  );
}

function CategoryForm({ restaurant, category, onDone }: CategoryFormProps) {
  const t = useTranslations('Owner');
  const problems = useTranslations('Owner.problems');
  const mainLocale = restaurant.defaultLocale;
  const [name, setName] = useState(() => draftOf(category?.name));
  const [wasSent, setWasSent] = useState(false);
  const isMissing = !name[mainLocale].trim();

  const saving = useOwnerChange<CategoryInput, unknown>((body, path) =>
    category
      ? renameCategory({
          client: api,
          path: { ...path, categoryId: category.id },
          body,
        })
      : addCategory({ client: api, path, body }),
  );
  const removing = useOwnerChange((categoryId: string, path) =>
    removeCategory({ client: api, path: { ...path, categoryId } }),
  );

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving.isPending) return;
    setWasSent(true);
    if (isMissing) return focusFirstError(event.currentTarget);
    saving.mutate({ name: textOf(name)! }, { onSuccess: onDone });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TranslatedFields
        label={t('menu.name')}
        value={name}
        onChange={setName}
        mainLocale={mainLocale}
        isRequired
        error={wasSent && isMissing ? t('required') : undefined}
        maxLength={60}
      />
      <Problem error={saving.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {category && (
          <ConfirmDialog
            trigger={
              <Button
                type="button"
                variant="quiet"
                className="px-2 text-danger"
              >
                {t('menu.removeCategory')}
              </Button>
            }
            title={t('menu.removeCategoryTitle')}
            description={t('menu.removeCategoryText', {
              count: category.items.length,
            })}
            confirmLabel={t('menu.removeCategory')}
            keepLabel={t('keep')}
            failedText={(error) => problems(ownerProblem(error))}
            onConfirm={() => removing.mutateAsync(category.id)}
            onDone={() => {
              onDone();
              focusSoon('add-category');
            }}
          />
        )}
        <Button type="submit" isLoading={saving.isPending} className="ml-auto">
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
