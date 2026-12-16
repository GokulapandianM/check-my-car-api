import { BadRequestException, Injectable } from '@nestjs/common';
import { ServiceType } from '../../common/enums/service-type.enum';
import {
  SEATER_PRICES,
  SERVICE_BASE_PRICES,
  SeatingCapacity,
} from './config/pricing.config';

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
  // does the base-price/multiplier arithmetic on top of it.
  // seatingCapacity is required for services priced by car size (used car,
  // PDI) and ignored for the rest.
  compute(
    serviceType: ServiceType,
    cityMultiplier: number,
    discountAmount: number,
    seatingCapacity?: SeatingCapacity,
  ): PricingBreakdown {
    let rawBase: number | undefined;
    const bySeats = SEATER_PRICES[serviceType];
    if (bySeats) {
      if (!seatingCapacity) {
        throw new BadRequestException(
          'Please choose whether the car is a 5 seater or 7 seater',
        );
      }
      rawBase = bySeats[seatingCapacity];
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
