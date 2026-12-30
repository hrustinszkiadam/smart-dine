import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PreferencesMenu } from '@/components/site/preferences-menu';
import { Logo } from '@/components/ui/logo';
import { Link } from '@/i18n/navigation';

export function DemoHeader({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations('Demo');

  return (
    <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-line px-4">
      <Link href="/" aria-label={t('home')} className="rounded-md p-1">
        <Logo />
      </Link>
      <div className="min-w-0 flex-1 truncate">{title}</div>
      {children}
      <PreferencesMenu className="mr-0" />
    </header>
  );
}
