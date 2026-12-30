import type { Me } from '@smartdine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { deleteAccount, signOut } from '@/lib/api/browser';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SignIn } from '@/features/account/sign-in';

export function Account({
  user,
  providers,
}: {
  user: NonNullable<Me['user']>;
  providers: Me['providers'];
}) {
  const t = useTranslations('MyReservations.account');
  const queryClient = useQueryClient();
  // Everything on the page belonged to that account
  const startOver = () => queryClient.resetQueries();
  const leaving = useMutation({ mutationFn: signOut, onSuccess: startOver });
  const kind = user.isAnonymous ? 'guest' : 'user';

  return (
    <section
      aria-labelledby="account"
      className="flex flex-col items-start gap-4 border-t border-line pt-8"
    >
      <h2 id="account" className="type-title">
        {t('title')}
      </h2>
      <p className="max-w-[55ch] wrap-anywhere">
        {user.isAnonymous
          ? t('guest.text')
          : t('user.text', { name: user.name, email: user.email })}
      </p>
      {user.isAnonymous && providers.length > 0 && (
        <>
          <p className="max-w-[55ch]">{t('guest.signIn')}</p>
          <SignIn providers={providers} returnTo="/me/reservations" />
        </>
      )}
      <div className="flex flex-wrap gap-3">
        {!user.isAnonymous && (
          <Button
            variant="secondary"
            isLoading={leaving.isPending}
            onClick={() => leaving.mutate()}
          >
            {t('signOut')}
          </Button>
        )}
        <ConfirmDialog
          trigger={
            <Button variant="quiet" className="-mx-2 px-2 underline">
              {t(`${kind}.delete`)}
            </Button>
          }
          title={t(`${kind}.deleteTitle`)}
          description={t('deleteText')}
          confirmLabel={t(`${kind}.delete`)}
          keepLabel={t('keep')}
          failedText={t('failed')}
          onConfirm={deleteAccount}
          onDone={startOver}
        />
      </div>
      {leaving.isError && (
        <Notice tone="danger" role="alert">
          {t('failed')}
        </Notice>
      )}
    </section>
  );
}
