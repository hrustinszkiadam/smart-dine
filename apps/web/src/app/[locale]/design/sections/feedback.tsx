import { useTranslations } from 'next-intl';
import { tableStatuses } from '@smartdine/contracts';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusTag } from '@/components/ui/status-tag';
import { Example, Section } from './section';

export function Feedback() {
  const t = useTranslations('Showcase.feedback');

  return (
    <Section title={t('title')}>
      <Example title={t('notices')}>
        <div className="max-w-2xl space-y-3">
          <Notice tone="info">{t('info')}</Notice>
          <Notice tone="success">{t('success')}</Notice>
          <Notice tone="warning">{t('warning')}</Notice>
          <Notice
            tone="danger"
            action={<Button variant="secondary">{t('retry')}</Button>}
          >
            {t('danger')}
          </Notice>
        </div>
      </Example>
      <Example title={t('statuses')}>
        <div className="flex flex-wrap gap-2">
          {tableStatuses.map((status) => (
            <StatusTag key={status} status={status}>
              {t(status)}
            </StatusTag>
          ))}
        </div>
      </Example>
      <Example title={t('skeleton')}>
        <div className="flex max-w-sm gap-3">
          <Skeleton className="size-18 shrink-0" />
          <div className="flex-1 space-y-2 py-1">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton />
            <Skeleton className="w-4/5" />
          </div>
        </div>
      </Example>
    </Section>
  );
}
