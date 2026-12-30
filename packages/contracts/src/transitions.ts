/** Which statuses each status may change to. */
export type Transitions<Status extends string> = Record<
  Status,
  readonly Status[]
>;

/** The statuses that may change to this one. */
export function statusesBefore<Status extends string>(
  transitions: Transitions<Status>,
  next: Status,
): Status[] {
  return (Object.keys(transitions) as Status[]).filter((status) =>
    transitions[status].includes(next),
  );
}
