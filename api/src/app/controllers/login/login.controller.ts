import { LoginDto } from '@moto-monorepo/dto';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../services/auth/auth.service';

@Controller('login')
@ApiTags('Authentication')
export class LoginController {
  constructor(private authService: AuthService) {}

  @Post('')
  @ApiOperation({ summary: 'Log in with email and password (legacy route)' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 201,
    description: 'Login successful; returns user and JWT.',
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials.' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
