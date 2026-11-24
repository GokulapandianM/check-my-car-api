import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { UserDocument, UserRole } from '../../schemas/user.schema';
import { TokenService } from './services/token.service';
import {
  OtpService,
  SendOtpResult,
  VerifyOtpResult,
} from './services/otp.service';
import { RegisterDto } from './dto/register.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  AuthResponse,
  SafeUser,
  TokenPair,
} from './interfaces/auth-response.interface';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokenService: TokenService,
    private readonly otpService: OtpService,
  ) {}

  // Returning null (not throwing) for a bad email/phone or password lets
  // LocalAuthGuard shape that case into the spec's 400 "Invalid
  // credentials". Suspended accounts are a distinct, thrown case so the
  // guard can let it through as 403 instead of masking it as a generic
  // credentials failure.
  async validateUser(
    emailOrPhone: string,
    password: string,
  ): Promise<UserDocument | null> {
    const user = await this.usersService.findByEmailOrPhone(emailOrPhone);
    if (!user) {
      return null;
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return null;
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account is suspended');
    }
    return user;
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const [existingEmail, existingPhone] = await Promise.all([
      this.usersService.findByEmail(dto.email),
      this.usersService.findByPhone(dto.phone),
    ]);
    if (existingEmail) {
      throw new ConflictException('Email already registered');
    }
    if (existingPhone) {
      throw new ConflictException('Phone number already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.usersService.create({
      email: dto.email,
      phone: dto.phone,
      password: hashedPassword,
      fullName: dto.fullName,
      role: dto.role ?? UserRole.CUSTOMER,
    });

    // Mock — real queue/Brevo integration is a later phase.
    // eslint-disable-next-line no-console
    console.log(`[Email] Welcome email queued for ${user.email}`);

    const tokens = await this.issueTokenPair(user);
    return { user: this.toSafeUser(user), tokens };
  }

  async login(user: UserDocument): Promise<AuthResponse> {
    await this.usersService.updateLastLogin(String(user._id));
    const tokens = await this.issueTokenPair(user);
    return { user: this.toSafeUser(user), tokens };
  }

  // Response is access-token-only per spec, so the refresh session itself
  // is left untouched rather than rotated — rotating it would mint a new
  // refresh token the client never receives, silently killing their
  // session on the next refresh.
  async refreshTokens(refreshToken: string): Promise<{ accessToken: string }> {
    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    return { accessToken: this.tokenService.generateAccessToken(user) };
  }

  // No specific session is identified in the request (Bearer token only,
  // no refreshToken in the body), so logout revokes every active session
  // for the user — a "log out everywhere" semantics.
  async logout(userId: string): Promise<void> {
    await this.tokenService.revokeAllUserTokens(userId);
  }

  async sendOtp(dto: SendOtpDto): Promise<{ message: string } & SendOtpResult> {
    const result = await this.otpService.sendOTP(dto.emailOrPhone, dto.purpose);
    return { message: 'OTP sent', ...result };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<VerifyOtpResult> {
    return this.otpService.verifyOTP(dto.emailOrPhone, dto.purpose, dto.otp);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.usersService.findByEmailOrPhone(dto.emailOrPhone);
    if (user) {
      const resetToken = await this.tokenService.generatePasswordResetToken(
        String(user._id),
      );
      // Mock — real email/SMS integration is a later phase.
      // eslint-disable-next-line no-console
      console.log(
        `[Reset] Password reset link queued for ${user.email} -> token ${resetToken}`,
      );
    }
    // Always the same outcome regardless of whether a user was found —
    // do not reveal account existence to the caller.
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const { sub: userId } = await this.tokenService.verifyPasswordResetToken(
      dto.resetToken,
    );
    const hashedPassword = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.usersService.updatePassword(userId, hashedPassword);
    await this.tokenService.revokePasswordResetToken(userId);
    await this.tokenService.revokeAllUserTokens(userId);
  }

  async getProfile(userId: string): Promise<SafeUser> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.toSafeUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const isMatch = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isMatch) {
      throw new BadRequestException('Current password is incorrect');
    }
    const hashedPassword = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.usersService.updatePassword(userId, hashedPassword);
    // Force re-login on every device after a password change.
    await this.tokenService.revokeAllUserTokens(userId);
  }

  private async issueTokenPair(user: UserDocument): Promise<TokenPair> {
    const accessToken = this.tokenService.generateAccessToken(user);
    const refreshToken = await this.tokenService.generateRefreshToken(user);
    return { accessToken, refreshToken };
  }

  private toSafeUser(user: UserDocument): SafeUser {
    return {
      id: String(user._id),
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      isActive: user.isActive,
      avatarUrl: user.avatarUrl,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt!,
    };
  }
}
