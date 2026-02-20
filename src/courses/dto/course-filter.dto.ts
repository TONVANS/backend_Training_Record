/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { IsOptional, IsEnum, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CourseStatus, TrainingFormat } from '@prisma/client';

/**
 * DTO for filtering courses
 */
export class CourseFilterDto {
  @ApiPropertyOptional({
    description: 'Filter by course status',
    enum: CourseStatus,
    example: CourseStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({
    description: 'Filter by training format',
    enum: TrainingFormat,
    example: TrainingFormat.ONLINE,
  })
  @IsOptional()
  @IsEnum(TrainingFormat)
  format?: TrainingFormat;

  @ApiPropertyOptional({
    description: 'Filter courses starting after this date (ISO 8601)',
    example: '2026-03-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  start_date_from?: string;

  @ApiPropertyOptional({
    description: 'Filter courses starting before this date (ISO 8601)',
    example: '2026-12-31T23:59:59Z',
  })
  @IsOptional()
  @IsDateString()
  start_date_to?: string;
}
