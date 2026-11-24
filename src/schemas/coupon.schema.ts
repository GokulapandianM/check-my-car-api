import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { DiscountType } from '../common/enums/discount-type.enum';
import { ServiceType } from '../common/enums/service-type.enum';

export type CouponDocument = HydratedDocument<Coupon>;

@Schema({ timestamps: true })
export class Coupon {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ type: String, enum: DiscountType, required: true })
  discountType!: DiscountType;

  @Prop({ required: true, min: 0 })
  discountValue!: number;

  @Prop()
  maxDiscountAmount?: number;

  @Prop({ default: 0 })
  minOrderAmount!: number;

  // Empty array means "applicable to all services" — same convention as
  // applicableCities below.
  @Prop({ type: [String], enum: ServiceType, default: [] })
  applicableServices!: ServiceType[];

  // Empty array means "applicable in all cities". Must be
  // MongooseSchema.Types.ObjectId (not Types.ObjectId) — see the note in
  // booking.schema.ts for why the latter silently compiles to Mixed.
  @Prop({ type: [MongooseSchema.Types.ObjectId], ref: 'City', default: [] })
  applicableCities!: Types.ObjectId[];

  // Undefined means unlimited.
  @Prop()
  usageLimit?: number;

  @Prop()
  usagePerUser?: number;

  @Prop({ default: 0 })
  currentUsage!: number;

  @Prop({ required: true })
  validFrom!: Date;

  @Prop({ required: true })
  validUntil!: Date;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: false })
  isFirstTimeOnly!: boolean;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
