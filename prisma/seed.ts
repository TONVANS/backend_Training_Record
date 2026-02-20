// prisma/seed.ts --- SEED SCRIPT FOR DATABASE POPULATION ---
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import 'dotenv/config';
import {
  PrismaClient,
  Role,
  Gender,
  TrainingFormat,
  LocationType,
  MaterialType,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. CLEANUP (ລຶບຂໍ້ມູນເກົ່າຕາມລຳດັບ ເພື່ອບໍ່ໃຫ້ຕິດ Foreign Key)
  console.log('Cleaning existing data...');
  // Training System
  await prisma.enrollment.deleteMany();
  await prisma.courseMaterial.deleteMany();
  await prisma.course.deleteMany();
  await prisma.trainingCategory.deleteMany();

  // Employee & Organization Details
  await prisma.office.deleteMany();
  await prisma.placeOffice.deleteMany();
  await prisma.employee.deleteMany();

  // Organization Master Data
  await prisma.positionCode.deleteMany();
  await prisma.positionGroup.deleteMany();
  await prisma.position.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.division.deleteMany();
  await prisma.department.deleteMany();

  // ========== 2. ORGANIZATION MASTER DATA (ຂໍ້ມູນໂຄງສ້າງການຈັດຕັ້ງ) ==========
  console.log('Creating organization master data...');

  // 2.1 Departments (ຝ່າຍ)
  const deptIT = await prisma.department.create({
    data: {
      id: 22,
      code: '213',
      name: 'ຝ່າຍເຕັກໂນໂລຊີ ການສື່ສານ ຂໍ້ມູນຂ່າວສານ',
    },
  });
  const deptAdmin = await prisma.department.create({
    data: { id: 10, code: '100', name: 'ຫ້ອງວ່າການ' },
  });

  // 2.2 Divisions (ພະແນກ)
  const divSoft = await prisma.division.create({
    data: {
      id: 102,
      code: '21302',
      name: 'ພະແນກພັດທະນາ-ຄຸ້ມຄອງຊອບແວ',
      department_id: deptIT.id,
    },
  });

  // 2.3 Units (ໜ່ວຍງານ)
  const unitUX = await prisma.unit.create({
    data: {
      id: 1040,
      code: '2130201',
      name: 'ໜ່ວຍງານວິເຄາະລະບົບ-ອອກແບບ UX/UI',
      division_id: divSoft.id,
    },
  });
  const unitDev = await prisma.unit.create({
    data: {
      id: 1041,
      code: '2130202',
      name: 'ໜ່ວຍງານພັດທະນາລະບົບ',
      division_id: divSoft.id,
    },
  });

  // 2.4 Positions (ຕຳແໜ່ງບໍລິຫານ/ວິຊາການ)
  const posMember = await prisma.position.create({
    data: { id: 97, code: '84', name: 'ສະມາຊິກ' },
  });
  const posAdmin = await prisma.position.create({
    data: { id: 99, code: '99', name: 'System Admin' },
  });

  // 2.5 Position Groups & Codes (ກຸ່ມຕຳແໜ່ງ)
  const groupG = await prisma.positionGroup.create({
    data: { id: 32, name: 'G' },
  });
  const codeMember = await prisma.positionCode.create({
    data: { id: 84, name: 'Member', group_id: groupG.id },
  });

  console.log('✅ Organization structure created');

  // ========== 3. CREATE EMPLOYEES (ຂໍ້ມູນພະນັກງານ) ==========
  console.log('Creating employees...');
  const defaultPassword = await bcrypt.hash('EDL@123456', 10);

  // 3.1 Admin User
  const admin = await prisma.employee.create({
    data: {
      employee_code: 'ADM001',
      first_name_la: 'Admin',
      last_name_la: 'User',
      email: 'admin@company.com',
      password: defaultPassword,
      gender: Gender.MALE,
      role: Role.ADMIN,
      pos_code_id: codeMember.id,

      // Direct Affiliation (ສັງກັດຫຼັກ)
      department_id: deptAdmin.id,
      position_id: posAdmin.id,

      // Office Details (ຖ້າຍັງຕ້ອງການເກັບໄວ້)
      office: {
        create: {
          department_id: deptAdmin.id,
          pos_id: posAdmin.id,
        },
      },
    },
  });
  console.log(`✅ Admin created: ${admin.employee_code}`);

  // 3.2 Employee (Sonexay - ອີງຕາມ JSON ຕົວຢ່າງ)
  // ສັງກັດ: ຝ່າຍ IT -> ພະແນກ Software -> ໜ່ວຍງານ UX/UI
  const emp1 = await prisma.employee.create({
    data: {
      emp_id_ref: 5658,
      employee_code: '44481',
      first_name_la: 'ສອນວິໄຊ',
      last_name_la: 'ບັນດາສັກ',
      email: 'sonexay@example.com',
      phone: '91461063',
      password: defaultPassword,
      gender: Gender.MALE,
      role: Role.EMPLOYEE,
      pos_code_id: codeMember.id,

      // Direct Affiliation (ເພີ່ມຂໍ້ມູນສັງກັດຫຼັກເຂົ້າ Employee ໂດຍກົງ)
      department_id: deptIT.id,
      division_id: divSoft.id,
      unit_id: unitUX.id,
      position_id: posMember.id,

      // Office (ສັງກັດທາງການ - ເກັບໄວ້ຄືເກົ່າສຳລັບຂໍ້ມູນເລິກ)
      office: {
        create: {
          department_id: deptIT.id,
          division_id: divSoft.id,
          unit_id: unitUX.id,
          pos_id: posMember.id,
          revolution_date: new Date('2024-10-01'),
          state_date: new Date('2024-10-01'),
          remark: 'ຂໍ້ມູນຕົວຢ່າງຈາກ JSON',
        },
      },

      // PlaceOffice (ບ່ອນປະຈຳການ)
      placeOffice: {
        create: {
          department_id: deptIT.id,
          division_id: divSoft.id,
          unit_id: unitUX.id,
          pos_id: posMember.id,
        },
      },
    },
  });
  console.log(`✅ Employee created: ${emp1.first_name_la}`);

  // 3.3 Employee (Developer - ສັງກັດ ໜ່ວຍງານ Dev)
  const emp2 = await prisma.employee.create({
    data: {
      employee_code: 'EMP002',
      first_name_la: 'ນາງ ມະນີ',
      last_name_la: 'ວົງສາ',
      email: 'manee@example.com',
      password: defaultPassword,
      gender: Gender.FEMALE,
      role: Role.EMPLOYEE,

      // Direct Affiliation
      department_id: deptIT.id,
      division_id: divSoft.id,
      unit_id: unitDev.id,
      position_id: posMember.id,

      office: {
        create: {
          department_id: deptIT.id,
          division_id: divSoft.id,
          unit_id: unitDev.id,
          pos_id: posMember.id,
        },
      },
    },
  });

  // ========== 4. TRAINING DATA (ຂໍ້ມູນການຝຶກອົບຮົມ) ==========
  console.log('Creating training data...');

  const categories = await Promise.all([
    prisma.trainingCategory.create({ data: { name: 'ທັກສະທາງເຕັກນິກ' } }),
    prisma.trainingCategory.create({
      data: { name: 'ຄວາມເປັນຜູ້ນຳ ແລະ ການບໍລິຫານ' },
    }),
  ]);

  // Course 1: Online
  const course1 = await prisma.course.create({
    data: {
      title: 'ການພັດທະນາ Web ດ້ວຍ React & TypeScript',
      description:
        'ຮຽນຮູ້ການຂຽນ Web Application ແບບທັນສະໄໝ ແລະ ປອດໄພດ້ວຍ Type Safety',
      category_id: categories[0].id,
      start_date: new Date('2026-03-15'),
      end_date: new Date('2026-03-19'),
      format: TrainingFormat.ONLINE,
      location: 'https://zoom.us/j/123456789',
      budget: 1500.0,
      status: 'SCHEDULED',
    },
  });

  // Course 2: Onsite
  const course2 = await prisma.course.create({
    data: {
      title: 'ພື້ນຖານການອອກແບບ UX/UI',
      description: 'ຫຼັກການອອກແບບປະສົບການຜູ້ໃຊ້ ສຳລັບນັກພັດທະນາລະບົບ',
      category_id: categories[0].id,
      start_date: new Date('2026-04-01'),
      end_date: new Date('2026-04-05'),
      format: TrainingFormat.ONSITE,
      location_type: LocationType.DOMESTIC,
      location: 'ຫ້ອງປະຊຸມ 3, ສຳນັກງານໃຫຍ່ EDL',
      budget: 5000.0,
      status: 'ACTIVE',
    },
  });

  // Materials
  await prisma.courseMaterial.create({
    data: {
      course_id: course1.id,
      type: MaterialType.URL,
      file_path_or_link: 'https://react.dev',
    },
  });

  // Enrollments
  // ສອນວິໄຊ ລົງທະບຽນຮຽນ UX/UI (Active)
  await prisma.enrollment.create({
    data: {
      employee_id: emp1.id,
      course_id: course2.id,
      status: 'IN_PROGRESS',
    },
  });

  // ມະນີ ລົງທະບຽນຮຽນ React (Scheduled)
  await prisma.enrollment.create({
    data: {
      employee_id: emp2.id,
      course_id: course1.id,
      status: 'ENROLLED',
    },
  });

  console.log('✅ Training data created');

  console.log('');
  console.log('🎉 Database seeding completed successfully!');
  console.log('📋 Login Credentials:');
  console.log(`   Admin: ADM001 / EDL@123456`);
  console.log(`   User:  44481 / EDL@123456`);
  console.log('');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
