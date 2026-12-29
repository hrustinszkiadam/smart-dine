'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, Sheet } from '@/components/ui/dialog';
import { Section } from './section';

export function Overlays() {
  const t = useTranslations('Showcase.overlays');

  return (
    <Section title={t('title')}>
      <div className="flex flex-wrap gap-3">
        <Dialog
          trigger={<Button variant="secondary">{t('openDialog')}</Button>}
          title={t('dialogTitle')}
          description={t('dialogText')}
          closeLabel={t('close')}
        >
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary">{t('keep')}</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive">{t('cancel')}</Button>
            </DialogClose>
          </div>
        </Dialog>
        <Sheet
          trigger={<Button variant="secondary">{t('openSheet')}</Button>}
          title={t('sheetTitle')}
          description={t('sheetText')}
          closeLabel={t('close')}
        >
          <DialogClose asChild>
            <Button size="lg">{t('confirm')}</Button>
          </DialogClose>
        </Sheet>
      </div>
    </Section>
  );
}
