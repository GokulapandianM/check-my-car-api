import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { VehicleBodyCategory } from '../common/enums/vehicle-body-category.enum';
import { FuelType, TransmissionType } from '../common/enums/vehicle.enum';

// Named VehicleModel (not "Model") to avoid colliding with Mongoose's own
// `Model<T>` type, which every schema file in this project imports.
export type VehicleModelDocument = HydratedDocument<VehicleModel>;

@Schema({ _id: false })
class YearsAvailable {
  @Prop({ required: true })
  from!: number;

  @Prop({ required: true })
  to!: number;
}

@Schema({ timestamps: true })
export class VehicleModel {
  // Must be MongooseSchema.Types.ObjectId, not Types.ObjectId — see the
  // note in booking.schema.ts.
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Brand', required: true })
  brandId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ type: String, enum: VehicleBodyCategory, required: true })
  category!: VehicleBodyCategory;

  @Prop({ type: [String], enum: FuelType, default: [] })
  fuelTypes!: FuelType[];

  @Prop({ type: [String], enum: TransmissionType, default: [] })
  transmissionTypes!: TransmissionType[];

  @Prop({ type: YearsAvailable, required: true })
  yearsAvailable!: YearsAvailable;

  @Prop({ default: true })
  isActive!: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

export const VehicleModelSchema = SchemaFactory.createForClass(VehicleModel);
// Unique per brand, not globally — two different brands could plausibly
// share a model name; the same brand shouldn't have two "Swift"s.
VehicleModelSchema.index({ brandId: 1, slug: 1 }, { unique: true });
