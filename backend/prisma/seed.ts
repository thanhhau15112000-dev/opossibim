import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {
  BedStatus,
  BuildingGender,
  Gender,
  InvoiceStatus,
  MaintenancePriority,
  MaintenanceStatus,
  NotificationType,
  PrismaClient,
  RegistrationStatus,
  RoomStatus,
  RoomType,
  StayStatus,
  StudentStatus,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Opossibim KTX sample data...');

  const defaultPasswordHash = await bcrypt.hash('Opossibim@123', 10);

  // 1. Seed Users (ADMIN, TECHNICIAN, STUDENTs)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@ktx.opossibim.edu.vn' },
    update: {},
    create: {
      email: 'admin@ktx.opossibim.edu.vn',
      passwordHash: defaultPasswordHash,
      fullName: 'Nguyễn Minh Quản',
      phone: '0901000001',
      role: UserRole.ADMIN,
    },
  });

  const techUser = await prisma.user.upsert({
    where: { email: 'kythuat@ktx.opossibim.edu.vn' },
    update: {},
    create: {
      email: 'kythuat@ktx.opossibim.edu.vn',
      passwordHash: defaultPasswordHash,
      fullName: 'Trần Văn Kỹ Thuật',
      phone: '0901000002',
      role: UserRole.TECHNICIAN,
    },
  });

  const studentAccounts = [
    {
      email: 'sv01@ktx.opossibim.edu.vn',
      fullName: 'Lê Hoàng Nam',
      phone: '0912345001',
      studentCode: 'SV2026001',
      gender: Gender.MALE,
      faculty: 'Công nghệ thông tin',
      className: 'CNTT-K21A',
      hometown: 'Đà Nẵng',
    },
    {
      email: 'sv02@ktx.opossibim.edu.vn',
      fullName: 'Phạm Thị Thu Hà',
      phone: '0912345002',
      studentCode: 'SV2026002',
      gender: Gender.FEMALE,
      faculty: 'Kinh tế số',
      className: 'KTS-K21B',
      hometown: 'Huế',
    },
    {
      email: 'sv03@ktx.opossibim.edu.vn',
      fullName: 'Đỗ Quang Huy',
      phone: '0912345003',
      studentCode: 'SV2026003',
      gender: Gender.MALE,
      faculty: 'Kỹ thuật phần mềm',
      className: 'KTPM-K22A',
      hometown: 'Quảng Nam',
    },
  ];

  const createdStudents: Array<{ userId: string; studentId: string; studentCode: string }> = [];

  for (const acc of studentAccounts) {
    const user = await prisma.user.upsert({
      where: { email: acc.email },
      update: {},
      create: {
        email: acc.email,
        passwordHash: defaultPasswordHash,
        fullName: acc.fullName,
        phone: acc.phone,
        role: UserRole.STUDENT,
      },
    });

    const student = await prisma.student.upsert({
      where: { studentCode: acc.studentCode },
      update: {},
      create: {
        userId: user.id,
        studentCode: acc.studentCode,
        gender: acc.gender,
        faculty: acc.faculty,
        className: acc.className,
        hometown: acc.hometown,
        status: StudentStatus.ACTIVE,
      },
    });

    createdStudents.push({
      userId: user.id,
      studentId: student.id,
      studentCode: student.studentCode,
    });
  }

  // 2. Seed Buildings
  const buildingA = await prisma.building.upsert({
    where: { code: 'A' },
    update: {},
    create: {
      code: 'A',
      name: 'Tòa nhà A (Nam)',
      genderType: BuildingGender.MALE,
      totalFloors: 5,
      description: 'Khu nội trú nam, gần nhà ăn và sân thể thao',
    },
  });

  const buildingB = await prisma.building.upsert({
    where: { code: 'B' },
    update: {},
    create: {
      code: 'B',
      name: 'Tòa nhà B (Nữ)',
      genderType: BuildingGender.FEMALE,
      totalFloors: 5,
      description: 'Khu nội trú nữ, có khu tự học tầng trệt',
    },
  });

  // 3. Seed Rooms & Beds
  const roomA101 = await prisma.room.upsert({
    where: { buildingId_roomCode: { buildingId: buildingA.id, roomCode: 'A101' } },
    update: {},
    create: {
      buildingId: buildingA.id,
      roomCode: 'A101',
      floor: 1,
      roomType: RoomType.STANDARD_4,
      capacity: 4,
      monthlyPrice: 800000,
      status: RoomStatus.AVAILABLE,
    },
  });

  const roomB201 = await prisma.room.upsert({
    where: { buildingId_roomCode: { buildingId: buildingB.id, roomCode: 'B201' } },
    update: {},
    create: {
      buildingId: buildingB.id,
      roomCode: 'B201',
      floor: 2,
      roomType: RoomType.STANDARD_4,
      capacity: 4,
      monthlyPrice: 850000,
      status: RoomStatus.AVAILABLE,
    },
  });

  const createBedsForRoom = async (roomId: string, count: number) => {
    const beds = [];
    for (let i = 1; i <= count; i++) {
      const bedCode = `G${i}`;
      const bed = await prisma.bed.upsert({
        where: { roomId_bedCode: { roomId, bedCode } },
        update: {},
        create: {
          roomId,
          bedCode,
          status: i === count && roomId === roomA101.id ? BedStatus.MAINTENANCE : BedStatus.AVAILABLE,
          notes: i === count && roomId === roomA101.id ? 'Đang gia cố khung giường' : null,
        },
      });
      beds.push(bed);
    }
    return beds;
  };

  const bedsA101 = await createBedsForRoom(roomA101.id, 4);
  const bedsB201 = await createBedsForRoom(roomB201.id, 4);

  const [sv1, sv2, sv3] = createdStudents;

  // 4. Seed Registrations & Active Stays (idempotent check)
  const existingStaySv1 = await prisma.stay.findFirst({
    where: { studentId: sv1.studentId, status: StayStatus.ACTIVE },
  });

  let staySv1 = existingStaySv1;
  if (!staySv1) {
    const regSv1 = await prisma.registration.create({
      data: {
        studentId: sv1.studentId,
        buildingId: buildingA.id,
        desiredRoomType: RoomType.STANDARD_4,
        semester: 'HK1-2026-2027',
        status: RegistrationStatus.APPROVED,
        reviewedById: adminUser.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.bed.update({
      where: { id: bedsA101[0].id },
      data: { status: BedStatus.OCCUPIED },
    });

    staySv1 = await prisma.stay.create({
      data: {
        studentId: sv1.studentId,
        roomId: roomA101.id,
        bedId: bedsA101[0].id,
        registrationId: regSv1.id,
        status: StayStatus.ACTIVE,
      },
    });
  }

  const existingStaySv2 = await prisma.stay.findFirst({
    where: { studentId: sv2.studentId, status: StayStatus.ACTIVE },
  });

  if (!existingStaySv2) {
    const regSv2 = await prisma.registration.create({
      data: {
        studentId: sv2.studentId,
        buildingId: buildingB.id,
        desiredRoomType: RoomType.STANDARD_4,
        semester: 'HK1-2026-2027',
        status: RegistrationStatus.APPROVED,
        reviewedById: adminUser.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.bed.update({
      where: { id: bedsB201[0].id },
      data: { status: BedStatus.OCCUPIED },
    });

    await prisma.stay.create({
      data: {
        studentId: sv2.studentId,
        roomId: roomB201.id,
        bedId: bedsB201[0].id,
        registrationId: regSv2.id,
        status: StayStatus.ACTIVE,
      },
    });
  }

  // Pending registration for SV3
  const existingRegSv3 = await prisma.registration.findFirst({
    where: { studentId: sv3.studentId, status: RegistrationStatus.PENDING },
  });
  if (!existingRegSv3) {
    await prisma.registration.create({
      data: {
        studentId: sv3.studentId,
        buildingId: buildingA.id,
        desiredRoomType: RoomType.STANDARD_4,
        semester: 'HK1-2026-2027',
        note: 'Xin xếp phòng tầng thấp',
        status: RegistrationStatus.PENDING,
      },
    });
  }

  // 5. Seed Invoice for SV1
  await prisma.invoice.upsert({
    where: { invoiceCode: 'HD-202612-0001' },
    update: {},
    create: {
      invoiceCode: 'HD-202612-0001',
      stayId: staySv1.id,
      studentId: sv1.studentId,
      billingPeriod: '2026-12',
      roomFee: 800000,
      electricOld: 120,
      electricNew: 150,
      electricUnitPrice: 3500,
      waterOld: 40,
      waterNew: 45,
      waterUnitPrice: 15000,
      electricFee: 105000,
      waterFee: 75000,
      totalAmount: 980000,
      paidAmount: 500000,
      status: InvoiceStatus.PARTIAL,
      dueDate: new Date('2026-12-25T23:59:59.000Z'),
      note: 'Đã thu đợt 1 tiền mặt tại văn phòng KTX',
    },
  });

  // 6. Seed Maintenance Request
  const existingMaint = await prisma.maintenanceRequest.findFirst({
    where: { roomId: roomA101.id, title: 'Đèn tuýp khu học tập nhấp nháy' },
  });
  if (!existingMaint) {
    await prisma.maintenanceRequest.create({
      data: {
        roomId: roomA101.id,
        reporterId: sv1.userId,
        assignedTechnicianId: techUser.id,
        title: 'Đèn tuýp khu học tập nhấp nháy',
        equipment: 'Đèn LED 1m2',
        description: 'Bóng đèn phía bàn học giường G1 nhấp nháy liên tục từ tối qua.',
        priority: MaintenancePriority.MEDIUM,
        status: MaintenanceStatus.ASSIGNED,
        assignedAt: new Date(),
      },
    });
  }

  // 7. Seed Notifications
  const existingNotifCount = await prisma.notification.count({
    where: { userId: sv1.userId },
  });
  if (existingNotifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: sv1.userId,
          type: NotificationType.REGISTRATION,
          title: 'Đơn đăng ký nội trú đã được duyệt',
          message: 'Bạn đã được xếp vào phòng A101 - giường G1 (Tòa nhà A).',
        },
        {
          userId: sv1.userId,
          type: NotificationType.INVOICE,
          title: 'Phát hành hóa đơn kỳ 2026-12',
          message: 'Hóa đơn HD-202612-0001 (tổng 980.000đ) đã được phát hành. Hạn đóng: 25/12/2026.',
        },
        {
          userId: techUser.id,
          type: NotificationType.MAINTENANCE,
          title: 'Phân công xử lý sự cố phòng A101',
          message: 'Ban quản lý đã phân công bạn xử lý sự cố: Đèn tuýp khu học tập nhấp nháy.',
        },
      ],
    });
  }

  console.log('✅ Seed completed!');
  console.log('   Demo accounts (password: Opossibim@123):');
  console.log('   - ADMIN     : admin@ktx.opossibim.edu.vn');
  console.log('   - TECHNICIAN: kythuat@ktx.opossibim.edu.vn');
  console.log('   - STUDENT   : sv01@ktx.opossibim.edu.vn / sv02@ktx.opossibim.edu.vn / sv03@ktx.opossibim.edu.vn');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
