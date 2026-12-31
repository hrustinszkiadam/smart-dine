import type { SignInProvider } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { signInWith } from '@/lib/api/session';

const names: Record<SignInProvider, string> = {
  google: 'Google',
};

/** Leads back to the page it is on. */
export function SignIn({
  providers,
  failedTo,
}: {
  providers: SignInProvider[];
  /** The page that says so when signing in fails, if this one doesn't. */
  failedTo?: string;
}) {
  const t = useTranslations('SignIn');
  const [pending, setPending] = useState<SignInProvider>();
  const [hasFailed, setHasFailed] = useState(false);

  const signIn = async (provider: SignInProvider) => {
    const here = new URL(window.location.href);
    here.searchParams.delete('error');
    const returnTo = here.pathname + here.search;
    setPending(provider);
    setHasFailed(false);
    try {
      // Stays busy until the browser has left the page
      await signInWith(provider, { returnTo, failedTo: failedTo ?? returnTo });
    } catch {
      setPending(undefined);
      setHasFailed(true);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {providers.map((provider) => (
          <Button
            key={provider}
            variant="secondary"
            isLoading={pending === provider}
            onClick={() => signIn(provider)}
          >
            {t('with', { provider: names[provider] })}
          </Button>
        ))}
      </div>
      {hasFailed && (
        <Notice tone="danger" role="alert">
          {t('failed')}
        </Notice>
      )}
    </>
  );
}
