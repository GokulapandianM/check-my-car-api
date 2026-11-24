// Not a class-validator input DTO — the spec's "vehicle-response.dto.ts"
// describes a response shape, and this codebase's established convention
// (Cities/VehicleMaster) is to document response shapes as plain
// interfaces, not validated DTOs, since nothing validates outbound data.
import { FuelType, TransmissionType } from '../../../common/enums/vehicle.enum';

export interface PopulatedRef {
  _id: string;
  name: string;
  slug: string;
}

export interface VehicleResponse {
  id: string;
  owner: string;
  brandId: PopulatedRef;
  modelId: PopulatedRef;
  year: number;
  variant?: string;
  fuelType: FuelType;
  transmissionType: TransmissionType;
  color?: string;
  registrationNumber?: string;
  vin?: string;
  odometer?: number;
  createdAt: Date;
  updatedAt: Date;
}
