import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { FuelType, TransmissionType } from '../common/enums/vehicle.enum';

export type VehicleDocument = HydratedDocument<Vehicle>;

@Schema({ timestamps: true })
export class Vehicle {
  // NOTE: type must be MongooseSchema.Types.ObjectId, not Types.ObjectId —
  // see the note in booking.schema.ts for why.
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  owner!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Brand', required: true })
  brandId!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'VehicleModel',
    required: true,
  })
  modelId!: Types.ObjectId;

  @Prop({ required: true })
  year!: number;

  @Prop({ trim: true })
  variant?: string;

  @Prop({ type: String, enum: FuelType, required: true })
  fuelType!: FuelType;

  @Prop({ type: String, enum: TransmissionType, required: true })
  transmissionType!: TransmissionType;

  @Prop({ trim: true })
  color?: string;

  // Optional and scoped unique-per-owner (see the partial index below) —
  // Phase 1's version was required + globally unique, which predates the
  // Vehicle Master Data module and this endpoint's actual spec.
  @Prop({ uppercase: true, trim: true })
  registrationNumber?: string;

  @Prop({ trim: true })
  vin?: string;

  @Prop()
  odometer?: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const VehicleSchema = SchemaFactory.createForClass(Vehicle);
// Unique per owner, and only when actually provided — a plain compound
// unique index would treat every vehicle with no plate entered as sharing
// the same "missing" value and incorrectly collide.
VehicleSchema.index(
  { owner: 1, registrationNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { registrationNumber: { $type: 'string' } },
  },
);
