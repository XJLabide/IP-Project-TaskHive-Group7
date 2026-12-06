/**
 * Category photography from the Browse cards, shared with My Work and the
 * task page so one task looks the same wherever it appears. Credits are
 * recorded in docs/Design Guidelines/Task Category Photo Credits.md.
 */
const categoryPhotos: Record<string, string> = {
  errands:
    "https://images.unsplash.com/photo-1738716619472-34389316c715?auto=format&fit=crop&w=960&q=80",
  delivery:
    "https://images.unsplash.com/photo-1774560745853-bcd965d85d12?auto=format&fit=crop&w=960&q=80",
  cleaning:
    "https://images.unsplash.com/photo-1759846866217-e627e4478f82?auto=format&fit=crop&w=960&q=80",
  repairs:
    "https://images.unsplash.com/photo-1771122453274-d3270e73cf94?auto=format&fit=crop&w=960&q=80",
  moving:
    "https://images.unsplash.com/photo-1700165644892-3dd6b67b25bc?auto=format&fit=crop&w=960&q=80",
  tutoring:
    "https://images.unsplash.com/photo-1758685733926-00cba008215b?auto=format&fit=crop&w=960&q=80",
  writing:
    "https://images.unsplash.com/photo-1759984782211-3a02ca78e6ac?auto=format&fit=crop&w=960&q=80",
  design:
    "https://images.unsplash.com/photo-1500160503851-c04cefe545a9?auto=format&fit=crop&w=960&q=80",
  translation:
    "https://images.unsplash.com/photo-1673515335152-f2589ba8bb7a?auto=format&fit=crop&w=960&q=80",
};

const fallbackPhoto = categoryPhotos.errands;

/** A category photo, falling back to errands like the Browse cards do. */
export function categoryPhoto(category: string): string {
  const key = category.trim().toLowerCase();
  return categoryPhotos[key] ?? fallbackPhoto;
}
