'use client';

import { useTranslations } from 'next-intl';

export const contentId = 'content';

/** The first Tab stop on a page, which jumps over the navigation. */
export function SkipLink() {
  const t = useTranslations('Site');
  return (
    <a
      href={`#${contentId}`}
      onClick={(event) => {
        // Following it would add a history entry that the router ignores on the way back
        event.preventDefault();
        document.getElementById(contentId)?.focus();
      }}
      className="fixed top-2 left-2 z-50 inline-flex min-h-12 items-center rounded-md bg-surface px-4 font-semibold text-ink not-focus:sr-only"
    >
      {t('skip')}
    </a>
  );
}
