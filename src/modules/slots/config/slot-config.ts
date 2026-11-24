export type SlotPeriod = 'morning' | 'afternoon' | 'evening';

export interface SlotDefinition {
  time: string;
  period: SlotPeriod;
}

// 9 AM - 5 PM operating hours, 1-hour slots -> 9 start times, 09:00
// through 17:00 (5 PM itself is a bookable slot). Sundays are a week
// off — handled in SlotsService.computeAvailableSlots, not here, since
// it depends on the requested date, not the static slot list.
export const SLOT_DEFINITIONS: SlotDefinition[] = [
  { time: '09:00', period: 'morning' },
  { time: '10:00', period: 'morning' },
  { time: '11:00', period: 'morning' },
  { time: '12:00', period: 'afternoon' },
  { time: '13:00', period: 'afternoon' },
  { time: '14:00', period: 'afternoon' },
  { time: '15:00', period: 'afternoon' },
  { time: '16:00', period: 'afternoon' },
  { time: '17:00', period: 'evening' },
];

export const DEFAULT_MAX_BOOKINGS_PER_SLOT = 5;
export const ADVANCE_BOOKING_WINDOW_DAYS = 30;
export const MIN_ADVANCE_NOTICE_HOURS = 2;
export const CACHE_TTL_SECONDS = 5 * 60;
// Sanity cap on GET /slots/available-dates' [from, to] span — not part of
// the spec's explicit business rules, just a cheap guard against a caller
// requesting an unbounded range.
export const MAX_DATE_RANGE_DAYS = 90;
