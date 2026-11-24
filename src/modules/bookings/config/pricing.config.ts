import { ServiceType } from '../../../common/enums/service-type.enum';
import { PackageTier } from '../../../common/enums/package-tier.enum';

// Final, all-inclusive prices — exactly what's advertised on the
// marketing site and what the customer app's Pricing/Payment steps
// display before charging, so what's shown is always what's charged.
// USED_CAR has no flat price here: it's priced per PACKAGE_PRICES below
// instead. OBD is unreachable from the real customer UI (service was
// pulled from the customer-facing site) — left as historical/CRM-only
// config, not advertised anywhere live, so not corrected to match it.
// Fleet has no fixed price anywhere (marketing literally says "Custom")
// and is intentionally excluded — self-serve booking creation rejects it
// and points to a contact-sales flow instead.
export const SERVICE_BASE_PRICES: Partial<Record<ServiceType, number>> = {
  [ServiceType.PDI]: 2500,
  [ServiceType.OBD]: 999,
};

// Matches the customer app's own USED_CAR_PACKAGES exactly (book/(form)/
// pricing/page.tsx) — the only service with more than one price point.
export const PACKAGE_PRICES: Record<PackageTier, number> = {
  [PackageTier.STANDARD]: 1500,
  [PackageTier.COMPREHENSIVE]: 2500,
};

// Matches the Slots module's own MIN_ADVANCE_NOTICE_HOURS boundary logic
// in spirit (a time-based cutoff relative to the scheduled slot), but is
// a separate, larger window per the cancellation policy.
export const CANCELLATION_FREE_WINDOW_HOURS = 24;
export const CANCELLATION_FEE_PERCENT = 20;
