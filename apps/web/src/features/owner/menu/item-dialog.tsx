import {
  type Allergen,
  allergens as allAllergens,
  dishPhotos,
  type ItemInput,
  type MenuItem,
  type Restaurant,
  translate,
} from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { type ReactNode, type SubmitEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { api } from '@/lib/api/browser';
import { addItem, changeItem, removeItem } from '@/lib/api/generated';
import { parsePrice, priceText } from '@/lib/price-input';
import { ownerProblem, useOwnerChange } from '../owner-data';
import { draftOf, lacks, Problem, textOf, TranslatedFields } from '../parts';

type ItemFormProps = {
  restaurant: Restaurant;
  onDone: () => void;
} & (
  | { item: MenuItem; categoryId?: undefined }
  | { item?: undefined; categoryId: string }
);
type ItemDialogProps = ItemFormProps extends infer Props
  ? Props extends ItemFormProps
    ? Omit<Props, 'onDone'> & { trigger: ReactNode }
    : never
  : never;

export function ItemDialog({ trigger, ...props }: ItemDialogProps) {
  const t = useTranslations('Owner');
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      trigger={trigger}
      open={isOpen}
      onOpenChange={setIsOpen}
      title={t(props.item ? 'menu.itemTitle' : 'menu.addItem')}
      closeLabel={t('close')}
    >
      <ItemForm {...props} onDone={() => setIsOpen(false)} />
    </Dialog>
  );
}

function ItemForm({ restaurant, item, categoryId, onDone }: ItemFormProps) {
  const t = useTranslations('Owner');
  const problems = useTranslations('Owner.problems');
  const { currency, defaultLocale: mainLocale } = restaurant;
  const [name, setName] = useState(() => draftOf(item?.name));
  const [description, setDescription] = useState(() =>
    draftOf(item?.description),
  );
  const [price, setPrice] = useState(item ? priceText(item.price) : '');
  const [allergens, setAllergens] = useState<Allergen[]>(item?.allergens ?? []);
  const [photo, setPhoto] = useState(item?.photo?.src ?? null);
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [wasSent, setWasSent] = useState(false);

  const amount = parsePrice(price, currency);
  const errors = {
    name: !name[mainLocale].trim() && t('required'),
    description: lacks(description, mainLocale) && t('alsoMainLanguage'),
    price: amount === undefined && t(`menu.priceWrong.${currency}`),
  };
  const errorOf = (field: keyof typeof errors) =>
    (wasSent && errors[field]) || undefined;

  const saving = useOwnerChange<ItemInput, unknown>((body, path) =>
    item
      ? changeItem({
          client: api,
          path: { ...path, menuItemId: item.id },
          body,
        })
      : addItem({ client: api, path, body: { ...body, categoryId } }),
  );
  const removing = useOwnerChange((menuItemId: string, path) =>
    removeItem({ client: api, path: { ...path, menuItemId } }),
  );

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setWasSent(true);
    if (Object.values(errors).some(Boolean) || saving.isPending) return;
    saving.mutate(
      {
        name: textOf(name)!,
        description: textOf(description),
        price: amount!,
        allergens,
        photo,
        isAvailable,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TranslatedFields
        label={t('menu.name')}
        value={name}
        onChange={setName}
        mainLocale={mainLocale}
        isRequired
        error={errorOf('name')}
        maxLength={120}
      />
      <Field label={t('menu.price', { currency })} error={errorOf('price')}>
        <Input
          inputMode={currency === 'HUF' ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className="max-w-40 tabular-nums"
        />
      </Field>
      <Checkbox
        label={t('menu.available')}
        checked={isAvailable}
        onCheckedChange={(checked) => setIsAvailable(checked === true)}
      />
      <TranslatedFields
        label={t('menu.description')}
        value={description}
        onChange={setDescription}
        mainLocale={mainLocale}
        error={errorOf('description')}
        maxLength={500}
        isLong
      />
      <AllergenChoice value={allergens} onChange={setAllergens} />
      <PhotoChoice value={photo} onChange={setPhoto} />
      <Problem error={saving.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {item && (
          <ConfirmDialog
            trigger={
              <Button
                type="button"
                variant="quiet"
                className="px-2 text-danger"
              >
                {t('menu.removeItem')}
              </Button>
            }
            title={t('menu.removeItemTitle')}
            description={t('menu.removeItemText')}
            confirmLabel={t('menu.removeItem')}
            keepLabel={t('keep')}
            failedText={(error) => problems(ownerProblem(error))}
            onConfirm={() => removing.mutateAsync(item.id)}
            onDone={onDone}
          />
        )}
        <Button type="submit" isLoading={saving.isPending} className="ml-auto">
          {t('save')}
        </Button>
      </div>
    </form>
  );
}

function AllergenChoice({
  value,
  onChange,
}: {
  value: Allergen[];
  onChange: (value: Allergen[]) => void;
}) {
  const t = useTranslations('Owner.menu');
  const names = useTranslations('Allergens');
  return (
    <fieldset>
      <legend className="font-semibold">{t('allergens')}</legend>
      <div className="mt-1 grid grid-cols-2 gap-x-4">
        {allAllergens.map((allergen) => (
          <Checkbox
            key={allergen}
            label={names(allergen)}
            checked={value.includes(allergen)}
            onCheckedChange={(checked) =>
              onChange(
                checked === true
                  ? [...value, allergen]
                  : value.filter((own) => own !== allergen),
              )
            }
          />
        ))}
      </div>
    </fieldset>
  );
}

function PhotoChoice({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (src: string | null) => void;
}) {
  const t = useTranslations('Owner.menu');
  const locale = useLocale();
  const name = useId();
  const option =
    'flex size-18 cursor-pointer items-center justify-center overflow-hidden rounded-md border-2 border-line text-center type-small has-checked:border-accent has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink';
  return (
    <fieldset>
      <legend className="font-semibold">{t('photo')}</legend>
      <p className="type-small text-muted">{t('photoHint')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <label className={option}>
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === null}
            onChange={() => onChange(null)}
          />
          {t('noPhoto')}
        </label>
        {dishPhotos.map(({ src, alt }) => (
          <label key={src} className={option}>
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === src}
              onChange={() => onChange(src)}
            />
            <Image
              src={src}
              alt={translate(alt, locale).text}
              width={72}
              height={72}
              className="size-full object-cover"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
