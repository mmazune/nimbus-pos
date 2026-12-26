import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { QuickPinService } from './quick-pin.service';
import { InvitationLifecycleService } from './invitation-lifecycle.service';
import { PasswordLifecycleService } from './password-lifecycle.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      // T15 2b(a): no shared secret; every access token is signed with the key ring
      // (token-keys.ts) and checked by the key its kid names (jwt.strategy.ts).
      useFactory: (config: ConfigService) => ({
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_TTL', '15m'),
        } as any,
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    QuickPinService,
    InvitationLifecycleService,
    PasswordLifecycleService,
    JwtStrategy,
  ],
  exports: [
    AuthService,
    QuickPinService,
    InvitationLifecycleService,
    PasswordLifecycleService,
  ],
})
export class AuthModule { }
