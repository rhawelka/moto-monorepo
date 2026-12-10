import { IncidentSeverity, IncidentStatus } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateIncidentDto {
  @ApiProperty({
    minLength: 5,
    maxLength: 120,
    example: 'Road hazard near central station',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(120)
  title!: string;

  @ApiProperty({ minLength: 20, maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MinLength(20)
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ minLength: 2, maxLength: 160, example: 'Central station' })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(160)
  location!: string;

  @ApiProperty({ minimum: -90, maximum: 90, example: 50.0614 })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ minimum: -180, maximum: 180, example: 19.9366 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;

  @ApiProperty({ enum: IncidentStatus, example: IncidentStatus.OPEN })
  @IsEnum(IncidentStatus)
  status!: IncidentStatus;

  @ApiProperty({ enum: IncidentSeverity, example: IncidentSeverity.HIGH })
  @IsEnum(IncidentSeverity)
  severity!: IncidentSeverity;
}
