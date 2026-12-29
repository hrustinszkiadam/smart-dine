'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, IconButton } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { Example, Section } from './section';

const variants = ['primary', 'secondary', 'quiet', 'destructive'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

export function Buttons() {
  const t = useTranslations('Showcase.buttons');

  return (
    <Section title={t('title')}>
      <p className="max-w-[65ch] text-muted">{t('hint')}</p>
      {variants.map((variant) => (
        <Example key={variant} title={t(variant)}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant={variant}>{t('label')}</Button>
            <Button variant={variant} disabled>
              {t('disabled')}
            </Button>
            <Button variant={variant} isLoading>
              {t('loading')}
            </Button>
          </div>
        </Example>
      ))}
      <Example title={t('sizes')}>
        <div className="flex flex-wrap items-center gap-3">
          {sizes.map((size) => (
            <Button key={size} size={size} variant="secondary">
              {t(size)}
            </Button>
          ))}
          <Button asChild variant="secondary">
            <Link href="/">{t('link')}</Link>
          </Button>
        </div>
      </Example>
      <Example title={t('icon')}>
        <div className="flex flex-wrap items-center gap-3">
          <IconButton label={t('edit')}>
            <Pencil aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
          <IconButton label={t('edit')} variant="secondary">
            <Pencil aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
          <IconButton label={t('delete')} variant="destructive">
            <Trash2 aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
          <IconButton label={t('edit')} size="sm" variant="secondary">
            <Pencil aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
          <IconButton label={t('delete')} disabled>
            <Trash2 aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
        </div>
      </Example>
    </Section>
  );
}
