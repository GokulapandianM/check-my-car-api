import { SlotPeriod } from '../config/slot-config';

export interface SlotAvailability {
  time: string;
  period: SlotPeriod;
  available: boolean;
  spotsLeft: number;
}

export interface AvailableSlotsResult {
  date: string;
  city: string;
  slots: SlotAvailability[];
}

export interface AvailableDateResult {
  date: string;
  hasAvailability: boolean;
  totalAvailable: number;
}
