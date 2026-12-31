import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import { contentId, SkipLink } from '@/components/site/skip-link';
import { siteLinks } from '@/components/site/site-links';

export default function SiteLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <SiteHeader links={siteLinks} />
      <div
        id={contentId}
        tabIndex={-1}
        className="flex flex-1 flex-col outline-none"
      >
        {children}
      </div>
      <SiteFooter links={siteLinks} />
    </div>
  );
}
