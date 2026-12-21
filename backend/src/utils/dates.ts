const vnDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Today's calendar date in Vietnam (YYYY-MM-DD). The Worker clock is UTC. */
export const todayVn = (now = new Date()) => vnDate.format(now);

export const isIsoDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/**
 * Semesters a student can apply for: the one running today and the next one.
 * HK1 runs Aug-Jan, HK2 Feb-May, HK3 (summer) Jun-Jul. Labels look like "2026-2027 HK1".
 */
export function openSemesters(today = todayVn()): [string, string] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const start = month >= 8 ? year : year - 1;
  const term = month >= 8 || month === 1 ? 1 : month <= 5 ? 2 : 3;
  const label = (y: number, t: number) => `${y}-${y + 1} HK${t}`;
  return [label(start, term), term === 3 ? label(start + 1, 1) : label(start, term + 1)];
}

/** First and last day of a semester label such as "2026-2027 HK1" (HK1 Aug-Jan, HK2 Feb-May, HK3 Jun-Jul). */
export function semesterRange(label: string) {
  const start = Number(label.slice(0, 4));
  const term = label.slice(-1);
  if (term === '1') return { start: `${start}-08-01`, end: `${start + 1}-01-31` };
  if (term === '2') return { start: `${start + 1}-02-01`, end: `${start + 1}-05-31` };
  return { start: `${start + 1}-06-01`, end: `${start + 1}-07-31` };
}
