import { UserRole } from '../../../schemas/user.schema';

// Shape returned to clients — never includes password or refresh-session
// internals. Landed in Phase 2F alongside the User schema migration
// (fullName/phone/isActive/verified flags/lastLoginAt) that gives these
// fields something real to read from.
export interface SafeUser {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  role: UserRole;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  avatarUrl?: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: SafeUser;
  tokens: TokenPair;
}
