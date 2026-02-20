/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CreateMaterialDto } from './dto/create-material.dto';
import { CourseFilterDto } from './dto/course-filter.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CreateCategoryDto } from 'src/categories/dto/create-category.dto';
import { CoursesService } from './courses.service';

/**
 * TrainingController handles all training-related endpoints
 */
@ApiTags('Training Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('training')
export class CoursesController {
  constructor(private readonly trainingService: CoursesService) {}

  // ========== CATEGORY ENDPOINTS ==========

  @Post('categories')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new training category (Admin only)' })
  @ApiResponse({ status: 201, description: 'Category created successfully' })
  @ApiResponse({ status: 409, description: 'Category already exists' })
  async createCategory(@Body() createCategoryDto: CreateCategoryDto) {
    return this.trainingService.createCategory(createCategoryDto);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get all training categories' })
  @ApiResponse({
    status: 200,
    description: 'Categories retrieved successfully',
  })
  async getCategories() {
    return this.trainingService.getCategories();
  }

  // ========== COURSE ENDPOINTS ==========

  @Post('courses')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Create a new course (Admin only)',
    description: `
      Location Logic:
      - ONLINE: location stores the meeting link
      - ONSITE + DOMESTIC: location stores the venue name
      - ONSITE + INTERNATIONAL: country stores the country name
    `,
  })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid location data' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  async createCourse(@Body() createCourseDto: CreateCourseDto) {
    return this.trainingService.createCourse(createCourseDto);
  }

  @Get('courses')
  @ApiOperation({ summary: 'Get all courses with optional filters' })
  @ApiResponse({ status: 200, description: 'Courses retrieved successfully' })
  async getCourses(@Query() filters: CourseFilterDto) {
    return this.trainingService.getCourses(filters);
  }

  @Get('courses/:id')
  @ApiOperation({ summary: 'Get a single course by ID' })
  @ApiResponse({ status: 200, description: 'Course retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getCourse(@Param('id', ParseIntPipe) id: number) {
    return this.trainingService.getCourse(id);
  }

  @Put('courses/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a course (Admin only)' })
  @ApiResponse({ status: 200, description: 'Course updated successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async updateCourse(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCourseDto: UpdateCourseDto,
  ) {
    return this.trainingService.updateCourse(id, updateCourseDto);
  }

  @Delete('courses/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a course (Admin only)' })
  @ApiResponse({ status: 200, description: 'Course deleted successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async deleteCourse(@Param('id', ParseIntPipe) id: number) {
    return this.trainingService.deleteCourse(id);
  }

  // ========== MATERIAL ENDPOINTS ==========

  @Post('courses/:id/materials')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Add material to a course (Admin only)',
    description: 'Upload a PDF or add a URL link as course material',
  })
  @ApiResponse({ status: 201, description: 'Material added successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async addMaterial(
    @Param('id', ParseIntPipe) id: number,
    @Body() createMaterialDto: CreateMaterialDto,
  ) {
    return this.trainingService.addMaterial(id, createMaterialDto);
  }

  @Get('courses/:id/materials')
  @ApiOperation({ summary: 'Get all materials for a course' })
  @ApiResponse({ status: 200, description: 'Materials retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getCourseMaterials(@Param('id', ParseIntPipe) id: number) {
    return this.trainingService.getCourseMaterials(id);
  }
}
