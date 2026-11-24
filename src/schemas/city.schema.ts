import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CityDocument = HydratedDocument<City>;

@Schema({ _id: false })
class GeoCoordinates {
  @Prop({ required: true })
  lat!: number;

  @Prop({ required: true })
  lng!: number;
}

@Schema({ timestamps: true })
export class City {
  @Prop({ required: true, unique: true, trim: true })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ required: true, trim: true })
  state!: string;

  @Prop({ default: 'India', trim: true })
  country!: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: false })
  isComingSoon!: boolean;

  @Prop({ default: 30 })
  serviceRadius!: number;

  @Prop({ type: GeoCoordinates })
  centerCoordinates?: GeoCoordinates;

  @Prop({ type: [String], default: [] })
  pincodes!: string[];

  @Prop({ default: 1.0 })
  basePriceMultiplier!: number;

  @Prop({ default: 0 })
  inspectorCount!: number;

  @Prop({ default: 0 })
  totalBookings!: number;

  // Slots module default (5) applies when unset — this only needs a value
  // when a specific city's real inspector capacity differs from that.
  @Prop()
  maxBookingsPerSlot?: number;

  @Prop({ type: Date, default: null })
  launchedAt!: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export const CitySchema = SchemaFactory.createForClass(City);
