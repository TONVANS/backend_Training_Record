import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

/**
 * DashboardController provides analytics and metrics endpoints
 */
@ApiTags('Dashboard & Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('metrics')
  @ApiOperation({
    summary: 'Get comprehensive dashboard metrics',
    description: `
      Returns aggregated metrics including:
      - Total employees, courses, and enrollments
      - Active and upcoming courses count
      - Completion percentage
      - Enrollment breakdown by status
      - Course breakdown by format
    `,
  })
  @ApiResponse({ status: 200, description: 'Metrics retrieved successfully' })
  async getMetrics() {
    return this.dashboardService.getMetrics();
  }

  @Get('upcoming')
  @ApiOperation({
    summary: 'Get upcoming courses (next 7-30 days)',
    description:
      'Serves as the notification/display system for upcoming training courses',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    type: Number,
    description: 'Number of days to look ahead (default: 30)',
  })
  @ApiResponse({
    status: 200,
    description: 'Upcoming courses retrieved successfully',
  })
  async getUpcomingCourses(@Query('days') days?: number) {
    const daysAhead = days ? Number(days) : 30;
    return this.dashboardService.getUpcomingCourses(daysAhead);
  }

  @Get('top-courses')
  @ApiOperation({
    summary: 'Get top performing courses by completion rate',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of courses to return (default: 10)',
  })
  @ApiResponse({
    status: 200,
    description: 'Top courses retrieved successfully',
  })
  async getTopPerformingCourses(@Query('limit') limit?: number) {
    const courseLimit = limit ? Number(limit) : 10;
    return this.dashboardService.getTopPerformingCourses(courseLimit);
  }

  @Get('department-stats')
  @ApiOperation({
    summary: 'Get department-wise training statistics',
    description: `
      Returns statistics for each department including:
      - Total employees
      - Total and completed enrollments
      - Completion rate
      - Average enrollments per employee
    `,
  })
  @ApiResponse({
    status: 200,
    description: 'Department statistics retrieved successfully',
  })
  async getDepartmentStatistics() {
    return this.dashboardService.getDepartmentStatistics();
  }
}
