/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EnrollmentStatus, CourseStatus, Prisma } from '@prisma/client';

@Injectable()
export class EmployeeService {
  private readonly logger = new Logger(EmployeeService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ==================================================================
  // 1. BASIC PROFILE & ORGANIZATION READ OPERATIONS
  // ==================================================================

  async findOne(id: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        division: true,
        unit: true,
        position: true,
        positionCode: true,
        office: true,
        placeOffice: true,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    return employee;
  }

  async findAll(filters?: {
    department_id?: number;
    division_id?: number;
    unit_id?: number;
    position_id?: number;
  }) {
    const whereClause: Prisma.EmployeeWhereInput = {};

    if (filters?.department_id)
      whereClause.department_id = filters.department_id;
    if (filters?.division_id) whereClause.division_id = filters.division_id;
    if (filters?.unit_id) whereClause.unit_id = filters.unit_id;
    if (filters?.position_id) whereClause.position_id = filters.position_id;

    return this.prisma.employee.findMany({
      where: whereClause,
      include: {
        department: true,
        division: true,
        unit: true,
        position: true,
        positionCode: true,
      },
      orderBy: [
        { department_id: 'asc' },
        { division_id: 'asc' },
        { unit_id: 'asc' },
      ],
    });
  }

  // ==================================================================
  // 2. UPDATE OPERATIONS (MERGED)
  // ==================================================================

  /**
   * Update employee profile AND/OR organization structure
   * Handles both personal info updates and admin-level organization moves
   */
  async update(id: number, updateDto: UpdateEmployeeDto) {
    await this.checkEmployeeExists(id);

    // 1. Validate Organization IDs if they are present in the update request
    if (updateDto.department_id)
      await this.validateEntity('department', updateDto.department_id);
    if (updateDto.division_id)
      await this.validateEntity('division', updateDto.division_id);
    if (updateDto.unit_id) await this.validateEntity('unit', updateDto.unit_id);
    if (updateDto.position_id)
      await this.validateEntity('position', updateDto.position_id);

    // 2. Perform the update (Prisma ignores undefined fields automatically)
    const updatedEmployee = await this.prisma.employee.update({
      where: { id },
      data: {
        // Personal Info
        first_name_la: updateDto.first_name_la,
        last_name_la: updateDto.last_name_la,
        email: updateDto.email,
        phone: updateDto.phone,
        gender: updateDto.gender,

        // Organization Info (Merged logic)
        department_id: updateDto.department_id,
        division_id: updateDto.division_id,
        unit_id: updateDto.unit_id,
        position_id: updateDto.position_id,
        pos_code_id: updateDto.pos_code_id,
      },
      include: {
        department: true,
        division: true,
        unit: true,
        position: true,
        positionCode: true,
      },
    });

    this.logger.log(`Updated employee ${id}`);
    return updatedEmployee;
  }

  // Note: 'assignOrganization' method is removed as it is now covered by 'update'

  // ==================================================================
  // 3. COURSE & ENROLLMENT LOGIC
  // ==================================================================

  async getMyCourses(employeeId: number) {
    const now = new Date();

    const enrollments = await this.prisma.enrollment.findMany({
      where: { employee_id: employeeId },
      include: {
        course: {
          include: { category: true },
        },
      },
      orderBy: {
        course: { start_date: 'asc' },
      },
    });

    const upcoming = enrollments.filter(
      (e) =>
        e.course.start_date > now &&
        e.course.status === CourseStatus.SCHEDULED &&
        e.status === EnrollmentStatus.ENROLLED,
    );

    const active = enrollments.filter(
      (e) =>
        e.course.start_date <= now &&
        e.course.end_date >= now &&
        e.course.status === CourseStatus.ACTIVE &&
        (e.status === EnrollmentStatus.ENROLLED ||
          e.status === EnrollmentStatus.IN_PROGRESS),
    );

    const completed = enrollments.filter(
      (e) =>
        e.status === EnrollmentStatus.COMPLETED ||
        (e.course.end_date < now && e.course.status === CourseStatus.COMPLETED),
    );

    const failed = enrollments.filter(
      (e) => e.status === EnrollmentStatus.FAILED,
    );

    return {
      summary: {
        total: enrollments.length,
        upcoming: upcoming.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
      },
      courses: {
        upcoming: upcoming.map((e) => this.formatEnrollment(e)),
        active: active.map((e) => this.formatEnrollment(e)),
        completed: completed.map((e) => this.formatEnrollment(e)),
        failed: failed.map((e) => this.formatEnrollment(e)),
      },
    };
  }

  // ==================================================================
  // 4. STATISTICS
  // ==================================================================

  async getOrganizationSummary() {
    const [departments, divisions, units, positions, totalEmployees] =
      await Promise.all([
        this.prisma.department.findMany({
          include: { _count: { select: { employees: true } } },
        }),
        this.prisma.division.findMany({
          include: {
            department: true,
            _count: { select: { employees: true } },
          },
        }),
        this.prisma.unit.findMany({
          include: { division: true, _count: { select: { employees: true } } },
        }),
        this.prisma.position.findMany({
          include: { _count: { select: { employees: true } } },
        }),
        this.prisma.employee.count(),
      ]);

    return {
      departments,
      divisions,
      units,
      positions,
      totalEmployees,
    };
  }

  // ==================================================================
  // 5. HELPER METHODS
  // ==================================================================

  private async checkEmployeeExists(id: number) {
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee)
      throw new NotFoundException(`Employee with ID ${id} not found`);
    return employee;
  }

  private async validateEntity(
    model: 'department' | 'division' | 'unit' | 'position',
    id: number,
  ) {
    let entity: any = null;
    switch (model) {
      case 'department':
        entity = await this.prisma.department.findUnique({ where: { id } });
        break;
      case 'division':
        entity = await this.prisma.division.findUnique({ where: { id } });
        break;
      case 'unit':
        entity = await this.prisma.unit.findUnique({ where: { id } });
        break;
      case 'position':
        entity = await this.prisma.position.findUnique({ where: { id } });
        break;
    }
    if (!entity) {
      throw new NotFoundException(`${model} with ID ${id} not found`);
    }
  }

  private formatEnrollment(enrollment: any) {
    return {
      enrollment_id: enrollment.id,
      enrollment_status: enrollment.status,
      enrolled_at: enrollment.enrolled_at,
      certificate_url: enrollment.certificate_url,
      course: {
        id: enrollment.course.id,
        title: enrollment.course.title,
        description: enrollment.course.description,
        category: enrollment.course.category?.name,
        start_date: enrollment.course.start_date,
        end_date: enrollment.course.end_date,
        format: enrollment.course.format,
        location: enrollment.course.location,
        location_type: enrollment.course.location_type,
        country: enrollment.course.country,
        status: enrollment.course.status,
      },
    };
  }
}
