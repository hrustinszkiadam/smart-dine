import { z } from 'zod';

export const tableShapes = ['round', 'square', 'rectangle'] as const;
export const tableShapeSchema = z.enum(tableShapes);
export type TableShape = z.infer<typeof tableShapeSchema>;

const centimeters = z.number().int();
const pointSchema = z.object({ x: centimeters, y: centimeters });

/** Positions are the table's center, in centimeters from the room's top left corner. */
export const floorTableSchema = z.object({
  id: z.uuid(),
  label: z.string().min(1).max(8),
  seats: z.number().int().min(1).max(20),
  shape: tableShapeSchema,
  x: centimeters,
  y: centimeters,
  width: centimeters.positive(),
  height: centimeters.positive(),
  rotation: z.number().int().min(0).max(359),
});
export type FloorTable = z.infer<typeof floorTableSchema>;

export const roomFeatureKinds = [
  'window',
  'door',
  'bar',
  'kitchen',
  'plant',
] as const;

/** What makes a room recognizable. Windows and doors lie on a wall from one point to another; the rest fill that rectangle. */
export const roomFeatureSchema = z.object({
  kind: z.enum(roomFeatureKinds),
  from: pointSchema,
  to: pointSchema,
});
export type RoomFeature = z.infer<typeof roomFeatureSchema>;

export const roomSchema = z.object({
  outline: z.array(pointSchema).min(3),
  features: z.array(roomFeatureSchema),
});
export type Room = z.infer<typeof roomSchema>;

export const tableStatuses = [
  'free',
  'reserved',
  'seated',
  'paying',
  'unavailable',
] as const;
export type TableStatus = (typeof tableStatuses)[number];
