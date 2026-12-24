import type { BadgeTone } from '../components/ui';
import type { MaintenancePriority, MaintenanceStatus, MaintenanceTicket } from '../types/dorm';

export const STATUS_TONE: Record<MaintenanceStatus, BadgeTone> = {
  new: 'warning',
  in_progress: 'info',
  completed: 'success',
  cancelled: 'neutral',
};

export const PRIORITY_ORDER: Record<MaintenancePriority, number> = { urgent: 0, medium: 1, low: 2 };

export const isOpen = (tk: MaintenanceTicket) => tk.status === 'new' || tk.status === 'in_progress';

/** Open tickets, urgent ones first, then the longest waiting. */
export const openQueue = (tickets: MaintenanceTicket[]) => tickets
  .filter(isOpen)
  .sort((a, b) => PRIORITY_ORDER[a.priority ?? 'medium'] - PRIORITY_ORDER[b.priority ?? 'medium']
    || a.createdAt.localeCompare(b.createdAt));
