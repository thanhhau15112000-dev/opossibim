export type NavSection =
  | 'dashboard'
  | 'residents'
  | 'rooms'
  | 'registrations'
  | 'billing'
  | 'maintenance'
  | 'notices'
  | 'settings';

export type StayStatus = 'staying' | 'pending_checkin' | 'checked_out';
export type InvoiceStatus = 'paid' | 'partial' | 'unpaid';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';
export type RoomStatus = 'available' | 'full' | 'maintenance';
export type RoomFilter = 'all' | RoomStatus;
export type MaintenanceStatus = 'new' | 'assigned' | 'in_progress' | 'completed';
export type MaintenancePriority = 'urgent' | 'medium' | 'low';

export interface Resident {
  id: string;
  studentCode: string;
  name: string;
  phone: string;
  building: string;
  roomCode: string;
  bedCode: string;
  stayStatus: StayStatus;
  feeStatus: InvoiceStatus;
}

export interface DormRoom {
  id: string;
  building: string;
  roomCode: string;
  roomType: string;
  monthlyPrice?: number;
  amenities?: string[];
  status: RoomStatus;
  capacity: number;
  occupied: number;
  occupants: string[];
}

export interface DormRegistration {
  ownerUserId?: string;
  id: string;
  studentCode: string;
  studentName: string;
  preferredBuilding: string;
  roomType: string;
  submittedAt: string;
  status: RegistrationStatus;
  rejectReason?: string;
}

export interface DormInvoice {
  ownerUserId?: string;
  id: string;
  invoiceCode: string;
  period: string;
  studentName: string;
  roomCode: string;
  roomFee: number;
  electricOld: number;
  electricNew: number;
  waterOld: number;
  waterNew: number;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: InvoiceStatus;
}

export interface MaintenanceTicket {
  ownerUserId?: string;
  id: string;
  ticketCode: string;
  roomCode: string;
  reportedBy: string;
  category?: string;
  equipment: string;
  description: string;
  priority?: MaintenancePriority;
  createdAt: string;
  technician?: string;
  assignNote?: string;
  resolutionNote?: string;
  repairCost?: number;
  status: MaintenanceStatus;
}

export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  body: string;
  tags: string[];
  read: boolean;
}
