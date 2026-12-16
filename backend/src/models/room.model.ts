import { BedStatus, RoomStatus, RoomType } from '@prisma/client';
import { prisma } from '../config/prisma.js';

export const roomWithDetailsInclude = {
  building: true,
  beds: {
    orderBy: { bedCode: 'asc' as const },
  },
  stays: {
    where: { status: 'ACTIVE' as const },
    include: {
      student: {
        include: {
          user: {
            select: { fullName: true },
          },
        },
      },
      bed: true,
    },
  },
};

export const roomModel = {
  findAll(filters?: { buildingId?: string; status?: RoomStatus }) {
    return prisma.room.findMany({
      where: {
        ...(filters?.buildingId ? { buildingId: filters.buildingId } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
      },
      include: roomWithDetailsInclude,
      orderBy: [{ building: { code: 'asc' } }, { roomCode: 'asc' }],
    });
  },

  findById(id: string) {
    return prisma.room.findUnique({
      where: { id },
      include: roomWithDetailsInclude,
    });
  },

  findBuildingByCodeOrName(buildingInput: string) {
    const clean = buildingInput.trim();
    return prisma.building.findFirst({
      where: {
        OR: [
          { code: { equals: clean, mode: 'insensitive' } },
          { name: { contains: clean, mode: 'insensitive' } },
        ],
      },
    });
  },

  createRoomWithBeds(input: {
    buildingId: string;
    roomCode: string;
    floor: number;
    roomType: RoomType;
    capacity: number;
    monthlyPrice: number;
  }) {
    return prisma.$transaction(async (tx) => {
      const room = await tx.room.create({
        data: {
          buildingId: input.buildingId,
          roomCode: input.roomCode.trim(),
          floor: input.floor,
          roomType: input.roomType,
          capacity: input.capacity,
          monthlyPrice: input.monthlyPrice,
          status: RoomStatus.AVAILABLE,
          beds: {
            create: Array.from({ length: input.capacity }).map((_, idx) => ({
              bedCode: `G${idx + 1}`,
              status: BedStatus.AVAILABLE,
            })),
          },
        },
        include: roomWithDetailsInclude,
      });

      return room;
    });
  },
};
