'use client';

import { Menu, Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Popover } from 'radix-ui';
import { type ReactNode, useRef } from 'react';
import { IconButton } from '@/components/ui/button';
import { LanguageSwitch } from '@/features/preferences/language-switch';
import { ThemeSwitch } from '@/features/preferences/theme-switch';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { siteLink } from './styles';

/** With `sections` it is the phone's whole menu, not only the preferences. */
export function PreferencesMenu({
  sections,
  label: ownLabel,
  className,
  children,
}: {
  sections?: { href: string; label: string }[];
  label?: string;
  className?: string;
  /** Above the preferences. */
  children?: ReactNode;
}) {
  const t = useTranslations('Preferences');
  const site = useTranslations('Site');
  const hasFollowedLink = useRef(false);
  const label = ownLabel ?? site(sections ? 'menu' : 'preferences');
  const Icon = sections ? Menu : Settings2;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton label={label} className={cn('-mr-3', className)}>
          <Icon aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align="end"
          sideOffset={8}
          collisionPadding={16}
          // Returning the focus to the trigger would scroll back up from the section
          onCloseAutoFocus={(event) => {
            if (hasFollowedLink.current) event.preventDefault();
            hasFollowedLink.current = false;
          }}
          className="z-50 flex flex-col gap-4 rounded-md border border-line bg-surface p-4 text-ink shadow-floating transition-opacity duration-200 starting:opacity-0"
        >
          {sections && (
            <nav
              aria-label={site('navigation')}
              className="flex flex-col border-b border-line pb-2"
            >
              {sections.map((section) => (
                <Popover.Close key={section.href} asChild>
                  <Link
                    href={section.href}
                    onClick={() => {
                      hasFollowedLink.current = true;
                    }}
                    className={cn(siteLink, 'justify-start')}
                  >
                    {section.label}
                  </Link>
                </Popover.Close>
              ))}
            </nav>
          )}
          {children}
          <div className="flex flex-col gap-1">
            <span aria-hidden className="type-small font-semibold">
              {t('language')}
            </span>
            <LanguageSwitch />
          </div>
          <div className="flex flex-col gap-1">
            <span aria-hidden className="type-small font-semibold">
              {t('theme')}
            </span>
            <ThemeSwitch />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
