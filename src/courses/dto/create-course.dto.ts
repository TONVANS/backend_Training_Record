/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsEnum,
  IsOptional,
  IsDateString,
  IsNumber,
  ValidateIf,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TrainingFormat, LocationType, CourseStatus } from '@prisma/client';
import { Type } from 'class-transformer';

/**
 * DTO for creating a course with enhanced location logic
 *
 * Location Logic:
 * - If format is ONLINE: location stores the meeting link
 * - If format is ONSITE and location_type is DOMESTIC: location stores the venue name
 * - If format is ONSITE and location_type is INTERNATIONAL: country stores the country name
 */
export class CreateCourseDto {
  @ApiProperty({
    description: 'Course title',
    example: 'Advanced TypeScript Programming',
  })
  @IsString()
  @IsNotEmpty({ message: 'Title is required' })
  title: string;

  @ApiPropertyOptional({
    description: 'Course description',
    example: 'Learn advanced TypeScript patterns and best practices',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Training category ID',
    example: 1,
  })
  @IsInt()
  @IsNotEmpty({ message: 'Category ID is required' })
  @Type(() => Number)
  category_id: number;

  @ApiProperty({
    description: 'Course start date (ISO 8601 format)',
    example: '2026-03-01T09:00:00Z',
  })
  @IsDateString({}, { message: 'Start date must be a valid ISO 8601 date' })
  @IsNotEmpty({ message: 'Start date is required' })
  start_date: string;

  @ApiProperty({
    description: 'Course end date (ISO 8601 format)',
    example: '2026-03-05T17:00:00Z',
  })
  @IsDateString({}, { message: 'End date must be a valid ISO 8601 date' })
  @IsNotEmpty({ message: 'End date is required' })
  end_date: string;

  @ApiProperty({
    description: 'Training format',
    enum: TrainingFormat,
    example: TrainingFormat.ONSITE,
    default: TrainingFormat.ONSITE,
  })
  @IsEnum(TrainingFormat, { message: 'Format must be either ONLINE or ONSITE' })
  @IsNotEmpty({ message: 'Format is required' })
  format: TrainingFormat;

  @ApiPropertyOptional({
    description: 'Location type (required if format is ONSITE)',
    enum: LocationType,
    example: LocationType.DOMESTIC,
  })
  @ValidateIf((o) => o.format === TrainingFormat.ONSITE)
  @IsEnum(LocationType, {
    message: 'Location type must be either DOMESTIC or INTERNATIONAL',
  })
  @IsNotEmpty({ message: 'Location type is required for ONSITE training' })
  location_type?: LocationType;

  @ApiPropertyOptional({
    description:
      'Location details: Meeting link (ONLINE), Venue name (ONSITE + DOMESTIC)',
    example: 'Grand Conference Hall, Downtown',
  })
  @ValidateIf(
    (o) =>
      o.format === TrainingFormat.ONLINE ||
      (o.format === TrainingFormat.ONSITE &&
        o.location_type === LocationType.DOMESTIC),
  )
  @IsString()
  @IsNotEmpty({
    message:
      'Location is required for ONLINE training or ONSITE DOMESTIC training',
  })
  location?: string;

  @ApiPropertyOptional({
    description:
      'Country name (required if format is ONSITE and location_type is INTERNATIONAL)',
    example: 'Singapore',
  })
  @ValidateIf(
    (o) =>
      o.format === TrainingFormat.ONSITE &&
      o.location_type === LocationType.INTERNATIONAL,
  )
  @IsString()
  @IsNotEmpty({
    message: 'Country is required for ONSITE INTERNATIONAL training',
  })
  country?: string;

  @ApiPropertyOptional({
    description: 'Training budget',
    example: 5000.0,
    default: 0.0,
  })
  @IsNumber({}, { message: 'Budget must be a number' })
  @Min(0, { message: 'Budget cannot be negative' })
  @IsOptional()
  @Type(() => Number)
  budget?: number;

  @ApiPropertyOptional({
    description: 'Course status',
    enum: CourseStatus,
    example: CourseStatus.SCHEDULED,
    default: CourseStatus.SCHEDULED,
  })
  @IsEnum(CourseStatus, {
    message: 'Status must be SCHEDULED, ACTIVE, COMPLETED, or CANCELLED',
  })
  @IsOptional()
  status?: CourseStatus;
}
