export function galleryIndex(index: number, count: number, direction: number): number {
  if (count <= 1) return 0;
  return Math.min(count - 1, Math.max(0, index + direction));
}
