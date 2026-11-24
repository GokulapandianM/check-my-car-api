import { UserRole } from '../../../schemas/user.schema';
import { Gender } from '../../../common/enums/gender.enum';

export interface AddressShape {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface NotificationPreferencesShape {
  emailEnabled: boolean;
  smsEnabled: boolean;
  whatsappEnabled: boolean;
  pushEnabled: boolean;
  marketingEmails: boolean;
}

export interface UserProfileStats {
  totalBookings: number;
  totalReports: number;
  memberSince: Date;
}

export interface UserStats {
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalReports: number;
  moneySaved: number;
  memberSince: Date;
}

export interface UserProfile {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  lastLoginAt: Date | null;
  dateOfBirth?: Date;
  gender?: Gender;
  alternatePhone?: string;
  avatarUrl?: string;
  address: AddressShape;
  notificationPreferences: NotificationPreferencesShape;
  createdAt: Date;
  stats: UserProfileStats;
}
