import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { UserDocument } from '../../../schemas/user.schema';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secret')!,
    });
  }

  async validate(payload: JwtPayload): Promise<UserDocument> {
    // Verification and password-reset tokens are signed with the same
    // secret as access tokens (see TokenService), so without this check a
    // captured reset/verification token could be replayed here as a
    // Bearer access token. Only a real access-token payload has type
    // 'access' and a user id in `sub`.
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    // Catches the case where an account is suspended mid-session — the
    // access token stays cryptographically valid until it expires, so
    // this is the only place that check happens between logins.
    if (!user.isActive) {
      throw new ForbiddenException('Account is suspended');
    }
    return user;
  }
}
