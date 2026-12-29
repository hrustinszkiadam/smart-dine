'use client';

import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Example, Section } from './section';

export function Forms() {
  const t = useTranslations('Showcase.forms');
  const options = (
    <>
      <option value="inside">{t('inside')}</option>
      <option value="terrace">{t('terrace')}</option>
    </>
  );

  return (
    <Section title={t('title')}>
      <div className="grid items-start gap-6 md:grid-cols-3">
        <Example title={t('default')}>
          <Field label={t('name')} hint={t('nameHint')}>
            <Input autoComplete="off" />
          </Field>
          <Field label={t('note')}>
            <Textarea />
          </Field>
          <Field label={t('area')}>
            <Select>{options}</Select>
          </Field>
        </Example>
        <Example title={t('error')}>
          <Field label={t('email')} error={t('emailError')}>
            <Input type="email" defaultValue="anna@" autoComplete="off" />
          </Field>
          <Field label={t('note')} error={t('noteError')}>
            <Textarea />
          </Field>
          <Field label={t('area')} error={t('areaError')}>
            <Select defaultValue="terrace">{options}</Select>
          </Field>
        </Example>
        <Example title={t('disabled')}>
          <Field label={t('name')}>
            <Input disabled defaultValue={t('nameValue')} />
          </Field>
          <Field label={t('note')}>
            <Textarea disabled />
          </Field>
          <Field label={t('area')}>
            <Select disabled>{options}</Select>
          </Field>
        </Example>
      </div>
      <Example title={t('checkboxes')}>
        <div>
          <Checkbox label={t('unchecked')} />
          <Checkbox label={t('checked')} defaultChecked />
          <Checkbox label={t('disabledChecked')} defaultChecked disabled />
          <Checkbox label={t('terms')} error={t('termsError')} />
        </div>
      </Example>
    </Section>
  );
}
