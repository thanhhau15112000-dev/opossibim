import type { RegistrationDto } from '../types/dorm';

/** Pending applications in review order: priority groups first, as a dorm does on paper; otherwise first come, first served. */
export function pendingQueue(rows: RegistrationDto[]) {
  return rows
    .filter((r) => r.status === 'PENDING')
    .sort((a, b) => Number(a.priorityGroup === 'NONE') - Number(b.priorityGroup === 'NONE')
      || (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''));
}
