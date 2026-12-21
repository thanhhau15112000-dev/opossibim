export type StayStatus = 'staying' | 'pending_checkin' | 'checked_out';
/** An invoice is settled in full once, so it is either unpaid or paid. */
export type InvoiceStatus = 'paid' | 'unpaid';
export type PaymentMethod = 'BANK' | 'CASH';
export type RoomStatus = 'available' | 'full' | 'maintenance';
export type RoomFilter = 'all' | RoomStatus;
export type MaintenanceStatus = 'new' | 'in_progress' | 'completed' | 'cancelled';
export type MaintenanceCancelReason = 'duplicate' | 'working' | 'not_dorm' | 'other';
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
  /** Billing month, YYYY-MM. */
  period: string;
  residentId: string;
  studentName: string;
  roomCode: string;
  roomFee: number;
  electricOld: number;
  electricNew: number;
  waterOld: number;
  waterNew: number;
  totalAmount: number;
  /** YYYY-MM-DD */
  dueDate: string;
  status: InvoiceStatus;
  paidVia?: PaymentMethod;
  /** YYYY-MM-DD */
  paidAt?: string;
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
  /** Calendar day in Vietnam, YYYY-MM-DD. */
  createdAt: string;
  status: MaintenanceStatus;
  /** Day the office marked the ticket completed or cancelled. */
  closedAt?: string;
  resolutionNote?: string;
  cancelReason?: MaintenanceCancelReason;
  /** Required when cancelReason is 'other'. */
  cancelNote?: string;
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
  /** 1 when the whole room is closed for maintenance, whatever its beds. */
  roomMaintenance: number;
  status: RoomState;
  /** Each bed's state in bed-code order; consecutive pairs form one bunk bed. */
  beds: BedStatus[];
}

export type BedStatus = 'occupied' | 'free' | 'maintenance';

export interface BedDto {
  id: string;
  bedCode: string;
  maintenance: number;
  stayId: string | null;
  registrationId: string | null;
  studentCode: string | null;
  studentName: string | null;
  faculty: string | null;
  phone: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  checkIn: string | null;
  monthlyPrice: number | null;
}

/** A bed of the student's own room: roommates carry public fields only. */
export interface RoommateBedDto {
  id: string;
  bedCode: string;
  maintenance: number;
  studentName: string | null;
  faculty: string | null;
  mine: number;
}

export interface MyRoomDto {
  roomId: string;
  roomCode: string;
  buildingCode: string;
  floor: number;
  roomType: string;
  beds: RoommateBedDto[];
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
  faculty: string | null;
  phone: string | null;
  buildingId: string;
  buildingCode: string;
  desiredRoomType: string;
  semester: string;
  priorityGroup: PriorityGroup;
  note: string | null;
  status: RegistrationState;
  rejectReason: string | null;
  /** The reviewer's note sent with an approval. */
  reviewNote: string | null;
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
  /** Free text from the sender, shown under the translated sentence. */
  note: string | null;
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

export type PriorityGroup = 'NONE' | 'POLICY' | 'POOR' | 'ETHNIC_REMOTE' | 'ORPHAN_DISABLED';
export const priorityGroups: PriorityGroup[] = ['NONE', 'POLICY', 'POOR', 'ETHNIC_REMOTE', 'ORPHAN_DISABLED'];

/** One room type a student may ask for in a building: price and size ranges, and beds open right now. */
export interface RoomTypeOption {
  type: string;
  priceFrom: number;
  priceTo: number;
  capacityFrom: number;
  capacityTo: number;
  freeBeds: number;
}

export interface RegistrationOptions {
  semesters: { code: string; start: string; end: string }[];
  buildings: { id: string; code: string; name: string; roomTypes: RoomTypeOption[] }[];
}
