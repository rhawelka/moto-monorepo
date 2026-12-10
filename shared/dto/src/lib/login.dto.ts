import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: 'Email address or username.',
    example: 'rider@example.com',
  })
  @IsString()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ writeOnly: true })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiPropertyOptional({ description: 'Keep the session active for longer.' })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
