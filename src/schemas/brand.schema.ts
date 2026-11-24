import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { BrandCategory } from '../common/enums/brand-category.enum';

export type BrandDocument = HydratedDocument<Brand>;

@Schema({ timestamps: true })
export class Brand {
  @Prop({ required: true, unique: true, trim: true })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop()
  logoUrl?: string;

  @Prop({ required: true, trim: true })
  country!: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: 0 })
  displayOrder!: number;

  @Prop({ type: String, enum: BrandCategory, required: true })
  category!: BrandCategory;

  createdAt?: Date;
  updatedAt?: Date;
}

export const BrandSchema = SchemaFactory.createForClass(Brand);
