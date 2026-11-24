import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { ReportStatus } from '../common/enums/report-status.enum';

export type ReportDocument = HydratedDocument<Report>;

@Schema({ timestamps: true })
export class Report {
  // NOTE: type must be MongooseSchema.Types.ObjectId, not Types.ObjectId —
  // see the note in booking.schema.ts for why.
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Inspection',
    required: true,
    unique: true,
  })
  inspection!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Booking', required: true })
  booking!: Types.ObjectId;

  @Prop({ required: true, unique: true, trim: true })
  reportNumber!: string;

  // A separate, unguessable token for the public share link — deliberately
  // not the Mongo _id (sequential-ish and already used internally) or the
  // human-readable reportNumber (short and guessable by brute force).
  // Access to this link requires knowing the token only; no auth check.
  @Prop({ required: true, unique: true })
  shareToken!: string;

  @Prop({ type: String, enum: ReportStatus, default: ReportStatus.DRAFT })
  status!: ReportStatus;

  // MinIO object key (uploads category "report"), never a raw URL — a
  // presigned GET URL expires, so one must be re-issued fresh at download
  // time (see UploadsService), the same pattern as inspection photoKeys.
  @Prop()
  reportKey?: string;

  @Prop()
  generatedAt?: Date;

  // Set when a generation job throws — gives the admin/inspector something
  // to act on instead of a report stuck silently in "generating".
  @Prop()
  errorMessage?: string;
}

export const ReportSchema = SchemaFactory.createForClass(Report);
