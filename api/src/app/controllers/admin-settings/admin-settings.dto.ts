import { IncidentSeverity } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class MapCenterDto {
  @ApiProperty({ minimum: -90, maximum: 90 })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ minimum: -180, maximum: 180 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  zoom!: number;
}

export class MapZoneDto {
  @ApiProperty({ maxLength: 80, example: 'Central' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ minimum: -90, maximum: 90 })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ minimum: -180, maximum: 180 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;

  @ApiProperty({
    minimum: 0.1,
    maximum: 1000,
    description: 'Radius in kilometers.',
  })
  @IsNumber()
  @Min(0.1)
  @Max(1000)
  radiusKm!: number;
}

export class AlertTypeDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: IncidentSeverity })
  @IsEnum(IncidentSeverity)
  severity!: IncidentSeverity;

  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}

export class AdminSettingsDto {
  @ApiProperty({ type: MapCenterDto })
  @IsObject()
  @ValidateNested()
  @Type(() => MapCenterDto)
  mapCenter!: MapCenterDto;

  @ApiProperty({ type: [MapZoneDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique((zone: MapZoneDto) => zone?.name?.trim().toLocaleLowerCase())
  @ValidateNested({ each: true })
  @Type(() => MapZoneDto)
  zones!: MapZoneDto[];

  @ApiProperty({ type: [AlertTypeDto], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique((alertType: AlertTypeDto) =>
    alertType?.name?.trim().toLocaleLowerCase(),
  )
  @ValidateNested({ each: true })
  @Type(() => AlertTypeDto)
  alertTypes!: AlertTypeDto[];
}
