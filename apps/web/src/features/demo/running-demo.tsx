import { type Demo } from '@smartdine/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { ListChecks, RotateCcw, Smartphone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/tabs';
import { useLive } from '@/features/staff/use-live';
import { TableLink } from '@/features/table-order/table-link';
import { getPathname } from '@/i18n/navigation';
import { answerOf, api, ApiError } from '@/lib/api/browser';
import { resetDemo } from '@/lib/api/generated';
import { cn } from '@/lib/cn';
import { useSavedState } from '@/lib/use-saved-state';
import { DemoHeader } from './demo-header';
import { Guide } from './guide';
import {
  demoKey,
  type GuestView,
  guestViews,
  type Panel,
  panels,
} from './panels';

/** Presses inside the frames don't reach this page, so it can't tell when nobody is there. */
const idleMinutes = 60;

/** Three real screens, each with its own connection. They share only the restaurant. */
export function RunningDemo({
  demo: { restaurantId, slug, table, employees, done },
}: {
  demo: Demo;
}) {
  const t = useTranslations('Demo');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<Panel>('guest');
  const [guestView, setGuestView] = useSavedState<GuestView>(
    `demo-view:${slug}`,
    'book',
  );
  const [isGuideHidden, setGuideHidden] = useSavedState('demo-guide', false);

  useLive({
    auth: { restaurantId },
    outdates: { 'tables.changed': [demoKey], 'tickets.changed': [demoKey] },
    idleMinutes,
    onRefused: () => queryClient.invalidateQueries({ queryKey: demoKey }),
  });

  const pathTo = (href: string) => getPathname({ href, locale });
  const guestPaths = { book: `/demo/${slug}/book`, table: `/t/${table.token}` };

  return (
    <div className="flex h-dvh min-h-[36rem] flex-col">
      <DemoHeader title={<h1 className="type-title">{t('title')}</h1>}>
        {isGuideHidden && (
          <Button
            variant="quiet"
            className={headerButton}
            onClick={() => setGuideHidden(false)}
          >
            <ListChecks aria-hidden size={20} strokeWidth={1.75} />
            <span className={headerLabel}>{t('guide.show')}</span>
          </Button>
        )}
        <Dialog
          trigger={
            <Button variant="quiet" className={headerButton}>
              <Smartphone aria-hidden size={20} strokeWidth={1.75} />
              <span className={headerLabel}>{t('phone.open')}</span>
            </Button>
          }
          title={t('phone.title')}
          description={t(table.isOpen ? 'phone.text' : 'tableClosed', {
            label: table.label,
          })}
          closeLabel={t('close')}
        >
          {table.isOpen && <TableLink token={table.token} />}
        </Dialog>
        <ConfirmDialog
          trigger={
            <Button variant="quiet" className={headerButton}>
              <RotateCcw aria-hidden size={20} strokeWidth={1.75} />
              <span className={headerLabel}>{t('reset.open')}</span>
            </Button>
          }
          variant="primary"
          title={t('reset.title')}
          description={t('reset.text')}
          confirmLabel={t('reset.confirm')}
          keepLabel={t('reset.keep')}
          failedText={(error) =>
            t(
              error instanceof ApiError && error.code === 'RATE_LIMITED'
                ? 'tooMany'
                : 'failed',
            )
          }
          onConfirm={async () => {
            const fresh = await answerOf(
              resetDemo({ client: api, body: { locale } }),
            );
            queryClient.setQueryData(demoKey, fresh);
          }}
        />
      </DemoHeader>

      {!isGuideHidden && (
        <Guide
          done={done}
          table={table}
          panel={panel}
          guestView={guestView}
          onGo={(next) => {
            setPanel(next.panel);
            if (next.guestView) setGuestView(next.guestView);
          }}
          onHide={() => setGuideHidden(true)}
        />
      )}

      <main className="flex min-h-0 flex-1 flex-col">
        <Tabs
          value={panel}
          onValueChange={(next) => setPanel(next as Panel)}
          className="flex min-h-0 flex-1 flex-col xl:grid xl:grid-cols-[minmax(0,24rem)_minmax(0,1.2fr)_minmax(0,1fr)]"
        >
          <TabList className="shrink-0 xl:hidden">
            {panels.map((name) => (
              <Tab key={name} value={name} className="flex-1">
                {t(`panel.${name}`)}
              </Tab>
            ))}
          </TabList>
          {panels.map((name) => (
            <TabPanel
              key={name}
              value={name}
              forceMount
              className="flex min-h-0 flex-1 flex-col border-line p-0 max-xl:data-[state=inactive]:hidden xl:border-l xl:first-of-type:border-l-0"
            >
              <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-1">
                <h2 className="type-title max-xl:sr-only">
                  {t(`panel.${name}`)}
                </h2>
                {name === 'guest' && (
                  <SegmentedControl
                    label={t('guest.label')}
                    value={guestView}
                    onValueChange={setGuestView}
                    options={guestViews.map((view) => ({
                      value: view,
                      label: t(`guest.${view}`, { label: table.label }),
                    }))}
                    className="h-11 max-xl:w-full"
                  />
                )}
                {name !== 'guest' && (
                  <p
                    className={cn(
                      'type-small text-on-bg-muted',
                      name === 'kitchen' && 'xl:hidden',
                    )}
                  >
                    {t('pins', {
                      list: employees
                        .map((employee) => `${employee.name} ${employee.pin}`)
                        .join(', '),
                    })}
                  </p>
                )}
                {name === 'kitchen' && (
                  <p className="type-small text-on-bg-muted max-xl:hidden">
                    {t('kitchenHint')}
                  </p>
                )}
              </div>
              {name === 'guest' ? (
                guestViews.map((view) => (
                  <Screen
                    key={view}
                    title={t(`guest.${view}`, { label: table.label })}
                    src={pathTo(guestPaths[view])}
                    isHidden={view !== guestView}
                  />
                ))
              ) : (
                <Screen
                  title={t(`panel.${name}`)}
                  src={pathTo(`/manage/${slug}/${name}`)}
                />
              )}
            </TabPanel>
          ))}
        </Tabs>
      </main>
    </div>
  );
}

const headerButton = 'px-2';
const headerLabel = 'max-lg:sr-only';

/** Loads only once it is on screen, and then stays as the visitor left it. */
function Screen({
  title,
  src,
  isHidden = false,
}: {
  title: string;
  src: string;
  isHidden?: boolean;
}) {
  return (
    // oxlint-disable-next-line react/iframe-missing-sandbox -- it's this site, and needs its cookies
    <iframe
      loading="lazy"
      title={title}
      src={src}
      className={cn('min-h-0 w-full flex-1 bg-bg', isHidden && 'hidden')}
    />
  );
}
