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

// ---- API data (Worker + D1) ----

export type Gender = 'MALE' | 'FEMALE';
export type RoomState = 'AVAILABLE' | 'FULL' | 'MAINTENANCE';
export type RegistrationState = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface RoomDto {
  id: string;
  buildingId: string;
  buildingCode: string;
  buildingName: string;
  roomCode: string;
  roomType: string;
  floor: number;
  genderType: Gender | null;
  capacity: number;
  monthlyPrice: number;
  bedCount: number;
  occupiedBeds: number;
  maintenanceBeds: number;
  status: RoomState;
}

export interface BedDto {
  id: string;
  bedCode: string;
  maintenance: number;
  stayId: string | null;
  registrationId: string | null;
  studentCode: string | null;
  studentName: string | null;
  checkIn: string | null;
  monthlyPrice: number | null;
}

export interface AvailableBedDto {
  id: string;
  bedCode: string;
  roomId: string;
  roomCode: string;
  floor: number;
  roomType: string;
  monthlyPrice: number;
  buildingCode: string;
  preferred: number;
}

export interface RegistrationDto {
  id: string;
  studentCode: string;
  studentName: string;
  gender: Gender | null;
  buildingId: string;
  buildingCode: string;
  desiredRoomType: string;
  semester: string;
  status: RegistrationState;
  rejectReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  needsBed: number;
}

export interface StayDto {
  id: string;
  registrationId: string;
  studentCode: string;
  studentName: string;
  phone: string | null;
  faculty: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  buildingCode: string;
  roomId: string;
  roomCode: string;
  floor: number;
  bedId: string;
  bedCode: string;
  checkIn: string;
  checkOut: string | null;
  status: 'ACTIVE' | 'TRANSFERRED' | 'COMPLETED';
  monthlyPrice: number;
  transferReason: string | null;
  unpaidInvoices: number;
}

export interface NotificationDto {
  id: string;
  type: string;
  message: string;
  reference: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface StudentProfile {
  studentCode: string;
  gender: Gender | null;
  faculty: string | null;
  phone: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
}

export interface RegistrationOptions {
  semesters: string[];
  buildings: { id: string; code: string; name: string; roomTypes: string[] }[];
}
