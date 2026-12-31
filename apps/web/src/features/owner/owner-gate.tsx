'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { contentId, SkipLink } from '@/components/site/skip-link';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { sitePage } from '@/components/site/styles';
import {
  GateMessage,
  MemberGate,
  type Membership,
} from '@/features/staff/member-gate';
import { Link, usePathname } from '@/i18n/navigation';
import { ApiError } from '@/lib/api/api-error';
import { answerOf } from '@/lib/api/browser';
import { cn } from '@/lib/cn';
import { type Owner, OwnerContext } from './owner-context';

const pages = [
  'menu',
  'tables',
  'hours',
  'staff',
  'reports',
  'history',
] as const;

/** On a phone, the row of tabs is wider than the screen. */
const showTab = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'center' });

/** Owners need no PIN, because their account already says who they are. */
export function OwnerGate({ children }: { children: ReactNode }) {
  const t = useTranslations('Owner.gate');
  return (
    <MemberGate>
      {(membership, userId) =>
        membership.role === 'owner' ? (
          <OwnerFrame
            key={membership.restaurantId}
            membership={membership}
            userId={userId}
          >
            {children}
          </OwnerFrame>
        ) : (
          <GateMessage title={t('title')} text={t('text')}>
            <Button asChild variant="secondary">
              <Link href={`/manage/${membership.slug}/floor`}>
                {t('floor')}
              </Link>
            </Button>
          </GateMessage>
        )
      }
    </MemberGate>
  );
}

function OwnerFrame({
  membership: { restaurantId, slug, name },
  userId,
  children,
}: {
  membership: Membership;
  userId: string;
  children: ReactNode;
}) {
  const t = useTranslations('Owner');
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [isPageOld, setIsPageOld] = useState(false);
  const hasUnsaved = useRef(false);
  const setHasUnsaved = useCallback((value: boolean) => {
    hasUnsaved.current = value;
  }, []);

  const askBeforeLeaving = (event: React.MouseEvent) => {
    const link = (event.target as Element).closest('a');
    const staysHere =
      !link ||
      link.ariaCurrent === 'page' ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey;
    if (staysHere || !hasUnsaved.current) return;
    if (window.confirm(t('leave'))) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const ask: Owner['ask'] = async (answer) => {
    try {
      return await answerOf(answer);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      if (code === 'UNAUTHENTICATED' || code === 'FORBIDDEN') {
        void queryClient.invalidateQueries({ queryKey: ['me'] });
      }
      throw error;
    }
  };

  return (
    <OwnerContext
      value={{
        restaurantId,
        slug,
        restaurantName: name,
        userId,
        ask,
        setIsPageOld,
        setHasUnsaved,
      }}
    >
      <SkipLink />
      {/* The links in it work with a keyboard, which clicks them too */}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <header
        className="border-b border-line"
        onClickCapture={askBeforeLeaving}
      >
        <div
          className={cn(
            sitePage,
            'flex min-h-16 flex-wrap items-center gap-x-6 gap-y-1',
          )}
        >
          <Logo className="max-sm:hidden" />
          <span className="min-w-0 flex-1 truncate type-title font-stretch-[108%]">
            {name}
          </span>
          <Link
            href={`/r/${slug}`}
            className="inline-flex min-h-12 items-center font-semibold underline-offset-4 hover:underline"
          >
            {t('publicPage')}
          </Link>
          <Link
            href={`/manage/${slug}/floor`}
            className="inline-flex min-h-12 items-center font-semibold underline-offset-4 hover:underline"
          >
            {t('toFloor')}
          </Link>
        </div>
        <nav
          aria-label={t('navigation')}
          className={cn(sitePage, 'flex overflow-x-auto')}
        >
          {pages.map((page) => (
            <Link
              key={page}
              href={`/manage/${slug}/${page}`}
              ref={pathname.endsWith(`/${page}`) ? showTab : undefined}
              aria-current={pathname.endsWith(`/${page}`) ? 'page' : undefined}
              className="flex min-h-12 shrink-0 items-center border-b-3 border-transparent px-4 font-semibold text-on-bg-muted transition-colors duration-200 first:-ml-4 hover:text-on-bg focus-visible:-outline-offset-3 aria-[current=page]:border-current aria-[current=page]:text-on-bg"
            >
              {t(`pages.${page}`)}
            </Link>
          ))}
        </nav>
      </header>
      <main
        id={contentId}
        tabIndex={-1}
        className={cn(sitePage, 'py-6 outline-none md:py-10')}
      >
        {isPageOld && (
          <Notice tone="warning" role="alert" className="mb-6">
            {t('oldPage')}
          </Notice>
        )}
        {children}
      </main>
    </OwnerContext>
  );
}
