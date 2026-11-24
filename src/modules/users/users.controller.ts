import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { TokenService } from '../auth/services/token.service';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateEmailDto } from './dto/update-email.dto';
import { UpdatePhoneDto } from './dto/update-phone.dto';
import { DeleteProfileDto } from './dto/delete-profile.dto';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

// Supersedes the Phase 1 placeholder GET /users/me — that returned a bare
// {id, email, fullName, role}; GET /users/profile below returns the full
// profile plus stats. GET /auth/me stays separate (a lightweight "whose
// token is this" check), so there's no third redundant endpoint.
@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokenService: TokenService,
  ) {}

  @ApiOperation({ summary: "Get the current user's full profile and stats" })
  @ApiResponse({ status: 200, description: 'Profile with stats' })
  @Get('profile')
  async getProfile(@CurrentUser() user: UserDocument) {
    return this.usersService.getProfile(String(user._id));
  }

  @ApiOperation({ summary: 'Update editable profile fields' })
  @ApiResponse({ status: 200, description: 'Updated profile' })
  @Patch('profile')
  async updateProfile(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateProfile(
      String(user._id),
      dto,
    );
    return this.usersService.getProfile(String(updated._id));
  }

  @ApiOperation({
    summary: 'Change email — requires a verified OTP sent to the new address',
  })
  @ApiResponse({ status: 201, description: 'Email updated' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  @Post('update-email')
  async updateEmail(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateEmailDto,
  ) {
    const updated = await this.usersService.updateEmail(
      String(user._id),
      dto.newEmail,
      dto.otp,
    );
    return this.usersService.getProfile(String(updated._id));
  }

  @ApiOperation({
    summary: 'Change phone — requires a verified OTP sent to the new number',
  })
  @ApiResponse({ status: 201, description: 'Phone updated' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  @ApiResponse({ status: 409, description: 'Phone number already in use' })
  @Post('update-phone')
  async updatePhone(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdatePhoneDto,
  ) {
    const updated = await this.usersService.updatePhone(
      String(user._id),
      dto.newPhone,
      dto.otp,
    );
    return this.usersService.getProfile(String(updated._id));
  }

  @ApiOperation({ summary: 'Soft-delete the account and revoke all sessions' })
  @ApiResponse({ status: 200, description: 'Account deactivated' })
  @ApiResponse({ status: 400, description: 'Incorrect password' })
  @Delete('profile')
  async deleteProfile(
    @CurrentUser() user: UserDocument,
    @Body() dto: DeleteProfileDto,
  ) {
    const isMatch = await bcrypt.compare(dto.password, user.password);
    if (!isMatch) {
      throw new BadRequestException('Incorrect password');
    }
    await this.usersService.softDelete(String(user._id));
    await this.tokenService.revokeAllUserTokens(String(user._id));
    return { success: true, message: 'Account deactivated' };
  }

  @ApiOperation({
    summary:
      'Dashboard summary stats — booking counts, money saved via coupons, member since',
  })
  @Get('stats')
  async getStats(@CurrentUser() user: UserDocument) {
    return this.usersService.getStats(String(user._id));
  }

  @ApiOperation({ summary: 'Get notification preferences' })
  @Get('notification-preferences')
  async getNotificationPreferences(@CurrentUser() user: UserDocument) {
    return this.usersService.getNotificationPreferences(String(user._id));
  }

  @ApiOperation({ summary: 'Update notification preferences' })
  @Patch('notification-preferences')
  async updateNotificationPreferences(
    @CurrentUser() user: UserDocument,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.usersService.updateNotificationPreferences(
      String(user._id),
      dto,
    );
  }
}
