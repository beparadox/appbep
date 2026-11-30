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

/** From this day of the month on, the calendar looks ahead to the coming 1st. */
export const LOOK_AHEAD_FROM = 25;

/**
 * The tear-off calendar for the opening scene: the last few days of a month, then the 1st
 * of the next. It's always the first of the month on this page; that's the joke.
 *
 * Which 1st: this month's, until the end of the month gets close (the 25th on); then the
 * coming one, so on the 30th it's tomorrow's payday, not the one four weeks ago.
 * Pages run from the front of the pad (torn off first) to the 1st at the back.
 */
export function calendarPages(today: Date, torn = 4): CalendarPage[] {
  const ahead = today.getDate() >= LOOK_AHEAD_FROM ? 1 : 0;
  // The 1st we land on (Date rolls month 12 over into January of next year).
  const first = new Date(today.getFullYear(), today.getMonth() + ahead, 1);
  // Day 0 of that month is the last day of the month before.
  const last = new Date(first.getFullYear(), first.getMonth(), 0);
  const lastMonth = MONTHS[last.getMonth()];
  const pages: CalendarPage[] = [];
  for (let d = last.getDate() - torn + 1; d <= last.getDate(); d++) {
    pages.push({ month: lastMonth, day: d });
  }
  pages.push({ month: MONTHS[first.getMonth()], day: 1 });
  return pages;
}
