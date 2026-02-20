/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CourseStatus, EnrollmentStatus } from '@prisma/client';

/**
 * DashboardService provides aggregated metrics and analytics
 */
@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get comprehensive dashboard metrics
   * Uses efficient Prisma queries with aggregations and groupBy
   */
  async getMetrics() {
    // Execute all queries in parallel for better performance
    const [
      totalEmployees,
      activeCourses,
      totalCourses,
      totalEnrollments,
      enrollmentsByStatus,
      completionStats,
      coursesByFormat,
      upcomingCoursesCount,
    ] = await Promise.all([
      // Total number of employees
      this.prisma.employee.count(),

      // Active courses (currently running)
      this.prisma.course.count({
        where: {
          status: CourseStatus.ACTIVE,
          start_date: { lte: new Date() },
          end_date: { gte: new Date() },
        },
      }),

      // Total courses
      this.prisma.course.count(),

      // Total enrollments
      this.prisma.enrollment.count(),

      // Enrollments grouped by status
      this.prisma.enrollment.groupBy({
        by: ['status'],
        _count: {
          status: true,
        },
      }),

      // Completion statistics
      this.getCompletionStatistics(),

      // Courses by format
      this.prisma.course.groupBy({
        by: ['format'],
        _count: {
          format: true,
        },
      }),

      // Upcoming courses (next 30 days)
      this.prisma.course.count({
        where: {
          start_date: {
            gte: new Date(),
            lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
          status: CourseStatus.SCHEDULED,
        },
      }),
    ]);

    // Calculate completion percentage
    const completedEnrollments =
      enrollmentsByStatus.find((e) => e.status === EnrollmentStatus.COMPLETED)
        ?._count.status || 0;
    const completionPercentage =
      totalEnrollments > 0
        ? ((completedEnrollments / totalEnrollments) * 100).toFixed(2)
        : '0.00';

    // Format enrollments by status
    const enrollmentStatusBreakdown = {
      enrolled:
        enrollmentsByStatus.find((e) => e.status === EnrollmentStatus.ENROLLED)
          ?._count.status || 0,
      in_progress:
        enrollmentsByStatus.find(
          (e) => e.status === EnrollmentStatus.IN_PROGRESS,
        )?._count.status || 0,
      completed: completedEnrollments,
      failed:
        enrollmentsByStatus.find((e) => e.status === EnrollmentStatus.FAILED)
          ?._count.status || 0,
    };

    // Format courses by format
    const courseFormatBreakdown = {
      online:
        coursesByFormat.find((c) => c.format === 'ONLINE')?._count.format || 0,
      onsite:
        coursesByFormat.find((c) => c.format === 'ONSITE')?._count.format || 0,
    };

    return {
      overview: {
        total_employees: totalEmployees,
        total_courses: totalCourses,
        active_courses: activeCourses,
        upcoming_courses: upcomingCoursesCount,
        total_enrollments: totalEnrollments,
        completion_percentage: parseFloat(completionPercentage),
      },
      enrollments: {
        total: totalEnrollments,
        by_status: enrollmentStatusBreakdown,
      },
      courses: {
        total: totalCourses,
        by_format: courseFormatBreakdown,
        active: activeCourses,
        upcoming: upcomingCoursesCount,
      },
      completion: completionStats,
    };
  }

  /**
   * Get upcoming courses (next 7-30 days)
   * This serves as the notification/display system
   */
  async getUpcomingCourses(daysAhead: number = 30) {
    const now = new Date();
    const futureDate = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

    const upcomingCourses = await this.prisma.course.findMany({
      where: {
        start_date: {
          gte: now,
          lte: futureDate,
        },
        status: {
          in: [CourseStatus.SCHEDULED, CourseStatus.ACTIVE],
        },
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
      orderBy: {
        start_date: 'asc',
      },
    });

    // Calculate days until start for each course
    const coursesWithCountdown = upcomingCourses.map((course) => {
      const daysUntilStart = Math.ceil(
        (course.start_date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        ...course,
        days_until_start: daysUntilStart,
        enrolled_count: course._count.enrollments,
      };
    });

    return {
      total: coursesWithCountdown.length,
      courses: coursesWithCountdown,
    };
  }

  /**
   * Get top performing courses by completion rate
   */
  async getTopPerformingCourses(limit: number = 10) {
    const courses = await this.prisma.course.findMany({
      where: {
        enrollments: {
          some: {},
        },
      },
      select: {
        id: true,
        title: true,
        category: {
          select: {
            name: true,
          },
        },
        enrollments: {
          select: {
            status: true,
          },
        },
      },
    });

    // Calculate completion rate for each course
    const coursesWithStats = courses
      .map((course) => {
        const totalEnrollments = course.enrollments.length;
        const completedEnrollments = course.enrollments.filter(
          (e) => e.status === EnrollmentStatus.COMPLETED,
        ).length;
        const completionRate =
          totalEnrollments > 0
            ? (completedEnrollments / totalEnrollments) * 100
            : 0;

        return {
          id: course.id,
          title: course.title,
          category: course.category.name,
          total_enrollments: totalEnrollments,
          completed_enrollments: completedEnrollments,
          completion_rate: parseFloat(completionRate.toFixed(2)),
        };
      })
      .sort((a, b) => b.completion_rate - a.completion_rate)
      .slice(0, limit);

    return coursesWithStats;
  }

  /**
   * Get department-wise training statistics
   */
  async getDepartmentStatistics() {
    // Get all employees with their enrollments
    const employeesWithEnrollments = await this.prisma.employee.findMany({
      select: {
        department_id: true,
        enrollments: {
          select: {
            status: true,
          },
        },
      },
    });

    // Group by department
    const departmentMap = new Map<
      number | null,
      {
        total_employees: number;
        total_enrollments: number;
        completed_enrollments: number;
      }
    >();

    employeesWithEnrollments.forEach((employee) => {
      const dept = employee.department_id;
      if (!departmentMap.has(dept)) {
        departmentMap.set(dept, {
          total_employees: 0,
          total_enrollments: 0,
          completed_enrollments: 0,
        });
      }

      const stats = departmentMap.get(dept)!;
      stats.total_employees++;
      stats.total_enrollments += employee.enrollments.length;
      stats.completed_enrollments += employee.enrollments.filter(
        (e) => e.status === EnrollmentStatus.COMPLETED,
      ).length;
    });

    // Convert to array and calculate rates
    const departmentStats = Array.from(departmentMap.entries()).map(
      ([department_id, stats]) => ({
        department_id,
        total_employees: stats.total_employees,
        total_enrollments: stats.total_enrollments,
        completed_enrollments: stats.completed_enrollments,
        completion_rate:
          stats.total_enrollments > 0
            ? parseFloat(
                (
                  (stats.completed_enrollments / stats.total_enrollments) *
                  100
                ).toFixed(2),
              )
            : 0,
        avg_enrollments_per_employee: parseFloat(
          (stats.total_enrollments / stats.total_employees).toFixed(2),
        ),
      }),
    );

    return departmentStats.sort(
      (a, b) => b.total_enrollments - a.total_enrollments,
    );
  }

  // ========== HELPER METHODS ==========

  /**
   * Get detailed completion statistics
   */
  private async getCompletionStatistics() {
    const totalEnrollments = await this.prisma.enrollment.count();
    const completedEnrollments = await this.prisma.enrollment.count({
      where: { status: EnrollmentStatus.COMPLETED },
    });
    const inProgressEnrollments = await this.prisma.enrollment.count({
      where: { status: EnrollmentStatus.IN_PROGRESS },
    });
    const failedEnrollments = await this.prisma.enrollment.count({
      where: { status: EnrollmentStatus.FAILED },
    });

    const completionRate =
      totalEnrollments > 0
        ? (completedEnrollments / totalEnrollments) * 100
        : 0;
    const failureRate =
      totalEnrollments > 0 ? (failedEnrollments / totalEnrollments) * 100 : 0;

    return {
      total_enrollments: totalEnrollments,
      completed: completedEnrollments,
      in_progress: inProgressEnrollments,
      failed: failedEnrollments,
      completion_rate: parseFloat(completionRate.toFixed(2)),
      failure_rate: parseFloat(failureRate.toFixed(2)),
    };
  }
}
