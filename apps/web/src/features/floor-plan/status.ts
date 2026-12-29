import type { TableStatus } from '@smartdine/contracts';
import { Clock, type LucideIcon, Receipt, Users } from 'lucide-react';

export const statusStyles: Record<
  TableStatus,
  { icon?: LucideIcon; shape: string; text: string; swatch: string }
> = {
  free: {
    shape: 'fill-surface stroke-wall',
    text: 'fill-ink text-ink',
    swatch: 'border-2 border-wall bg-surface text-ink',
  },
  reserved: {
    icon: Clock,
    shape: 'fill-reserved stroke-on-reserved',
    text: 'fill-on-reserved text-on-reserved',
    swatch: 'bg-reserved text-on-reserved',
  },
  seated: {
    icon: Users,
    shape: 'fill-seated stroke-seated',
    text: 'fill-on-seated text-on-seated',
    swatch: 'bg-seated text-on-seated',
  },
  paying: {
    icon: Receipt,
    shape: 'fill-paying stroke-paying',
    text: 'fill-on-paying text-on-paying',
    swatch: 'bg-paying text-on-paying',
  },
  unavailable: {
    shape: 'fill-sunken stroke-wall',
    text: 'fill-ink text-ink',
    swatch: 'border-2 border-dashed border-wall bg-sunken text-ink',
  },
};

export const selectedStyle = {
  shape: 'fill-accent stroke-accent',
  text: 'fill-on-accent text-on-accent',
  swatch: 'bg-accent text-on-accent',
};
