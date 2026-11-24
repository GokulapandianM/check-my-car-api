import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../schemas/user.schema';
import { ROLES_KEY } from '../decorators/roles.decorator';

// customer < inspector < admin < super_admin — @Roles(ADMIN) also admits
// a super_admin, since a higher role is a superset of a lower one's access.
const ROLE_RANK: Record<UserRole, number> = {
  [UserRole.CUSTOMER]: 0,
  [UserRole.INSPECTOR]: 1,
  [UserRole.ADMIN]: 2,
  [UserRole.SUPER_ADMIN]: 3,
};

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userRole: UserRole | undefined = request.user?.role;
    if (!userRole) {
      throw new ForbiddenException('Insufficient role');
    }

    // Multiple @Roles(...) args form a minimum-rank threshold, not an
    // exact-match set — a caller only needs to clear the lowest one listed.
    const minimumRequiredRank = Math.min(
      ...requiredRoles.map((role) => ROLE_RANK[role]),
    );
    if (ROLE_RANK[userRole] < minimumRequiredRank) {
      throw new ForbiddenException('Insufficient role');
    }
    return true;
  }
}
