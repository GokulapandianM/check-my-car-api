import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { InspectionStatus } from '../common/enums/inspection-status.enum';
import { InspectionItemStatus } from '../common/enums/inspection-item-status.enum';
import { InspectionRating } from '../common/enums/inspection-rating.enum';
import { InspectionVerdict } from '../common/enums/inspection-verdict.enum';
import {
  TemplateStructure,
  TemplateStructureSchema,
} from './inspection-template.schema';

export type InspectionDocument = HydratedDocument<Inspection>;

// One entry per checklist item the inspector has touched. Keyed by
// (sectionId, itemId) against the `structure` snapshot below rather than
// nested inside it — a flat array is simplest to upsert one item at a time
// from an autosave tick.
@Schema({ _id: false })
export class InspectionItemResponse {
  @Prop({ required: true })
  sectionId!: string;

  @Prop({ required: true })
  itemId!: string;

  @Prop({ type: String, enum: InspectionItemStatus })
  status?: InspectionItemStatus;

  @Prop({ type: Number })
  numberValue?: number;

  @Prop({ trim: true })
  textValue?: string;

  // Composite items' sub-item id -> entered value (string or number).
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  subItemValues?: Record<string, string | number>;

  // MinIO object keys from the Uploads module (Phase B) — never raw URLs,
  // since a presigned GET URL must be re-issued fresh at render time.
  @Prop({ type: [String], default: [] })
  photoKeys!: string[];

  @Prop({ trim: true })
  note?: string;

  @Prop({ type: Date })
  checkedAt?: Date;
}
export const InspectionItemResponseSchema = SchemaFactory.createForClass(
  InspectionItemResponse,
);

@Schema({ _id: false })
export class InspectionSectionScore {
  @Prop({ required: true })
  sectionId!: string;

  @Prop({ required: true })
  sectionName!: string;

  // null means nothing scorable in this section was checked yet — excluded
  // from the overall-score weighting rather than counted as a 0.
  @Prop({ type: Number, default: null })
  score!: number | null;

  @Prop({ required: true })
  weight!: number;
}
export const InspectionSectionScoreSchema = SchemaFactory.createForClass(
  InspectionSectionScore,
);

@Schema({ _id: false })
export class InspectionKeyFinding {
  @Prop({ required: true })
  sectionId!: string;

  @Prop({ required: true })
  itemId!: string;

  @Prop({ required: true })
  label!: string;

  @Prop({ type: String, enum: InspectionItemStatus, required: true })
  status!: InspectionItemStatus;

  @Prop({ trim: true })
  note?: string;
}
export const InspectionKeyFindingSchema =
  SchemaFactory.createForClass(InspectionKeyFinding);

@Schema({ _id: false })
export class InspectionScoring {
  @Prop({ type: Number, default: null })
  overallScore!: number | null;

  @Prop({ type: String, enum: InspectionRating })
  rating?: InspectionRating;

  @Prop({ type: String, enum: InspectionVerdict })
  verdict?: InspectionVerdict;

  @Prop({ type: [InspectionSectionScoreSchema], default: [] })
  sectionScores!: InspectionSectionScore[];

  @Prop({ type: [InspectionKeyFindingSchema], default: [] })
  keyFindings!: InspectionKeyFinding[];
}
export const InspectionScoringSchema =
  SchemaFactory.createForClass(InspectionScoring);

@Schema({ timestamps: true })
export class Inspection {
  // NOTE: type must be MongooseSchema.Types.ObjectId, not Types.ObjectId —
  // see the note in booking.schema.ts for why.
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Booking', required: true })
  booking!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  inspector!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Vehicle', required: true })
  vehicle!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'InspectionTemplate',
    required: true,
  })
  template!: Types.ObjectId;

  @Prop({ required: true })
  templateVersion!: number;

  // Snapshotted at start time — later edits to the live template must not
  // retroactively change the shape of a checklist an inspector already
  // started filling out.
  @Prop({ type: TemplateStructureSchema, required: true })
  structure!: TemplateStructure;

  @Prop({
    type: String,
    enum: InspectionStatus,
    default: InspectionStatus.SCHEDULED,
  })
  status!: InspectionStatus;

  @Prop({ type: [InspectionItemResponseSchema], default: [] })
  responses!: InspectionItemResponse[];

  @Prop({
    type: InspectionScoringSchema,
    default: () => ({ overallScore: null, sectionScores: [], keyFindings: [] }),
  })
  scoring!: InspectionScoring;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;
}

export const InspectionSchema = SchemaFactory.createForClass(Inspection);

// One inspection per booking — a re-do is a new booking, not a second
// inspection record against the same one.
InspectionSchema.index({ booking: 1 }, { unique: true });
