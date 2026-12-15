import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Gender } from '../common/enums/gender.enum';

export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  CUSTOMER = 'customer',
  INSPECTOR = 'inspector',
  ADMIN = 'admin',
  SUPER_ADMIN = 'super_admin',
}

@Schema({ _id: false })
class UserAddress {
  @Prop({ trim: true })
  line1?: string;

  @Prop({ trim: true })
  line2?: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true })
  state?: string;

  @Prop({ trim: true })
  pincode?: string;
}

@Schema({ _id: false })
class NotificationPreferences {
  @Prop({ default: true })
  emailEnabled!: boolean;

  @Prop({ default: true })
  smsEnabled!: boolean;

  @Prop({ default: true })
  whatsappEnabled!: boolean;

  @Prop({ default: true })
  pushEnabled!: boolean;

  @Prop({ default: true })
  marketingEmails!: boolean;
}

// Inspector onboarding data, captured by the CRM's Create Inspector flow.
// File fields hold MinIO object keys (inspector-document/<uuid>.<ext>), never
// URLs — presigned URLs expire, so a fresh one is minted on each view.
@Schema({ _id: false })
class InspectorCertification {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ trim: true })
  issuingAuthority?: string;

  @Prop()
  issueDate?: string;

  @Prop()
  expiryDate?: string;

  @Prop()
  fileKey?: string;
}

@Schema({ _id: false })
class InspectorDocuments {
  @Prop()
  aadhaar?: string;

  @Prop()
  panCard?: string;

  @Prop()
  drivingLicense?: string;

  @Prop()
  policeVerification?: string;
}

@Schema({ _id: false })
class InspectorBankDetails {
  @Prop({ trim: true })
  accountHolderName?: string;

  @Prop({ trim: true })
  bankName?: string;

  @Prop({ trim: true })
  accountNumber?: string;

  @Prop({ trim: true, uppercase: true })
  ifscCode?: string;

  @Prop({ enum: ['savings', 'current'] })
  accountType?: string;

  @Prop({ trim: true })
  upiId?: string;
}

@Schema({ _id: false })
class InspectorProfile {
  @Prop()
  profilePhotoKey?: string;

  @Prop({ default: 0 })
  experienceYears!: number;

  @Prop({ type: [String], default: [] })
  specializations!: string[];

  @Prop({ type: [InspectorCertification], default: [] })
  certifications!: InspectorCertification[];

  @Prop({ type: [String], default: [] })
  languages!: string[];

  @Prop({ type: [String], default: [] })
  assignedCities!: string[];

  @Prop({ default: 15 })
  serviceRadiusKm!: number;

  // "<slot>-<day>" → available, e.g. { "Morning-Mon": true }.
  @Prop({ type: Map, of: Boolean, default: {} })
  availability!: Map<string, boolean>;

  @Prop({ type: InspectorDocuments, default: () => ({}) })
  documents!: InspectorDocuments;

  @Prop({
    enum: ['pending', 'in_progress', 'verified', 'rejected'],
    default: 'pending',
  })
  backgroundVerificationStatus!: string;

  @Prop({ type: InspectorBankDetails, default: () => ({}) })
  bank!: InspectorBankDetails;

  @Prop()
  agreementKey?: string;
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true, unique: true, trim: true })
  phone!: string;

  @Prop({ required: true })
  password!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.CUSTOMER })
  role!: UserRole;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: false })
  isEmailVerified!: boolean;

  @Prop({ default: false })
  isPhoneVerified!: boolean;

  @Prop({ type: Date, default: null })
  lastLoginAt!: Date | null;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ type: String, enum: Gender })
  gender?: Gender;

  @Prop({ trim: true })
  alternatePhone?: string;

  @Prop()
  avatarUrl?: string;

  @Prop({ type: UserAddress, default: () => ({}) })
  address!: UserAddress;

  @Prop({ type: NotificationPreferences, default: () => ({}) })
  notificationPreferences!: NotificationPreferences;

  // Soft delete: reuses the existing isActive check (already enforced by
  // JwtStrategy/AuthService) to block a deleted account everywhere —
  // deletedAt is purely an audit timestamp, not a second gate to check.
  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  // Admin-only, not customer-visible — same single-editable-note shape as
  // Booking.adminNotes.
  @Prop({ trim: true })
  adminNotes?: string;

  // Only set on inspector accounts created through the CRM.
  @Prop({ type: InspectorProfile })
  inspectorProfile?: InspectorProfile;

  // Not @Prop-decorated — { timestamps: true } populates these on the
  // Mongoose schema automatically; declaring them here just gives the TS
  // side of UserDocument something to type-check reads against.
  createdAt?: Date;
  updatedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
