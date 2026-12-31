import { Skeleton } from '@/components/ui/skeleton';

export function MyRestaurantsSkeleton() {
  return (
    <div className="mt-8 flex flex-col gap-3">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}
