import { randomUUID } from 'crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../../common/redis/redis.provider';
import { OtpPurpose } from '../../../common/enums/otp-purpose.enum';
import { UserDocument } from '../../../schemas/user.schema';
import {
  JwtPayload,
  RefreshTokenPayload,
  VerificationTokenPayload,
} from '../interfaces/jwt-payload.interface';

const VERIFICATION_TOKEN_TTL_SECONDS = 5 * 60;
const RESET_TOKEN_TTL_SECONDS = 30 * 60;

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  generateAccessToken(user: UserDocument): string {
    const payload: JwtPayload = {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      type: 'access',
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.secret'),
      expiresIn: this.configService.get<number>('jwt.accessExpiresIn'),
    });
  }

  async generateRefreshToken(user: UserDocument): Promise<string> {
    const jti = randomUUID();
    const userId = String(user._id);
    const expiresIn = this.configService.get<number>('jwt.refreshExpiresIn')!;
    const payload: RefreshTokenPayload = { sub: userId, type: 'refresh', jti };
    const token = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.refreshSecret'),
      expiresIn,
    });
    await this.redis.set(`refresh:${userId}:${jti}`, '1', 'EX', expiresIn);
    return token;
  }

  verifyAccessToken(token: string): JwtPayload {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    // Same shared-secret concern as JwtStrategy — reject a verification
    // or reset token presented as an access token.
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }
    return payload;
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    let payload: RefreshTokenPayload;
    try {
      payload = this.jwtService.verify<RefreshTokenPayload>(token, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const exists = await this.redis.exists(
      `refresh:${payload.sub}:${payload.jti}`,
    );
    if (!exists) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }
    return payload;
  }

  async revokeRefreshToken(userId: string, jti: string): Promise<void> {
    await this.redis.del(`refresh:${userId}:${jti}`);
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    const stream = this.redis.scanStream({
      match: `refresh:${userId}:*`,
      count: 100,
    });
    const keysToDelete: string[] = [];
    for await (const keys of stream) {
      keysToDelete.push(...(keys as string[]));
    }
    if (keysToDelete.length > 0) {
      await this.redis.del(...keysToDelete);
    }
  }

  // Short-lived proof that an OTP was verified, so a follow-up action
  // (e.g. reset-password after purpose=reset_password) can trust the
  // caller without re-checking the OTP itself.
  generateVerificationToken(target: string, purpose: OtpPurpose): string {
    const payload: VerificationTokenPayload = {
      target,
      purpose,
      type: 'verification',
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.secret'),
      expiresIn: VERIFICATION_TOKEN_TTL_SECONDS,
    });
  }

  verifyVerificationToken(token: string): VerificationTokenPayload {
    try {
      return this.jwtService.verify<VerificationTokenPayload>(token, {
        secret: this.configService.get<string>('jwt.secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired verification token');
    }
  }

  // Single-use: the raw token is mirrored into Redis under `reset:{userId}`
  // so verifyPasswordResetToken can reject a stale token that was
  // superseded by a newer forgot-password request, not just an expired one.
  async generatePasswordResetToken(userId: string): Promise<string> {
    const token = this.jwtService.sign(
      { sub: userId, type: 'reset' },
      {
        secret: this.configService.get<string>('jwt.secret'),
        expiresIn: RESET_TOKEN_TTL_SECONDS,
      },
    );
    await this.redis.set(
      `reset:${userId}`,
      token,
      'EX',
      RESET_TOKEN_TTL_SECONDS,
    );
    return token;
  }

  async verifyPasswordResetToken(token: string): Promise<{ sub: string }> {
    let payload: { sub: string; type: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('jwt.secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired reset token');
    }
    if (payload.type !== 'reset') {
      throw new UnauthorizedException('Invalid reset token');
    }
    const stored = await this.redis.get(`reset:${payload.sub}`);
    if (!stored || stored !== token) {
      throw new UnauthorizedException('Reset token has been used or revoked');
    }
    return { sub: payload.sub };
  }

  async revokePasswordResetToken(userId: string): Promise<void> {
    await this.redis.del(`reset:${userId}`);
  }
}
