import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { UserDocument } from '../../../schemas/user.schema';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService) {
    super({ usernameField: 'emailOrPhone' });
  }

  // Returns null (rather than throwing) for bad credentials so
  // LocalAuthGuard can shape that into the spec's 400 response — a
  // suspended-account ForbiddenException thrown by validateUser propagates
  // through untouched, since NestJS only substitutes a value here when one
  // is actually returned.
  async validate(
    emailOrPhone: string,
    password: string,
  ): Promise<UserDocument | null> {
    return this.authService.validateUser(emailOrPhone, password);
  }
}
