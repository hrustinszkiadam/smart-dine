'use client';

import { Copy, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { IconButton } from '@/components/ui/button';
import { ChoiceChips } from '@/components/ui/choice-chip';
import { Menu, MenuItem } from '@/components/ui/menu';
import { Stepper } from '@/components/ui/stepper';
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/tabs';
import { Example, Section } from './section';

const times = [
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
];

export function Choices() {
  const t = useTranslations('Showcase.choices');
  const [guests, setGuests] = useState(2);
  const [time, setTime] = useState<string | undefined>('18:30');
  const stepper = {
    label: t('partySize'),
    decreaseLabel: t('fewer'),
    increaseLabel: t('more'),
    min: 1,
    max: 8,
  };

  return (
    <Section title={t('title')}>
      <Example title={t('partySize')}>
        <div className="flex flex-wrap gap-3">
          <Stepper
            {...stepper}
            value={guests}
            onValueChange={setGuests}
            valueText={t('guests', { count: guests })}
          />
          <Stepper
            {...stepper}
            value={1}
            onValueChange={setGuests}
            valueText={t('guests', { count: 1 })}
            disabled
          />
        </div>
      </Example>
      <Example title={t('times')}>
        <ChoiceChips
          label={t('times')}
          value={time}
          onValueChange={setTime}
          options={times.map((value) => ({
            value,
            label: value,
            disabled: value === '19:00',
          }))}
        />
      </Example>
      <Example title={t('scrolling')}>
        <ChoiceChips
          label={t('scrolling')}
          value={time}
          onValueChange={setTime}
          scrollable
          options={times.map((value) => ({
            value,
            label: value,
            detail: t('tables', { count: value === '19:00' ? 0 : 3 }),
            disabled: value === '19:00',
          }))}
        />
      </Example>
      <Example title={t('tabs')}>
        <Tabs defaultValue="plan">
          <TabList aria-label={t('tabs')}>
            <Tab value="plan">{t('plan')}</Tab>
            <Tab value="list">{t('list')}</Tab>
            <Tab value="history" disabled>
              {t('history')}
            </Tab>
          </TabList>
          <TabPanel value="plan">{t('planText')}</TabPanel>
          <TabPanel value="list">{t('listText')}</TabPanel>
        </Tabs>
      </Example>
      <Example title={t('menu')}>
        <Menu
          trigger={
            <IconButton label={t('actions')} variant="secondary">
              <MoreVertical aria-hidden size={20} strokeWidth={1.75} />
            </IconButton>
          }
        >
          <MenuItem>
            <Pencil aria-hidden size={20} strokeWidth={1.75} />
            {t('edit')}
          </MenuItem>
          <MenuItem disabled>
            <Copy aria-hidden size={20} strokeWidth={1.75} />
            {t('duplicate')}
          </MenuItem>
          <MenuItem destructive>
            <Trash2 aria-hidden size={20} strokeWidth={1.75} />
            {t('delete')}
          </MenuItem>
        </Menu>
      </Example>
    </Section>
  );
}
