import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {
  handleRequest<TUser>(err: Error | null, user: TUser | false): TUser {
    // A thrown error (e.g. ForbiddenException for a suspended account)
    // carries its own specific status and must pass through unchanged —
    // only the plain "no matching user" case gets shaped into spec's
    // 400 "Invalid credentials" rather than Passport's default 401.
    if (err) {
      throw err;
    }
    if (!user) {
      throw new BadRequestException('Invalid credentials');
    }
    return user;
  }
}
