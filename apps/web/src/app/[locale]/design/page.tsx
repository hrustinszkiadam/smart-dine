import { useTranslations } from 'next-intl';
import { LanguageSwitch } from '@/features/preferences/language-switch';
import { ThemeSwitch } from '@/features/preferences/theme-switch';
import { Logo } from '@/components/ui/logo';
import { Buttons } from './sections/buttons';
import { Choices } from './sections/choices';
import { Feedback } from './sections/feedback';
import { Forms } from './sections/forms';
import { Foundations } from './sections/foundations';
import { Overlays } from './sections/overlays';

export default function DesignPage() {
  const t = useTranslations('Showcase');

  return (
    <main className="mx-auto max-w-[1200px] space-y-18 px-4 py-8 md:px-6 lg:px-10">
      <header className="space-y-6">
        <Logo withWordmark />
        <h1 className="type-display">{t('title')}</h1>
        <p className="max-w-[65ch]">{t('intro')}</p>
        <div className="flex flex-wrap gap-3">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </header>
      <Foundations />
      <Buttons />
      <Forms />
      <Choices />
      <Overlays />
      <Feedback />
    </main>
  );
}
