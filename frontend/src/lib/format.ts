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
