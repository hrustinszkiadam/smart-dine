import type { SignInProvider } from '@smartdine/contracts';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { getPathname } from '@/i18n/navigation';
import { signInWith } from '@/lib/api/browser';

const names: Record<SignInProvider, string> = {
  google: 'Google',
};

export function SignIn({
  providers,
  returnTo,
}: {
  providers: SignInProvider[];
  /** A path without its language. */
  returnTo: string;
}) {
  const t = useTranslations('SignIn');
  const locale = useLocale();
  const signIn = useMutation({
    mutationFn: (provider: SignInProvider) =>
      signInWith(provider, getPathname({ href: returnTo, locale })),
  });

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {providers.map((provider) => (
          <Button
            key={provider}
            variant="secondary"
            // Stays busy until the browser has left the page
            isLoading={!signIn.isError && signIn.variables === provider}
            onClick={() => signIn.mutate(provider)}
          >
            {t('with', { provider: names[provider] })}
          </Button>
        ))}
      </div>
      {signIn.isError && (
        <Notice tone="danger" role="alert">
          {t('failed')}
        </Notice>
      )}
    </>
  );
}
