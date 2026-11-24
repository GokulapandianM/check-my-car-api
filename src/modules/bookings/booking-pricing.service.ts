import { BadRequestException, Injectable } from '@nestjs/common';
import { ServiceType } from '../../common/enums/service-type.enum';
import { PackageTier } from '../../common/enums/package-tier.enum';
import { PACKAGE_PRICES, SERVICE_BASE_PRICES } from './config/pricing.config';

export interface PricingBreakdown {
  basePrice: number;
  discountAmount: number;
  gstAmount: number;
  amount: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

@Injectable()
export class BookingPricingService {
  // discountAmount is expected to already be computed and validated by
  // CouponsService.validate() before this is called — this service only
  // does the base-price/multiplier arithmetic on top of it. packageTier
  // is required for USED_CAR (its only price points are per-tier) and
  // ignored for every other service type.
  compute(
    serviceType: ServiceType,
    cityMultiplier: number,
    discountAmount: number,
    packageTier?: PackageTier,
  ): PricingBreakdown {
    let rawBase: number | undefined;
    if (serviceType === ServiceType.USED_CAR) {
      if (!packageTier) {
        throw new BadRequestException(
          'packageTier is required for used_car bookings',
        );
      }
      rawBase = PACKAGE_PRICES[packageTier];
    } else {
      rawBase = SERVICE_BASE_PRICES[serviceType];
    }
    if (rawBase === undefined) {
      throw new BadRequestException(
        `${serviceType} bookings require a custom quote — please contact sales`,
      );
    }

    const basePrice = round2(rawBase * cityMultiplier);
    const taxable = Math.max(0, basePrice - discountAmount);
    // These prices are already final/all-inclusive (see pricing.config's
    // own comment) — adding GST on top here would charge more than what
    // the customer was shown, which is the exact mismatch this exists to
    // prevent. No separate tax line; amount simply equals the taxable
    // total.
    const gstAmount = 0;
    const amount = round2(taxable + gstAmount);

    return { basePrice, discountAmount, gstAmount, amount };
  }
}
