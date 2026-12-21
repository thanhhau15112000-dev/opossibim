/**
 * Lightweight domain-data localizer so mock/backend Vietnamese domain labels
 * (buildings, room types, amenities, equipment categories, notice tags, months)
 * render cleanly in English when i18n.language === 'en'.
 */

const EXACT_EN_MAP: Record<string, string> = {
  // Buildings
  'Tòa A': 'Building A',
  'Tòa B': 'Building B',
  'Tất cả sinh viên': 'All Students',

  // Room types
  'PHÒNG 4 GIƯỜNG • TIÊU CHUẨN': '4-BED ROOM • STANDARD',
  'PHÒNG 4 GIƯỜNG • MÁY LẠNH': '4-BED ROOM • A/C',
  'PHÒNG 2 GIƯỜNG • DỊCH VỤ': '2-BED ROOM • SERVICE',
  'Phòng 4 giường • Tiêu chuẩn': '4-Bed Room • Standard',
  'Phòng 4 giường • Máy lạnh': '4-Bed Room • A/C',
  'Phòng 2 giường • Dịch vụ': '2-Bed Room • Service',

  // Amenities & categories
  'Giường tầng': 'Bunk bed',
  'Quạt trần': 'Ceiling fan',
  'Máy lạnh': 'Air conditioner',
  'Dịch vụ': 'Service',
  'Tủ lạnh mini': 'Mini fridge',
  'Điện': 'Electrical',
  'Nước': 'Plumbing',
  'Nội thất': 'Furniture',

  // Maintenance equipment
  'Bóng đèn': 'Light bulb',
  'Ổ cắm': 'Power outlet',
  'Vòi sen': 'Shower',
  'Vòi lavabo': 'Sink tap',
  'Bồn cầu': 'Toilet',
  'Đường ống thoát nước': 'Drain pipe',
  'Tủ đồ': 'Wardrobe',
  'Bàn ghế': 'Desk and chair',
  'Khóa cửa': 'Door lock',

  // Notice tags
  'Khoản thu': 'Billing',
  'Quan trọng': 'Important',
  'Bảo trì': 'Maintenance',
  'Nội quy KTX': 'Dorm Rules',
  'Đăng ký nội trú': 'Registration',
  'Phòng & Giường': 'Rooms & Beds',
  'Sinh viên nội trú': 'Residents',
  'Lưu trú': 'Accommodation',
  'Nhắc nợ': 'Debt Reminder',

  // Months on chart
  T1: 'Jan',
  T2: 'Feb',
  T3: 'Mar',
  T4: 'Apr',
  T5: 'May',
  T6: 'Jun',
  T7: 'Jul',
  T8: 'Aug',
  T9: 'Sep',
  T10: 'Oct',
  T11: 'Nov',
  T12: 'Dec',

  ...(import.meta.env.MODE === 'staging' ? {
  // Semesters
  'HK1 2026–2027': 'Term 1 • 2026–2027',
  'HK1 • 2026–2027': 'Term 1 • 2026–2027',

  // Sample maintenance items & technicians
  'Đèn LED học tập': 'Study LED Lamp',
  'Ban quản lý KTX': 'Dorm Management',
  'Lê Văn Hùng (KTV)': 'Lê Văn Hùng (Tech)',
  'Trần Minh Tâm (KTV)': 'Trần Minh Tâm (Tech)',
  'Lê Văn Hùng (KTV Điện - Lạnh)': 'Lê Văn Hùng (HVAC Tech)',
  'Trần Minh Tâm (KTV Điện - Nước)': 'Trần Minh Tâm (MEP Tech)',
  'Phạm Quang Vinh (KTV Nội thất)': 'Phạm Quang Vinh (Furniture Tech)',

  // Sample mock descriptions & notices
  'Phòng dịch vụ Tòa B đang bảo trì, vui lòng chọn loại phòng khác.':
    'Service rooms in Building B are under maintenance. Please choose another room type.',
  'Quạt trần kêu to và rung lắc khi bật mức 3.':
    'Ceiling fan makes loud noise and vibrates at speed 3.',
  'Máy lạnh rò rỉ nước, cần vệ sinh và nạp gas.':
    'Air conditioner is leaking water; needs cleaning and refrigerant refill.',
  'Kiểm tra đường ống thoát nước và bổ sung gas R32.':
    'Inspect drain pipe and top up R32 refrigerant.',
  'Bóng đèn khu vực giường G-01 bị nhấp nháy.':
    'LED lamp near bed G-01 is flickering.',
  'Đã thay mới bóng LED 18W và kiểm tra ổn định.':
    'Replaced 18W LED bulb and verified stable operation.',
  'Phát hành hóa đơn phí nội trú & điện nước tháng 12/2026':
    'December 2026 Dormitory Fee & Utility Invoices Issued',
  'Ban quản lý KTX đã phát hành hóa đơn tháng 12/2026. Sinh viên vui lòng thanh toán trước ngày 20/12/2026.':
    'Dormitory management has issued December 2026 invoices. Residents please complete payment before 20/12/2026.',
  'Hoàn tất sửa chữa đèn LED tại phòng A-101':
    'Completed LED Lamp Repair in Room A-101',
  'Kỹ thuật viên Trần Minh Tâm đã hoàn thành phiếu bảo trì BT-2026-003 và bàn giao lại thiết bị.':
    'Technician Trần Minh Tâm completed ticket BT-2026-003 and handed over the equipment.',
  'Thông báo lịch tổng vệ sinh & kiểm tra nội quy cuối tháng':
    'Monthly General Cleaning & Dormitory Rules Inspection',
  'Các phòng Tòa A và Tòa B giữ gìn vệ sinh chung và kiểm tra thiết bị điện trước 18:00 ngày Chủ nhật.':
    'All rooms in Building A and Building B must keep common areas clean and check electrical devices before 18:00 Sunday.',
  } : {}),
};

export function localizeLabel(value: string, lang: string): string {
  if (lang !== 'en') return value;
  const trimmed = value.trim();
  if (EXACT_EN_MAP[trimmed]) return EXACT_EN_MAP[trimmed];

  // Dynamic patterns (e.g., "Phòng A-101" -> "Room A-101", "Tòa A" prefix)
  if (/^Phòng\s+/i.test(trimmed)) {
    return trimmed.replace(/^Phòng\s+/i, 'Room ');
  }
  if (/^Tòa\s+/i.test(trimmed)) {
    return trimmed.replace(/^Tòa\s+/i, 'Building ');
  }
  return value;
}
