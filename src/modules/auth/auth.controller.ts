import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { LocalAuthGuard } from '../../common/guards/local-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Register a new customer or inspector account' })
  @ApiResponse({
    status: 201,
    description: 'Account created — returns user + tokens',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 409,
    description: 'Email or phone already registered',
  })
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @ApiOperation({ summary: 'Log in with email or phone + password' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 201,
    description: 'Login successful — returns user + tokens',
  })
  @ApiResponse({ status: 400, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account is suspended' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(@CurrentUser() user: UserDocument) {
    return this.authService.login(user);
  }

  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  @ApiResponse({ status: 201, description: 'New access token issued' })
  @ApiResponse({
    status: 401,
    description: 'Refresh token is invalid, expired, or has been revoked',
  })
  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  @ApiOperation({ summary: 'Log out and revoke all active sessions' })
  @ApiBearerAuth()
  @ApiResponse({ status: 201, description: 'Logged out' })
  @ApiResponse({ status: 401, description: 'Invalid or missing access token' })
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@CurrentUser() user: UserDocument) {
    await this.authService.logout(String(user._id));
    return { success: true, message: 'Logged out successfully' };
  }

  @ApiOperation({ summary: 'Send a 6-digit OTP to an email or phone number' })
  @ApiResponse({ status: 201, description: 'OTP sent' })
  @ApiResponse({
    status: 429,
    description: 'Too many OTP requests for this target',
  })
  @Throttle({ default: { limit: 3, ttl: 900_000 } })
  @Post('send-otp')
  async sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto);
  }

  @ApiOperation({ summary: 'Verify a previously sent OTP' })
  @ApiResponse({
    status: 201,
    description: 'OTP verified — returns a short-lived verification token',
  })
  @ApiResponse({ status: 400, description: 'OTP is invalid or has expired' })
  @ApiResponse({
    status: 423,
    description: 'Locked after too many failed attempts',
  })
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @Post('verify-otp')
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @ApiOperation({ summary: 'Request password reset instructions' })
  @ApiResponse({
    status: 201,
    description: 'Always succeeds — does not reveal whether the account exists',
  })
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto);
    return { message: 'Reset instructions sent' };
  }

  @ApiOperation({
    summary: 'Reset password using a forgot-password reset token',
  })
  @ApiResponse({
    status: 201,
    description: 'Password reset — all sessions revoked',
  })
  @ApiResponse({
    status: 401,
    description: 'Reset token is invalid, expired, or has already been used',
  })
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto);
    return { success: true, message: 'Password reset successfully' };
  }

  @ApiOperation({ summary: 'Get the current authenticated user' })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, description: 'Current user profile' })
  @ApiResponse({ status: 401, description: 'Invalid or missing access token' })
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: UserDocument) {
    return { user: await this.authService.getProfile(String(user._id)) };
  }

  @ApiOperation({ summary: 'Change password while authenticated' })
  @ApiBearerAuth()
  @ApiResponse({
    status: 201,
    description: 'Password changed — all sessions revoked, re-login required',
  })
  @ApiResponse({ status: 400, description: 'Current password is incorrect' })
  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: UserDocument,
    @Body() dto: ChangePasswordDto,
  ) {
    await this.authService.changePassword(String(user._id), dto);
    return { success: true, message: 'Password changed successfully' };
  }
}
