import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { UsersService } from './users.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { AdminUpdateUserStatusDto } from './dto/admin-update-user-status.dto';
import { UpdateAdminUserNotesDto } from './dto/update-admin-user-notes.dto';
import { AdminCreateInspectorDto } from './dto/admin-create-inspector.dto';

// Lives inside the users module (not the separate placeholder AdminModule)
// so admin user-management logic stays next to UsersService rather than
// creating a premature cross-module dependency — route prefix is its own
// admin/users, distinct from AdminModule's admin stub.
@ApiTags('admin-users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly vehiclesService: VehiclesService,
  ) {}

  @ApiOperation({
    summary: 'List users — filter by role/status/search, paginated',
  })
  @Get()
  async list(@Query() query: AdminListUsersQueryDto) {
    return this.usersService.adminListUsers(query);
  }

  @ApiOperation({ summary: 'Get full user detail' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.usersService.adminGetUserById(id);
  }

  @ApiOperation({
    summary:
      'Create an inspector account (returns a one-time temporary password)',
  })
  @ApiResponse({ status: 409, description: 'Email or phone already in use' })
  @Post('inspectors')
  async createInspector(@Body() dto: AdminCreateInspectorDto) {
    return this.usersService.adminCreateInspector(dto);
  }

  @ApiOperation({ summary: "Suspend or reactivate a user's account" })
  @ApiResponse({ status: 404, description: 'User not found' })
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserStatusDto,
  ) {
    // No audit-log collection yet (out of Phase 3A's scope) — mirrors the
    // existing console-mock pattern used for OTP/email/SMS elsewhere.
    // eslint-disable-next-line no-console
    console.log(
      `[Admin] User ${id} status set to isActive=${dto.isActive}. Reason: ${dto.reason}`,
    );
    return this.usersService.adminUpdateUserStatus(id, dto.isActive);
  }

  @ApiOperation({
    summary: "Set a user's admin note (replaces any existing note)",
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @Patch(':id/notes')
  async updateNotes(
    @Param('id') id: string,
    @Body() dto: UpdateAdminUserNotesDto,
  ) {
    return this.usersService.adminUpdateNotes(id, dto.adminNotes);
  }

  @ApiOperation({ summary: "List a user's saved vehicles" })
  @Get(':id/vehicles')
  async getVehicles(@Param('id') id: string) {
    return this.vehiclesService.listForUser(id);
  }
}
