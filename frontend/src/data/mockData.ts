import type {
  AttendanceRecord,
  ClassGroup,
  NoticeItem,
  Student,
  StudentRequest,
  TuitionInvoice,
} from '../types/student';
import type { BarDatum } from '../components/charts/BarChartCard';

export const initialStudents: Student[] = [
  {
    id: '1',
    code: 'SV-2024001',
    name: 'Nguyễn Minh Anh',
    className: 'KTPM-01',
    major: 'Kỹ thuật phần mềm',
    year: 'year2',
    status: 'active',
    feeStatus: 'paid',
  },
  {
    id: '2',
    code: 'SV-2024002',
    name: 'Trần Quốc Huy',
    className: 'CNTT-02',
    major: 'Khoa học máy tính',
    year: 'year3',
    status: 'active',
    feeStatus: 'pending',
  },
  {
    id: '3',
    code: 'SV-2024003',
    name: 'Lê Thảo Linh',
    className: 'QTKD-01',
    major: 'Quản trị kinh doanh',
    year: 'year1',
    status: 'paused',
    feeStatus: 'paid',
  },
  {
    id: '4',
    code: 'SV-2024004',
    name: 'Phạm Đăng Khoa',
    className: 'HTTT-03',
    major: 'Hệ thống thông tin',
    year: 'year4',
    status: 'active',
    feeStatus: 'overdue',
  },
  {
    id: '5',
    code: 'SV-2024005',
    name: 'Hoàng Ngọc Trâm',
    className: 'KTPM-02',
    major: 'Kỹ thuật phần mềm',
    year: 'year2',
    status: 'active',
    feeStatus: 'paid',
  },
  {
    id: '6',
    code: 'SV-2024006',
    name: 'Vũ Đức Mạnh',
    className: 'KT-01',
    major: 'Kiến trúc',
    year: 'year1',
    status: 'inactive',
    feeStatus: 'paid',
  },
];

export const tuitionChartByPeriod: Record<string, BarDatum[]> = {
  '6m': [
    { label: 'T1', value: 400 },
    { label: 'T2', value: 300 },
    { label: 'T3', value: 200 },
    { label: 'T4', value: 280 },
    { label: 'T5', value: 190 },
    { label: 'T6', value: 240 },
  ],
  '12m': [
    { label: 'T7', value: 260 },
    { label: 'T8', value: 320 },
    { label: 'T9', value: 390 },
    { label: 'T10', value: 340 },
    { label: 'T11', value: 290 },
    { label: 'T12', value: 360 },
  ],
};

export const recentRequests: StudentRequest[] = [
  {
    id: 'r1',
    studentName: 'Nguyễn Minh Anh',
    meta: 'KTPM-01 • Xin giấy xác nhận sinh viên',
    status: 'pending',
  },
  {
    id: 'r2',
    studentName: 'Trần Quốc Huy',
    meta: 'CNTT-02 • Gia hạn học phí HK1',
    status: 'approved',
  },
  {
    id: 'r3',
    studentName: 'Phạm Đăng Khoa',
    meta: 'HTTT-03 • Cập nhật thông tin học vụ',
    status: 'pending',
  },
];

export const initialClasses: ClassGroup[] = [
  {
    id: 'c1',
    code: 'Lớp KTPM-01',
    program: 'CHÍNH QUY',
    status: 'full',
    capacity: 3,
    enrolled: 3,
    representatives: ['Minh Anh', 'Gia Bảo', 'Tuấn Kiệt'],
  },
  {
    id: 'c2',
    code: 'Lớp CNTT-02',
    program: 'CHÍNH QUY',
    status: 'open',
    capacity: 3,
    enrolled: 2,
    representatives: ['Quốc Huy', 'Khánh Vy'],
  },
  {
    id: 'c3',
    code: 'Lớp QTKD-01',
    program: 'CHẤT LƯỢNG CAO',
    status: 'open',
    capacity: 3,
    enrolled: 1,
    representatives: ['Thảo Linh'],
  },
  {
    id: 'c4',
    code: 'Lớp HTTT-03',
    program: 'LIÊN THÔNG',
    status: 'paused',
    capacity: 2,
    enrolled: 0,
    representatives: [],
  },
];

export const initialInvoices: TuitionInvoice[] = [
  {
    id: 'i1',
    invoiceCode: 'HP-2026-001',
    studentName: 'Nguyễn Minh Anh',
    amount: '12.500.000đ',
    dueDate: '15/12/2026',
    status: 'paid',
  },
  {
    id: 'i2',
    invoiceCode: 'HP-2026-002',
    studentName: 'Trần Quốc Huy',
    amount: '12.500.000đ',
    dueDate: '15/12/2026',
    status: 'pending',
  },
  {
    id: 'i3',
    invoiceCode: 'HP-2026-003',
    studentName: 'Phạm Đăng Khoa',
    amount: '12.500.000đ',
    dueDate: '01/12/2026',
    status: 'overdue',
  },
  {
    id: 'i4',
    invoiceCode: 'HP-2026-004',
    studentName: 'Hoàng Ngọc Trâm',
    amount: '12.500.000đ',
    dueDate: '15/12/2026',
    status: 'paid',
  },
];

export const initialAttendance: AttendanceRecord[] = [
  { studentId: '1', studentName: 'Nguyễn Minh Anh', className: 'KTPM-01', checkInTime: '07:30', status: 'present' },
  { studentId: '2', studentName: 'Trần Quốc Huy', className: 'CNTT-02', checkInTime: '07:30', status: 'present' },
  { studentId: '3', studentName: 'Lê Thảo Linh', className: 'QTKD-01', checkInTime: '07:35', status: 'present' },
  { studentId: '4', studentName: 'Phạm Đăng Khoa', className: 'HTTT-03', checkInTime: '--:--', status: 'absent' },
  { studentId: '5', studentName: 'Hoàng Ngọc Trâm', className: 'KTPM-02', checkInTime: '07:28', status: 'present' },
];

export const initialNotices: NoticeItem[] = [
  {
    id: 'n1',
    title: 'Lịch đăng ký học phần HK2',
    date: '11/12/2026',
    body: 'Cổng đăng ký học phần mở từ 08:00 ngày 15/12/2026 cho toàn bộ sinh viên chính quy.',
    tags: ['Học vụ', 'Quan trọng'],
    read: false,
  },
  {
    id: 'n2',
    title: 'Hạn hoàn tất học phí đợt 1',
    date: '09/12/2026',
    body: 'Sinh viên hoàn tất nghĩa vụ học phí trước ngày 15/12/2026 để cập nhật trạng thái thi.',
    tags: ['Học phí'],
    read: false,
  },
  {
    id: 'n3',
    title: 'Bảo trì hệ thống điểm danh',
    date: '05/12/2026',
    body: 'Hệ thống điểm danh tạm ngưng nâng cấp từ 22:00 đến 23:00 ngày Chủ nhật.',
    tags: ['Hệ thống'],
    read: true,
  },
];
