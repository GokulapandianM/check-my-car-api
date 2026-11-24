import { randomInt, timingSafeEqual } from 'crypto';
import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../../common/redis/redis.provider';
import { OtpPurpose } from '../../../common/enums/otp-purpose.enum';
import { TokenService } from './token.service';

const OTP_TTL_SECONDS = 5 * 60;
const OTP_LOCK_TTL_SECONDS = 15 * 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_SEND_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const OTP_SEND_RATE_LIMIT_MAX = 3;

export interface SendOtpResult {
  expiresIn: number;
}

export interface VerifyOtpResult {
  verified: true;
  verificationToken: string;
}

function otpKey(target: string, purpose: OtpPurpose): string {
  return `otp:${target}:${purpose}`;
}

function attemptsKey(target: string, purpose: OtpPurpose): string {
  return `otp:attempts:${target}:${purpose}`;
}

function lockKey(target: string, purpose: OtpPurpose): string {
  return `otp:lock:${target}:${purpose}`;
}

function rateLimitKey(target: string, purpose: OtpPurpose): string {
  return `otp:ratelimit:${target}:${purpose}`;
}

@Injectable()
export class OtpService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly tokenService: TokenService,
  ) {}

  generateOTP(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  async sendOTP(target: string, purpose: OtpPurpose): Promise<SendOtpResult> {
    await this.checkSendRateLimit(target, purpose);

    const otp = this.generateOTP();
    await this.redis.set(otpKey(target, purpose), otp, 'EX', OTP_TTL_SECONDS);
    await this.redis.del(attemptsKey(target, purpose));

    // Mock channel — real Fast2SMS/Brevo integration is a later phase.
    // eslint-disable-next-line no-console
    console.log(
      `[OTP] Target: ${target} | Purpose: ${purpose} | Code: ${otp} | Expires: 5 minutes`,
    );

    return { expiresIn: OTP_TTL_SECONDS };
  }

  async verifyOTP(
    target: string,
    purpose: OtpPurpose,
    providedOtp: string,
  ): Promise<VerifyOtpResult> {
    const locked = await this.redis.exists(lockKey(target, purpose));
    if (locked) {
      // HttpStatus has no LOCKED member in this Nest version — 423 is a
      // real, registered HTTP status (WebDAV RFC 4918), just not enumerated.
      throw new HttpException(
        'Too many failed attempts. Try again in 15 minutes.',
        423,
      );
    }

    const storedOtp = await this.redis.get(otpKey(target, purpose));
    if (!storedOtp) {
      throw new HttpException(
        'OTP has expired or was not requested',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!this.constantTimeCompare(storedOtp, providedOtp)) {
      await this.registerFailedAttempt(target, purpose);
      throw new HttpException('Invalid OTP', HttpStatus.BAD_REQUEST);
    }

    await this.redis.del(otpKey(target, purpose), attemptsKey(target, purpose));
    const verificationToken = this.tokenService.generateVerificationToken(
      target,
      purpose,
    );
    return { verified: true, verificationToken };
  }

  private async checkSendRateLimit(
    target: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    const key = rateLimitKey(target, purpose);
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, OTP_SEND_RATE_LIMIT_WINDOW_SECONDS);
    }
    if (count > OTP_SEND_RATE_LIMIT_MAX) {
      throw new HttpException(
        'Too many OTP requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async registerFailedAttempt(
    target: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    const key = attemptsKey(target, purpose);
    const attempts = await this.redis.incr(key);
    if (attempts === 1) {
      await this.redis.expire(key, OTP_LOCK_TTL_SECONDS);
    }
    if (attempts >= OTP_MAX_ATTEMPTS) {
      await this.redis.set(
        lockKey(target, purpose),
        '1',
        'EX',
        OTP_LOCK_TTL_SECONDS,
      );
      await this.redis.del(otpKey(target, purpose), key);
    }
  }

  private constantTimeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }
}
