import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';
import { AdminCreateInspectorDto } from './dto/admin-create-inspector.dto';
import { Model, QueryFilter, Types } from 'mongoose';
import { User, UserDocument, UserRole } from '../../schemas/user.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { Report, ReportDocument } from '../../schemas/report.schema';
import { BookingStatus } from '../../common/enums/booking-status.enum';
import { OtpService } from '../auth/services/otp.service';
import { OtpPurpose } from '../../common/enums/otp-purpose.enum';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import {
  NotificationPreferencesShape,
  UserProfile,
  UserStats,
} from './interfaces/user-profile.interface';

const BCRYPT_ROUNDS = 10;
// No 0/O/1/I/L — the admin reads this out or types it into a message.
const PASSWORD_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const PASSWORD_DIGITS = '23456789';

// e.g. "CMC-KQTF-4829": always has an uppercase letter and a digit, so it
// satisfies PASSWORD_REGEX for the inspector's later password change too.
function generateTemporaryPassword(): string {
  const pick = (chars: string, n: number) =>
    Array.from({ length: n }, () => chars[randomInt(chars.length)]).join('');
  return `CMC-${pick(PASSWORD_LETTERS, 4)}-${pick(PASSWORD_DIGITS, 4)}`;
}

const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.ASSIGNED,
  BookingStatus.IN_PROGRESS,
  BookingStatus.REVIEW,
];

export interface CreateUserInput {
  email: string;
  phone: string;
  password: string;
  fullName: string;
  role: UserRole;
}

// Customer-list rows get two computed fields spliced in (see
// adminListUsers) — plain objects at that point, not Mongoose documents,
// since extra properties attached directly to a Document instance don't
// survive its own toJSON() serialization.
export interface PaginatedUsers {
  data: (
    | UserDocument
    | (Record<string, unknown> & {
        totalBookings: number;
        lastBookingAt: Date | null;
      })
  )[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminUserDetail {
  user: UserDocument;
  bookingsCount: number;
  reportsCount: number;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,
    private readonly otpService: OtpService,
  ) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findByPhone(phone: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ phone }).exec();
  }

  // Login/forgot-password accept either identifier — '@' reliably tells
  // the two apart since phone numbers are always the +91-prefixed digit
  // format enforced elsewhere.
  async findByEmailOrPhone(value: string): Promise<UserDocument | null> {
    return value.includes('@')
      ? this.findByEmail(value)
      : this.findByPhone(value);
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async create(data: CreateUserInput): Promise<UserDocument> {
    const user = new this.userModel(data);
    return user.save();
  }

  async updatePassword(userId: string, hashedPassword: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, { password: hashedPassword })
      .exec();
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, { lastLoginAt: new Date() })
      .exec();
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, { isEmailVerified: true })
      .exec();
  }

  async markPhoneVerified(userId: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, { isPhoneVerified: true })
      .exec();
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.getOrThrow(userId);
    const { totalBookings, totalReports } = await this.countActivity(userId);

    return {
      id: String(user._id),
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      lastLoginAt: user.lastLoginAt,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender,
      alternatePhone: user.alternatePhone,
      avatarUrl: user.avatarUrl,
      address: user.address,
      notificationPreferences: user.notificationPreferences,
      createdAt: user.createdAt!,
      stats: {
        totalBookings,
        totalReports,
        memberSince: user.createdAt!,
      },
    };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserDocument> {
    const update: Partial<User> = {};
    if (dto.fullName !== undefined) update.fullName = dto.fullName;
    if (dto.avatarUrl !== undefined) update.avatarUrl = dto.avatarUrl;
    if (dto.dateOfBirth !== undefined) {
      update.dateOfBirth = new Date(dto.dateOfBirth);
    }
    if (dto.gender !== undefined) update.gender = dto.gender;
    if (dto.alternatePhone !== undefined) {
      update.alternatePhone = dto.alternatePhone;
    }
    if (dto.address !== undefined) update.address = dto.address;

    const user = await this.userModel
      .findByIdAndUpdate(userId, update, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // OTP proves ownership of the new contact method before it's attached —
  // verification happens here (not the controller) so the "changing your
  // email/phone requires a verified OTP" rule lives with the mutation it
  // protects, same pattern as AuthService.resetPassword's token check.
  async updateEmail(
    userId: string,
    newEmail: string,
    otp: string,
  ): Promise<UserDocument> {
    await this.otpService.verifyOTP(newEmail, OtpPurpose.UPDATE_EMAIL, otp);

    const existing = await this.findByEmail(newEmail);
    if (existing && String(existing._id) !== userId) {
      throw new ConflictException('Email already in use');
    }

    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { email: newEmail.toLowerCase(), isEmailVerified: true },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updatePhone(
    userId: string,
    newPhone: string,
    otp: string,
  ): Promise<UserDocument> {
    await this.otpService.verifyOTP(newPhone, OtpPurpose.UPDATE_PHONE, otp);

    const existing = await this.findByPhone(newPhone);
    if (existing && String(existing._id) !== userId) {
      throw new ConflictException('Phone number already in use');
    }

    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { phone: newPhone, isPhoneVerified: true },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async softDelete(userId: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, { isActive: false, deletedAt: new Date() })
      .exec();
  }

  async getNotificationPreferences(
    userId: string,
  ): Promise<NotificationPreferencesShape> {
    const user = await this.getOrThrow(userId);
    return user.notificationPreferences;
  }

  async updateNotificationPreferences(
    userId: string,
    dto: UpdateNotificationPreferencesDto,
  ): Promise<NotificationPreferencesShape> {
    const update: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(dto)) {
      if (value !== undefined) {
        update[`notificationPreferences.${key}`] = value;
      }
    }
    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: update }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user.notificationPreferences;
  }

  async adminListUsers(query: AdminListUsersQueryDto): Promise<PaginatedUsers> {
    const filter: QueryFilter<UserDocument> = {};
    if (query.role) filter.role = query.role;
    if (query.status === 'active') filter.isActive = true;
    if (query.status === 'inactive') filter.isActive = false;
    if (query.search) {
      filter.$or = [
        { fullName: { $regex: query.search, $options: 'i' } },
        { email: { $regex: query.search, $options: 'i' } },
        { phone: { $regex: query.search, $options: 'i' } },
      ];
    }

    const page = query.page;
    const limit = query.limit;
    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    // Customer rows get a real totalBookings/lastBookingAt — admins need
    // this at a glance without opening each profile. Not done for other
    // roles, since inspectors/admins aren't booking customers.
    if (query.role !== UserRole.CUSTOMER || users.length === 0) {
      return { data: users, total, page, limit };
    }

    const ids = users.map((u) => u._id);
    const stats = await this.bookingModel.aggregate<{
      _id: Types.ObjectId;
      totalBookings: number;
      lastBookingAt: Date;
    }>([
      { $match: { customer: { $in: ids } } },
      {
        $group: {
          _id: '$customer',
          totalBookings: { $sum: 1 },
          lastBookingAt: { $max: '$createdAt' },
        },
      },
    ]);
    const statsById = new Map(stats.map((s) => [String(s._id), s]));

    const data = users.map((u) => {
      const stat = statsById.get(String(u._id));
      return {
        ...u.toObject(),
        totalBookings: stat?.totalBookings ?? 0,
        lastBookingAt: stat?.lastBookingAt ?? null,
      };
    });

    return { data, total, page, limit };
  }

  // Creates a ready-to-use inspector account from the CRM onboarding form.
  // The admin hands the one-time temporary password to the inspector (it's
  // returned once and only its hash is stored); the inspector logs into the
  // inspector app with their phone or email and should change it after.
  async adminCreateInspector(
    dto: AdminCreateInspectorDto,
  ): Promise<{ user: UserDocument; temporaryPassword: string }> {
    const email = dto.email.toLowerCase().trim();
    const [existingEmail, existingPhone] = await Promise.all([
      this.findByEmail(email),
      this.findByPhone(dto.phone),
    ]);
    if (existingEmail) {
      throw new ConflictException('An account with this email already exists');
    }
    if (existingPhone) {
      throw new ConflictException(
        'An account with this phone number already exists',
      );
    }

    const temporaryPassword = generateTemporaryPassword();
    const created = await this.userModel.create({
      email,
      phone: dto.phone,
      password: await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS),
      fullName: dto.fullName.trim(),
      role: UserRole.INSPECTOR,
      dateOfBirth: new Date(dto.dateOfBirth),
      gender: dto.gender,
      alternatePhone: dto.alternatePhone || undefined,
      address: {
        line1: dto.addressLine1,
        line2: dto.addressLine2,
        city: dto.city,
        state: dto.state,
        pincode: dto.pincode,
      },
      adminNotes: dto.adminNotes || undefined,
      inspectorProfile: {
        profilePhotoKey: dto.profilePhotoKey,
        experienceYears: dto.experienceYears,
        specializations: dto.specializations,
        certifications: dto.certifications,
        languages: dto.languages,
        assignedCities: dto.assignedCities,
        serviceRadiusKm: dto.serviceRadiusKm,
        availability: Object.fromEntries(
          Object.entries(dto.availability).filter(
            ([, available]) => available === true,
          ),
        ),
        documents: dto.documents,
        backgroundVerificationStatus: dto.backgroundVerificationStatus,
        bank: dto.bank,
        agreementKey: dto.agreementKey,
      },
    });

    const user = await this.getOrThrow(String(created._id));
    return { user, temporaryPassword };
  }

  async adminGetUserById(id: string): Promise<AdminUserDetail> {
    const user = await this.getOrThrow(id);
    const { totalBookings, totalReports } = await this.countActivity(id);
    return { user, bookingsCount: totalBookings, reportsCount: totalReports };
  }

  async adminUpdateUserStatus(
    id: string,
    isActive: boolean,
  ): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(id, { isActive }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // Excludes the password hash — every caller of this helper only ever
  // reads profile-shaped fields. Password verification flows (change
  // password, delete account) fetch the user separately via findById(),
  // which deliberately does include it.
  private async getOrThrow(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findById(userId)
      .select('-password')
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // Reports don't carry a direct customer reference — only booking and
  // inspection — so counting a customer's reports means resolving their
  // booking ids first.
  private async countActivity(
    userId: string,
  ): Promise<{ totalBookings: number; totalReports: number }> {
    const bookingIds = await this.bookingModel
      .find({ customer: userId })
      .distinct('_id')
      .exec();
    const totalReports = await this.reportModel
      .countDocuments({ booking: { $in: bookingIds } })
      .exec();
    return { totalBookings: bookingIds.length, totalReports };
  }

  // Dashboard summary stats. moneySaved is a real, derived number (sum of
  // coupon discounts actually applied), not a fabricated marketing figure.
  // Aggregation pipelines don't auto-cast string ids to ObjectId the way
  // .find()/.countDocuments() do, so `customer` must be constructed as a
  // real Types.ObjectId here.
  async getStats(userId: string): Promise<UserStats> {
    const user = await this.getOrThrow(userId);
    const customer = new Types.ObjectId(userId);

    const statusRows = await this.bookingModel
      .aggregate<{ _id: BookingStatus; count: number }>([
        { $match: { customer } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .exec();
    const countByStatus = new Map(
      statusRows.map((row) => [row._id, row.count]),
    );
    const totalBookings = statusRows.reduce((sum, row) => sum + row.count, 0);
    const activeBookings = ACTIVE_BOOKING_STATUSES.reduce(
      (sum, status) => sum + (countByStatus.get(status) ?? 0),
      0,
    );

    // Excludes cancelled bookings — nothing was actually saved on a
    // transaction that never went through.
    const [discountRow] = await this.bookingModel
      .aggregate<{ moneySaved: number }>([
        { $match: { customer, status: { $ne: BookingStatus.CANCELLED } } },
        { $group: { _id: null, moneySaved: { $sum: '$discountAmount' } } },
      ])
      .exec();

    const { totalReports } = await this.countActivity(userId);

    return {
      totalBookings,
      activeBookings,
      completedBookings: countByStatus.get(BookingStatus.COMPLETED) ?? 0,
      cancelledBookings: countByStatus.get(BookingStatus.CANCELLED) ?? 0,
      totalReports,
      moneySaved: Math.round((discountRow?.moneySaved ?? 0) * 100) / 100,
      memberSince: user.createdAt!,
    };
  }

  // Used by BookingsService.adminList to let the admin "search" box match
  // on customer name/phone too, without that service needing its own
  // User model injection.
  async findIdsByNameOrPhone(pattern: RegExp): Promise<string[]> {
    const users = await this.userModel
      .find({ $or: [{ fullName: pattern }, { phone: pattern }] })
      .select('_id')
      .exec();
    return users.map((u) => String(u._id));
  }

  // Single editable note, not an append-only thread — same shape as
  // Booking.adminNotes.
  async adminUpdateNotes(
    userId: string,
    adminNotes: string,
  ): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { adminNotes }, { new: true })
      .select('-password')
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}
