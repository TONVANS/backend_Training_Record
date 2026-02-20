/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  IsNotEmpty,
  IsEnum,
  IsString,
  IsUrl,
  ValidateIf,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { MaterialType } from '@prisma/client';

/**
 * DTO for creating course material
 */
export class CreateMaterialDto {
  @ApiProperty({
    description: 'Material type',
    enum: MaterialType,
    example: MaterialType.PDF,
  })
  @IsEnum(MaterialType, { message: 'Type must be either PDF or URL' })
  @IsNotEmpty({ message: 'Material type is required' })
  type: MaterialType;

  @ApiProperty({
    description: 'File path (for PDF) or URL link',
    example: '/uploads/course-materials/typescript-guide.pdf',
  })
  @IsString()
  @IsNotEmpty({ message: 'File path or link is required' })
  @ValidateIf((o) => o.type === MaterialType.URL)
  @IsUrl({}, { message: 'Must be a valid URL when type is URL' })
  file_path_or_link: string;
}
