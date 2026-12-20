const vnDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Today in Vietnam as YYYY-MM-DD, the date format the API takes. */
export const todayVn = () => vnDate.format(new Date());

/** Shows a YYYY-MM-DD date or an ISO timestamp as dd/mm/yyyy. */
export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : value;
}

export const formatMoney = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

/** Prefixes values a spreadsheet would run as a formula (=, +, -, @) so CSV exports stay data. */
export function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
