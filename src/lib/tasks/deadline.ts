/**
 * Whether a deadline has been reached. A missing or unreadable deadline never
 * counts as expired, so legacy tasks without one stay usable.
 */
export function deadlinePassed(
  deadline: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (deadline === null || deadline === undefined || deadline === "") return false;

  const date = deadline instanceof Date ? deadline : new Date(deadline);
  if (Number.isNaN(date.getTime())) return false;

  return date.getTime() <= now.getTime();
}
