import { ServiceType } from '../../../common/enums/service-type.enum';

// Final, all-inclusive prices — exactly what's advertised on the
// marketing site and what the customer app's booking steps display before
// charging, so what's shown is always what's charged.

// Car size the customer picks in the booking flow's Car Details step.
export const SEATING_CAPACITIES = [5, 7] as const;
export type SeatingCapacity = (typeof SEATING_CAPACITIES)[number];

// Used car and PDI are priced by car size. Mirrored in the customer app's
// src/lib/booking/pricing.ts.
export const SEATER_PRICES: Partial<
  Record<ServiceType, Record<SeatingCapacity, number>>
> = {
  [ServiceType.USED_CAR]: { 5: 2000, 7: 2500 },
  [ServiceType.PDI]: { 5: 2500, 7: 3000 },
};

// Services with one flat price. OBD is unreachable from the customer UI
// (kept as CRM-only config). Fleet has no fixed price anywhere and is
// intentionally absent — self-serve booking rejects it and points to a
// contact-sales flow instead.
export const SERVICE_BASE_PRICES: Partial<Record<ServiceType, number>> = {
  [ServiceType.OBD]: 999,
};

// Matches the Slots module's own MIN_ADVANCE_NOTICE_HOURS boundary logic
// in spirit (a time-based cutoff relative to the scheduled slot), but is
// a separate, larger window per the cancellation policy.
export const CANCELLATION_FREE_WINDOW_HOURS = 24;
export const CANCELLATION_FEE_PERCENT = 20;
