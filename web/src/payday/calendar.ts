const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface CalendarPage {
  month: string;
  day: number;
}

/**
 * The tear-off calendar for the opening scene: the last few days of last month, then the
 * 1st of this one. It's always the first of the month on this page; that's the joke.
 * Pages run from the front of the pad (torn off first) to the 1st at the back.
 */
export function calendarPages(today: Date, torn = 4): CalendarPage[] {
  const y = today.getFullYear();
  const m = today.getMonth();
  // Day 0 of this month is the last day of last month.
  const last = new Date(y, m, 0);
  const lastMonth = MONTHS[last.getMonth()];
  const pages: CalendarPage[] = [];
  for (let d = last.getDate() - torn + 1; d <= last.getDate(); d++) {
    pages.push({ month: lastMonth, day: d });
  }
  pages.push({ month: MONTHS[m], day: 1 });
  return pages;
}
