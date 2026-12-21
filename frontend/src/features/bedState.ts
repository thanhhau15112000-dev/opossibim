export type BedState = 'empty' | 'occupied' | 'maintenance';

/** A resident decides the state first; an empty bed is either free or under maintenance. */
export const bedState = (bed: { maintenance: number; studentName: string | null }): BedState =>
  bed.studentName ? 'occupied' : bed.maintenance ? 'maintenance' : 'empty';

/**
 * Beds in bed-code order form bunk beds two by two: the odd code is the lower bed, the even code the upper.
 * A room with an odd bed count ends with a single lower bed.
 */
export function bunksOf<T>(beds: T[]): { lower: T; upper: T | null }[] {
  const bunks: { lower: T; upper: T | null }[] = [];
  for (let i = 0; i < beds.length; i += 2) bunks.push({ lower: beds[i], upper: beds[i + 1] ?? null });
  return bunks;
}
