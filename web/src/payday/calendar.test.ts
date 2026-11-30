import { describe, expect, it } from 'vitest';
import { calendarPages } from './calendar';

describe('calendarPages', () => {
  it('tears off the end of last month, then lands on the 1st of this one', () => {
    expect(calendarPages(new Date(2026, 10, 30))).toEqual([
      { month: 'October', day: 28 },
      { month: 'October', day: 29 },
      { month: 'October', day: 30 },
      { month: 'October', day: 31 },
      { month: 'November', day: 1 },
    ]);
  });

  it('knows short months and leap years', () => {
    expect(calendarPages(new Date(2028, 2, 9), 2)).toEqual([
      { month: 'February', day: 28 },
      { month: 'February', day: 29 },
      { month: 'March', day: 1 },
    ]);
    expect(calendarPages(new Date(2027, 2, 9), 1)[0]).toEqual({ month: 'February', day: 28 });
  });

  it('wraps from January back to last December', () => {
    expect(calendarPages(new Date(2027, 0, 15), 1)).toEqual([
      { month: 'December', day: 31 },
      { month: 'January', day: 1 },
    ]);
  });
});
