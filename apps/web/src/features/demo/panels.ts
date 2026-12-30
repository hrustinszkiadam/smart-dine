export const panels = ['guest', 'floor', 'kitchen'] as const;
export type Panel = (typeof panels)[number];

export const guestViews = ['book', 'table'] as const;
export type GuestView = (typeof guestViews)[number];

export const demoKey = ['demo'];
