export type SlotPeriod = 'morning' | 'afternoon' | 'evening';

export interface SlotDefinition {
  time: string;
  period: SlotPeriod;
}

// 10 AM - 6 PM operating hours. Each inspection takes 1.5 hours, with a
// 1-hour lunch break from 13:00-14:00 (so 13:00 is not a start time —
// the 11:30 slot runs right up to the lunch break, and 14:00 resumes
// right after it). Start times: 10:00, 11:30, 14:00, 15:30 — each one
// completes within the 10-6 window (15:30 + 1.5h = 17:00, leaving the
// last hour of the day, 17:00-18:00, unused rather than overflowing
// past closing). Sundays are a week off — handled in
// SlotsService.computeAvailableSlots, not here, since it depends on the
// requested date, not the static slot list.
export const SLOT_DEFINITIONS: SlotDefinition[] = [
  { time: '10:00', period: 'morning' },
  { time: '11:30', period: 'morning' },
  { time: '14:00', period: 'afternoon' },
  { time: '15:30', period: 'afternoon' },
];

export const DEFAULT_MAX_BOOKINGS_PER_SLOT = 5;
export const ADVANCE_BOOKING_WINDOW_DAYS = 30;
export const MIN_ADVANCE_NOTICE_HOURS = 2;
export const CACHE_TTL_SECONDS = 5 * 60;
// Sanity cap on GET /slots/available-dates' [from, to] span — not part of
// the spec's explicit business rules, just a cheap guard against a caller
// requesting an unbounded range.
export const MAX_DATE_RANGE_DAYS = 90;
