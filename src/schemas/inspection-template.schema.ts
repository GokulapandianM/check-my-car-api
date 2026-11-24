import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { ServiceType } from '../common/enums/service-type.enum';
import { TemplateVehicleCategory } from '../common/enums/template-vehicle-category.enum';
import { InspectionItemType } from '../common/enums/inspection-item-type.enum';
import { InspectionItemStatus } from '../common/enums/inspection-item-status.enum';

export type InspectionTemplateDocument = HydratedDocument<InspectionTemplate>;

// A composite item's own sub-fields (e.g. Battery -> voltage/age/status).
// Deliberately lighter than TemplateItem rather than truly recursive —
// Mongoose has no clean way to self-reference a class inside its own
// decorator, and in practice a composite's sub-fields are simple inputs,
// not full scored checklist items with their own weight/photos.
@Schema({ _id: false })
export class TemplateSubItem {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ type: String, enum: InspectionItemType, required: true })
  type!: InspectionItemType;

  // Only meaningful when type is effectively a constrained choice (e.g.
  // Battery's "status" sub-field) — empty for free text/number sub-fields.
  @Prop({ type: [String], default: [] })
  options!: string[];
}
export const TemplateSubItemSchema =
  SchemaFactory.createForClass(TemplateSubItem);

@Schema({ _id: false })
export class TemplateItem {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ type: String, enum: InspectionItemType, required: true })
  type!: InspectionItemType;

  @Prop({ default: true })
  required!: boolean;

  @Prop({ default: false })
  photoRequired!: boolean;

  @Prop({ default: 0 })
  photoCountMin!: number;

  @Prop({ type: [String], enum: InspectionItemStatus, default: [] })
  allowedStatuses!: InspectionItemStatus[];

  // Help text shown to the inspector — e.g. "Check for cracks, paint
  // mismatch, or uneven panel gaps".
  @Prop({ trim: true })
  guidance?: string;

  @Prop({ default: 1 })
  weight!: number;

  // Only populated when type === 'composite'.
  @Prop({ type: [TemplateSubItemSchema], default: [] })
  subItems!: TemplateSubItem[];
}
export const TemplateItemSchema = SchemaFactory.createForClass(TemplateItem);

@Schema({ _id: false })
export class TemplateSection {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ trim: true })
  icon?: string;

  // Used by the scoring engine (Phase 3) to weight this section's score
  // within the overall inspection score.
  @Prop({ default: 1 })
  weight!: number;

  @Prop({ default: 0 })
  totalItems!: number;

  @Prop({ type: [TemplateItemSchema], default: [] })
  items!: TemplateItem[];
}
export const TemplateSectionSchema =
  SchemaFactory.createForClass(TemplateSection);

@Schema({ _id: false })
export class TemplateStructure {
  @Prop({ type: [TemplateSectionSchema], default: [] })
  sections!: TemplateSection[];
}
export const TemplateStructureSchema =
  SchemaFactory.createForClass(TemplateStructure);

@Schema({ timestamps: true })
export class InspectionTemplate {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ type: String, enum: ServiceType, required: true })
  serviceType!: ServiceType;

  @Prop({
    type: String,
    enum: TemplateVehicleCategory,
    default: TemplateVehicleCategory.ALL,
  })
  vehicleCategory!: TemplateVehicleCategory;

  @Prop({ default: 1 })
  version!: number;

  @Prop({ default: true })
  isActive!: boolean;

  // One default per (serviceType, vehicleCategory) pair — enforced by the
  // partial unique index below, not just application logic.
  @Prop({ default: false })
  isDefault!: boolean;

  @Prop({ default: 0 })
  totalPoints!: number;

  @Prop({ type: TemplateStructureSchema, default: () => ({ sections: [] }) })
  structure!: TemplateStructure;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}

export const InspectionTemplateSchema =
  SchemaFactory.createForClass(InspectionTemplate);

InspectionTemplateSchema.index(
  { serviceType: 1, vehicleCategory: 1 },
  { unique: true, partialFilterExpression: { isDefault: true } },
);
