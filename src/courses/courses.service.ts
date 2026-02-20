/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-redundant-type-constituents */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CreateMaterialDto } from './dto/create-material.dto';
import { CourseFilterDto } from './dto/course-filter.dto';
import { TrainingFormat, LocationType } from '@prisma/client';
import { CreateCategoryDto } from 'src/categories/dto/create-category.dto';

/**
 * TrainingService handles all training-related business logic
 */
@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ========== CATEGORY OPERATIONS ==========

  /**
   * Create a new training category
   */
  async createCategory(createCategoryDto: CreateCategoryDto) {
    const { name } = createCategoryDto;

    // Check if category already exists
    const existingCategory = await this.prisma.trainingCategory.findUnique({
      where: { name },
    });

    if (existingCategory) {
      throw new ConflictException(`Category '${name}' already exists`);
    }

    const category = await this.prisma.trainingCategory.create({
      data: { name },
    });

    this.logger.log(`Created new category: ${name}`);
    return category;
  }

  /**
   * Get all training categories
   */
  async getCategories() {
    return this.prisma.trainingCategory.findMany({
      include: {
        _count: {
          select: { courses: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  // ========== COURSE OPERATIONS ==========

  /**
   * Create a new course with location validation logic
   */
  async createCourse(createCourseDto: CreateCourseDto) {
    const {
      title,
      description,
      category_id,
      start_date,
      end_date,
      format,
      location_type,
      location,
      country,
      budget,
      status,
    } = createCourseDto;

    // Validate category exists
    const category = await this.prisma.trainingCategory.findUnique({
      where: { id: category_id },
    });

    if (!category) {
      throw new NotFoundException(`Category with ID ${category_id} not found`);
    }

    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    if (endDate <= startDate) {
      throw new BadRequestException('End date must be after start date');
    }

    // Validate location logic based on format
    this.validateLocationLogic(
      format,
      location_type ?? null,
      location ?? null,
      country ?? null,
    );

    // Create the course
    const course = await this.prisma.course.create({
      data: {
        title,
        description,
        category_id,
        start_date: startDate,
        end_date: endDate,
        format,
        location_type,
        location,
        country,
        budget: budget || 0,
        status: status || 'SCHEDULED',
      },
      include: {
        category: true,
      },
    });

    this.logger.log(`Created new course: ${title} (${format})`);
    return course;
  }

  /**
   * Get all courses with optional filters
   */
  async getCourses(filters?: CourseFilterDto) {
    const where: any = {};

    if (filters) {
      if (filters.status) {
        where.status = filters.status;
      }
      if (filters.format) {
        where.format = filters.format;
      }
      if (filters.start_date_from || filters.start_date_to) {
        where.start_date = {};
        if (filters.start_date_from) {
          where.start_date.gte = new Date(filters.start_date_from);
        }
        if (filters.start_date_to) {
          where.start_date.lte = new Date(filters.start_date_to);
        }
      }
    }

    return this.prisma.course.findMany({
      where,
      include: {
        category: true,
        _count: {
          select: {
            enrollments: true,
            materials: true,
          },
        },
      },
      orderBy: { start_date: 'asc' },
    });
  }

  /**
   * Get a single course by ID
   */
  async getCourse(id: number) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        category: true,
        materials: true,
        enrollments: {
          include: {
            employee: {
              select: {
                id: true,
                first_name_la: true,
                last_name_la: true,
                email: true,
                position_id: true,
                department_id: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  /**
   * Update a course
   */
  async updateCourse(id: number, updateCourseDto: UpdateCourseDto) {
    const existingCourse = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!existingCourse) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    // Validate location logic if format-related fields are being updated
    if (updateCourseDto.format || updateCourseDto.location_type) {
      const format = updateCourseDto.format || existingCourse.format;
      const location_type =
        updateCourseDto.location_type || existingCourse.location_type;
      const location =
        updateCourseDto.location !== undefined
          ? updateCourseDto.location
          : existingCourse.location;
      const country =
        updateCourseDto.country !== undefined
          ? updateCourseDto.country
          : existingCourse.country;

      this.validateLocationLogic(format, location_type, location, country);
    }

    // Validate dates if being updated
    if (updateCourseDto.start_date || updateCourseDto.end_date) {
      const startDate = updateCourseDto.start_date
        ? new Date(updateCourseDto.start_date)
        : existingCourse.start_date;
      const endDate = updateCourseDto.end_date
        ? new Date(updateCourseDto.end_date)
        : existingCourse.end_date;

      if (endDate <= startDate) {
        throw new BadRequestException('End date must be after start date');
      }
    }

    const updateData: any = { ...updateCourseDto };

    if (updateCourseDto.start_date) {
      updateData.start_date = new Date(updateCourseDto.start_date);
    }
    if (updateCourseDto.end_date) {
      updateData.end_date = new Date(updateCourseDto.end_date);
    }

    const updatedCourse = await this.prisma.course.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
      },
    });

    this.logger.log(`Updated course: ${updatedCourse.title}`);
    return updatedCourse;
  }

  /**
   * Delete a course
   */
  async deleteCourse(id: number) {
    const course = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    await this.prisma.course.delete({
      where: { id },
    });

    this.logger.log(`Deleted course: ${course.title}`);
    return { message: 'Course deleted successfully' };
  }

  // ========== MATERIAL OPERATIONS ==========

  /**
   * Add material to a course
   */
  async addMaterial(courseId: number, createMaterialDto: CreateMaterialDto) {
    // Verify course exists
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    const material = await this.prisma.courseMaterial.create({
      data: {
        course_id: courseId,
        type: createMaterialDto.type,
        file_path_or_link: createMaterialDto.file_path_or_link,
      },
    });

    this.logger.log(
      `Added ${createMaterialDto.type} material to course ${courseId}`,
    );
    return material;
  }

  /**
   * Get all materials for a course
   */
  async getCourseMaterials(courseId: number) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    return this.prisma.courseMaterial.findMany({
      where: { course_id: courseId },
      orderBy: { created_at: 'desc' },
    });
  }

  // ========== HELPER METHODS ==========

  /**
   * Validate location logic based on training format
   */
  private validateLocationLogic(
    format: TrainingFormat,
    location_type: LocationType | null,
    location: string | null,
    country: string | null,
  ): void {
    if (format === TrainingFormat.ONLINE) {
      // For ONLINE training, location (meeting link) is required
      if (!location) {
        throw new BadRequestException(
          'Meeting link (location) is required for ONLINE training',
        );
      }
    } else if (format === TrainingFormat.ONSITE) {
      // For ONSITE training, location_type is required
      if (!location_type) {
        throw new BadRequestException(
          'Location type is required for ONSITE training',
        );
      }

      if (location_type === LocationType.DOMESTIC) {
        // For DOMESTIC, location (venue) is required
        if (!location) {
          throw new BadRequestException(
            'Venue name (location) is required for ONSITE DOMESTIC training',
          );
        }
      } else if (location_type === LocationType.INTERNATIONAL) {
        // For INTERNATIONAL, country is required
        if (!country) {
          throw new BadRequestException(
            'Country name is required for ONSITE INTERNATIONAL training',
          );
        }
      }
    }
  }
}
