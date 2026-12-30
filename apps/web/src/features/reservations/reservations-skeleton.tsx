import { Skeleton } from '@/components/ui/skeleton';

export function ReservationsSkeleton() {
  return (
    <div className="mt-8 flex flex-col gap-6">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-28 w-full rounded-lg" />
    </div>
  );
}
