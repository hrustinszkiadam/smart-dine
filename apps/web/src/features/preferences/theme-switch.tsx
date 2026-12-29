'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
  chooseTheme,
  readTheme,
  subscribeToTheme,
  themes,
} from '@/lib/theme/theme';

const icons = { light: Sun, dark: Moon, system: Monitor };

export function ThemeSwitch() {
  const t = useTranslations('Preferences');
  const theme = useSyncExternalStore(
    subscribeToTheme,
    () => readTheme(document.cookie),
    () => 'system' as const,
  );

  return (
    <SegmentedControl
      label={t('theme')}
      value={theme}
      onValueChange={chooseTheme}
      options={themes.map((value) => ({
        value,
        label: t(value),
        icon: icons[value],
      }))}
      iconOnly
    />
  );
}
