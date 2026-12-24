const vnDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Today in Vietnam as YYYY-MM-DD, the date format the API takes. */
export const todayVn = () => vnDate.format(new Date());

/** Shows a calendar date (YYYY-MM-DD) or a UTC timestamp as dd/mm/yyyy, the latter on Vietnam's calendar day. */
export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const day = value.includes('T') ? vnDate.format(new Date(value)) : value;
  const [y, m, d] = day.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : value;
}

/** Whole days from a UTC timestamp to today, both counted on Vietnam's calendar. */
export function daysSinceVn(value: string) {
  return Math.round((Date.parse(todayVn()) - Date.parse(vnDate.format(new Date(value)))) / 86_400_000);
}

export const formatMoney = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

/** Prefixes values a spreadsheet would run as a formula (=, +, -, @) so CSV exports stay data. */
export function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** YYYY-MM shown as mm/yyyy. */
export const monthLabel = (month: string) => month.split('-').reverse().join('/');

/** The `count` months before the one containing `today` (YYYY-MM-DD), newest first. */
export function pastMonths(today: string, count: number) {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const total = y * 12 + (m - 1) - (i + 1);
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
  });
}

const vnTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
});
export const formatDateTime = (iso: string | null | undefined) => (iso ? vnTime.format(new Date(iso)) : '—');
