import { UserRole } from '../../../schemas/user.schema';
import { OtpPurpose } from '../../../common/enums/otp-purpose.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  // Unique per issued token — doubles as the Redis key suffix
  // (`refresh:{sub}:{jti}`) so individual sessions/devices can be revoked
  // without invalidating every other active session for the user.
  jti: string;
}

export interface VerificationTokenPayload {
  // The OTP target (email or phone), not a user id — verify-otp can run
  // before a user exists yet (purpose: register).
  target: string;
  purpose: OtpPurpose;
  type: 'verification';
}
