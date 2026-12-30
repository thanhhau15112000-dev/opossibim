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

export interface MaintenanceTicket {
  ownerUserId?: string;
  id: string;
  ticketCode: string;
  roomId?: string;
  roomCode: string;
  reportedBy: string;
  isOwn?: boolean;
  sharedWithRoom?: boolean;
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

export interface MaintenanceDto {
  id: string;
  ticketCode: string;
  roomId: string;
  roomCode: string;
  buildingCode: string;
  reportedBy: string | null;
  isOwn: boolean;
  sharedWithRoom: boolean;
  category: string;
  equipment: string;
  description: string;
  priority: MaintenancePriority;
  status: 'NEW' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  resolutionNote: string | null;
  cancelReason: MaintenanceCancelReason | null;
  cancelNote: string | null;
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

export type VerificationStatus = 'PENDING' | 'MATCHED' | 'VERIFIED' | 'MISMATCH';

export interface StudentProfile {
  id?: string;
  studentCode: string;
  gender: Gender | null;
  faculty: string | null;
  phone: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  verificationStatus?: VerificationStatus;
  cardCheckedAt?: string | null;
  verificationNote?: string | null;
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

/** From /api/invoices. Months are YYYY-MM; times are ISO strings. */
export interface InvoiceDto {
  id: string;
  invoiceCode: string;
  month: string;
  dueDate: string;
  totalAmount: number;
  status: 'UNPAID' | 'PAID';
  studentName: string;
  studentCode: string;
  roomCodes: string | null;
  paidVia: PaymentMethod | null;
  paidAt: string | null;
  /** Last time the student said they had transferred; the invoice stays unpaid until the bank confirms. */
  claimedAt: string | null;
}

export interface InvoiceItemDto {
  kind: 'ROOM' | 'ELECTRICITY' | 'WATER' | 'DAMAGE';
  periodStart: string;
  periodEnd: string;
  residentDays: number | null;
  totalResidentDays: number | null;
  amount: number;
  note: string | null;
  roomCode: string;
  readingOld: number | null;
  readingNew: number | null;
}

export type PaymentEventType =
  | 'ISSUED' | 'QR_OPENED' | 'QR_CLOSED' | 'TRANSFER_CLAIMED' | 'BANK_RECEIVED' | 'BANK_MATCHED'
  | 'BANK_REVIEW' | 'MANUAL_MATCHED' | 'REVIEW_CLOSED' | 'CASH_RECORDED';

export interface PaymentEventDto {
  id: string;
  type: PaymentEventType;
  note: string | null;
  createdAt: string;
  actorName: string | null;
  invoiceCode?: string | null;
  transactionAmount?: number | null;
}

export interface InvoiceDetailDto extends InvoiceDto {
  items: InvoiceItemDto[];
  events: PaymentEventDto[];
  /** Only for the owner of an unpaid invoice. */
  payTo: { bank: string; account: string; amount: number; content: string } | null;
}

export interface UtilityRateDto { id: string; effectiveFrom: string; electricPrice: number; waterPrice: number }

export interface PeriodRoomDto {
  roomId: string;
  roomCode: string;
  buildingCode: string;
  residents: number;
  /** Null on a room's first reading: the starting value is entered by hand. */
  electricOld: number | null;
  waterOld: number | null;
}

export interface PeriodDto {
  month: string;
  ended: boolean;
  closed: boolean;
  /** The only month that can be closed next; null before the first close. */
  nextMonth: string | null;
  rate: UtilityRateDto | null;
  rooms: PeriodRoomDto[];
}

export interface ClosePeriodResultDto { month: string; invoices: number; rooms: number; unbilled: { roomCode: string; amount: number }[] }

export interface BankTransactionDto {
  id: string;
  sepayId: string;
  receivedAt: string;
  description: string;
  amount: number;
  status: 'REVIEW' | 'MATCHED' | 'CLOSED';
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  invoiceCode: string | null;
  suggestedCode: string | null;
  suggestedAmount: number | null;
}
