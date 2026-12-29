import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import { siteLinks } from '@/components/site/site-links';

export default function SiteLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={siteLinks} />
      {children}
      <SiteFooter links={siteLinks} />
    </div>
  );
}
