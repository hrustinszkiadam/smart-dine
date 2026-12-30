import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

const testCard = '4242 4242 4242 4242';

/** Stripe's page is in test mode and takes no real card. */
export function TestCard() {
  const t = useTranslations('Payments');
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(testCard.replaceAll(' ', ''));
    setIsCopied(true);
  };

  return (
    <div className="type-small">
      <p>{t('test')}</p>
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="font-semibold whitespace-nowrap tabular-nums">
          {testCard}
        </span>
        <Button variant="quiet" className="-mx-2 px-2 underline" onClick={copy}>
          <Copy aria-hidden size={18} strokeWidth={1.75} />
          {t('copy')}
        </Button>
        <output>{isCopied && t('copied')}</output>
      </div>
    </div>
  );
}
