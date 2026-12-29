/** Sizes of the lettering on the plan in screen pixels, which grow with the zoom. */
export function labelPixels(scale: number) {
  const label = Math.min(Math.max(26 * scale, 14), 32);
  return { label, detail: Math.max(14, label * 0.7) };
}
