import { type NewMember, newMemberSchema } from '@smartdine/contracts';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input } from '@/components/ui/field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { api } from '@/lib/api/browser';
import { addMember, listMembers, removeMember } from '@/lib/api/generated';
import { focusSoon } from '@/lib/focus-soon';
import { useOwner } from '../owner-context';
import { ownerProblem, useOwnerChange, useOwnerQuery } from '../owner-data';
import { focusFirstError, Loaded, Problem } from '../parts';

const roles = ['staff', 'owner'] as const;

export function Accounts() {
  const t = useTranslations('Owner.staff');
  const common = useTranslations('Owner');
  const problems = useTranslations('Owner.problems');
  const { restaurantId, userId } = useOwner();
  const members = useOwnerQuery(['members'], (signal) =>
    listMembers({ client: api, path: { restaurantId }, signal }),
  );
  const removing = useOwnerChange(
    (id: string, path) =>
      removeMember({ client: api, path: { ...path, userId: id } }),
    { isPublic: false },
  );

  return (
    <section
      aria-labelledby="accounts"
      className="flex flex-col items-start gap-4"
    >
      <h2 id="accounts" tabIndex={-1} className="type-title">
        {t('accounts')}
      </h2>
      <p className="max-w-[55ch] text-on-bg-muted">{t('accountsText')}</p>
      <Loaded query={members}>
        {({ items }) => (
          <ul className="w-full divide-y divide-line border-y border-line">
            {items.map(({ userId: id, name, email, role }) => (
              <li
                key={id}
                className="flex min-h-16 items-center justify-between gap-4 py-2"
              >
                <div className="min-w-0">
                  <p className="wrap-anywhere">
                    {name}
                    {id === userId && ` ${t('you')}`}
                  </p>
                  <p className="type-small wrap-anywhere text-on-bg-muted">
                    {t('accountLine', { role: t(`roles.${role}`), email })}
                  </p>
                </div>
                {id !== userId && (
                  <ConfirmDialog
                    trigger={
                      <IconButton label={t('removeAccount', { name })}>
                        <X aria-hidden size={20} strokeWidth={1.75} />
                      </IconButton>
                    }
                    title={t('removeAccountTitle', { name })}
                    description={t('removeAccountText')}
                    confirmLabel={t('removeAccess')}
                    keepLabel={common('keep')}
                    failedText={(error) => problems(ownerProblem(error))}
                    onConfirm={() => removing.mutateAsync(id)}
                    onDone={() => focusSoon('accounts')}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <AccountForm />
    </section>
  );
}

function AccountForm() {
  const t = useTranslations('Owner.staff');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<NewMember['role']>('staff');
  const [wasSent, setWasSent] = useState(false);
  const isWrong = !newMemberSchema.shape.email.safeParse(email).success;
  const adding = useOwnerChange(
    (body: NewMember, path) => addMember({ client: api, path, body }),
    { isPublic: false },
  );

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adding.isPending) return;
    setWasSent(true);
    if (isWrong) return focusFirstError(event.currentTarget);
    adding.mutate(
      { email: email.trim(), role },
      {
        onSuccess: () => {
          setEmail('');
          setWasSent(false);
        },
      },
    );
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex w-full flex-col items-start gap-4"
    >
      <Field
        label={t('email')}
        hint={t('emailHint')}
        error={wasSent && isWrong ? t('emailWrong') : undefined}
        className="w-full max-w-md"
      >
        <Input
          type="email"
          name="email"
          autoComplete="off"
          maxLength={254}
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <SegmentedControl
        label={t('role')}
        value={role}
        onValueChange={setRole}
        options={roles.map((value) => ({ value, label: t(`roles.${value}`) }))}
      />
      <Problem error={adding.error} />
      <Button type="submit" variant="secondary" isLoading={adding.isPending}>
        {t('addAccount')}
      </Button>
    </form>
  );
}
