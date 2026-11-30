import { describe, expect, it } from 'vitest';
import { calendarPages } from './calendar';

/** Just the 1st it lands on, as "Month 1". */
const landsOn = (d: Date) => {
  const pages = calendarPages(d);
  return `${pages[pages.length - 1].month} ${pages[pages.length - 1].day}`;
};

describe('calendarPages', () => {
  it('tears off the end of last month, then lands on the 1st of this one', () => {
    expect(calendarPages(new Date(2026, 11, 1))).toEqual([
      { month: 'November', day: 27 },
      { month: 'November', day: 28 },
      { month: 'November', day: 29 },
      { month: 'November', day: 30 },
      { month: 'December', day: 1 },
    ]);
  });

  it('looks ahead to the coming 1st from the 25th on', () => {
    expect(landsOn(new Date(2026, 10, 24))).toBe('November 1');
    expect(landsOn(new Date(2026, 10, 25))).toBe('December 1');
    expect(calendarPages(new Date(2026, 10, 30))).toEqual([
      { month: 'November', day: 27 },
      { month: 'November', day: 28 },
      { month: 'November', day: 29 },
      { month: 'November', day: 30 },
      { month: 'December', day: 1 },
    ]);
  });

  it('looks ahead across the new year', () => {
    expect(calendarPages(new Date(2026, 11, 31), 2)).toEqual([
      { month: 'December', day: 30 },
      { month: 'December', day: 31 },
      { month: 'January', day: 1 },
    ]);
  });

  it('knows short months and leap years', () => {
    expect(calendarPages(new Date(2028, 2, 9), 2)).toEqual([
      { month: 'February', day: 28 },
      { month: 'February', day: 29 },
      { month: 'March', day: 1 },
    ]);
    // Late February looks ahead, through the 29th in a leap year...
    expect(calendarPages(new Date(2028, 1, 26), 1)[0]).toEqual({ month: 'February', day: 29 });
    // ...and the 28th otherwise.
    expect(calendarPages(new Date(2027, 1, 26), 1)[0]).toEqual({ month: 'February', day: 28 });
  });

  it('wraps from January back to last December', () => {
    expect(calendarPages(new Date(2027, 0, 15), 1)).toEqual([
      { month: 'December', day: 31 },
      { month: 'January', day: 1 },
    ]);
  });
});
