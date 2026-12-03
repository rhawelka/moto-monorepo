import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './controllers/auth/auth.controller';
import { LoginController } from './controllers/login/login.controller';
import { UsersController } from './controllers/users/users.controller';
import { DatabaseModule } from './database/database.module';
import { AuthService } from './services/auth/auth.service';
import { JwtStrategy } from './services/jwt.strategy';
import { PermissionsGuard } from './services/permissions.guard';
import { UsersService } from './services/users/users.service';
import { LoggerService } from '@moto-monorepo/services';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PassportModule,
    DatabaseModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1h' },
      }),
    }),
  ],
  controllers: [
    AuthController,
    LoginController,
    UsersController,
    HealthController,
  ],
  providers: [
    AuthService,
    UsersService,
    JwtStrategy,
    PermissionsGuard,
    LoggerService,
  ],
})
export class AppModule {}
