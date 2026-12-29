import type { Restaurant } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { sitePage } from '@/components/site/styles';
import { FloorPreview } from '@/features/floor-plan/floor-preview';
import { cn } from '@/lib/cn';

export function RestaurantRoom({
  restaurant: { name, room, tables },
}: {
  restaurant: Restaurant;
}) {
  const t = useTranslations('Restaurant');

  return (
    <section
      aria-labelledby="room"
      className="bg-sunken py-12 text-ink lg:py-18"
    >
      <div
        className={cn(
          sitePage,
          'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-12',
        )}
      >
        <div className="flex flex-col gap-2">
          <h2 id="room" className="type-heading">
            {t('room')}
          </h2>
          <p className="max-w-[55ch]">
            {t('roomText', {
              count: tables.length,
              max: Math.max(...tables.map(({ seats }) => seats)),
            })}
          </p>
        </div>
        <FloorPreview
          room={room}
          tables={tables.map((table) => ({ table, status: 'free' }))}
          label={t('planLabel', { name })}
        />
      </div>
    </section>
  );
}
