import { useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';
import { Example, Section } from './section';

const colors = [
  'bg-bg',
  'bg-on-bg',
  'bg-on-bg-muted',
  'bg-surface',
  'bg-sunken',
  'bg-ink',
  'bg-muted',
  'bg-line',
  'bg-wall',
  'bg-accent',
  'bg-accent-hover',
  'bg-on-accent',
  'bg-accent-soft',
  'bg-accent-ink',
  'bg-reserved',
  'bg-on-reserved',
  'bg-seated',
  'bg-on-seated',
  'bg-paying',
  'bg-on-paying',
  'bg-danger',
  'bg-on-danger',
  'bg-ok',
];

const types = [
  'type-display',
  'type-heading',
  'type-title',
  'text-base',
  'type-small',
  'type-label',
];

export function Foundations() {
  const t = useTranslations('Showcase.foundations');

  return (
    <Section title={t('title')}>
      <Example title={t('logo')}>
        <div className="flex flex-wrap items-center gap-6">
          <Logo withWordmark />
          <Logo />
          <Logo className="[&>svg]:size-4" />
          <Logo className="[&>svg]:size-18" />
        </div>
      </Example>
      <Example title={t('colors')}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {colors.map((color) => (
            <li key={color} className="flex items-center gap-2">
              <span
                className={`size-10 shrink-0 rounded-md border border-wall ${color}`}
              />
              <span className="type-small">{color.slice(3)}</span>
            </li>
          ))}
        </ul>
      </Example>
      <Example title={t('type')}>
        <ul className="space-y-4">
          {types.map((type) => (
            <li key={type}>
              <span className="block type-small text-muted">{type}</span>
              <span className={type}>{t('sample')}</span>
            </li>
          ))}
        </ul>
      </Example>
    </Section>
  );
}
