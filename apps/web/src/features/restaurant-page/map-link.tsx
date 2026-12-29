'use client';

import { MapPin } from 'lucide-react';
import { useSyncExternalStore, type ReactNode } from 'react';
import { textLink } from '@/components/site/styles';
import { cn } from '@/lib/cn';
import {
  appleMapsUrl,
  googleMapsUrl,
  isAppleDevice,
  type Place,
} from './map-url';

const subscribe = () => () => {};

/** The page is the same for everyone, so the device is only known in the browser. */
export function MapLink({
  children,
  ...place
}: Place & { children: ReactNode }) {
  const isApple = useSyncExternalStore(
    subscribe,
    () => isAppleDevice(navigator.userAgent),
    () => false,
  );

  return (
    <a
      href={isApple ? appleMapsUrl(place) : googleMapsUrl(place)}
      className={cn(textLink, 'mt-1')}
    >
      <MapPin aria-hidden size={20} strokeWidth={1.75} />
      {children}
    </a>
  );
}
