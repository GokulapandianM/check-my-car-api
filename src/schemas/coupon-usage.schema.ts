import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CouponUsageDocument = HydratedDocument<CouponUsage>;

@Schema({ timestamps: false })
export class CouponUsage {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Coupon', required: true })
  couponId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Booking', required: true })
  bookingId!: Types.ObjectId;

  @Prop({ required: true })
  discountAmount!: number;

  @Prop({ default: Date.now })
  usedAt!: Date;
}

export const CouponUsageSchema = SchemaFactory.createForClass(CouponUsage);
