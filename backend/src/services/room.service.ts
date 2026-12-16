import { RoomStatus, RoomType } from '@prisma/client';
import { roomModel } from '../models/room.model.js';
import { AppError } from '../utils/appError.js';

export interface CreateRoomInput {
  buildingCode: string;
  roomCode: string;
  floor: number;
  roomType: RoomType;
  capacity: number;
  monthlyPrice: number;
}

export const roomService = {
  async listRooms(filters?: { buildingId?: string; status?: RoomStatus }) {
    const rooms = await roomModel.findAll(filters);
    return rooms.map((room) => {
      const occupiedBeds = room.beds.filter((b) => b.status === 'OCCUPIED').length;
      const availableBeds = room.beds.filter((b) => b.status === 'AVAILABLE').length;
      const maintenanceBeds = room.beds.filter((b) => b.status === 'MAINTENANCE').length;

      return {
        id: room.id,
        buildingId: room.buildingId,
        buildingCode: room.building.code,
        buildingName: room.building.name,
        roomCode: room.roomCode,
        floor: room.floor,
        roomType: room.roomType,
        capacity: room.capacity,
        monthlyPrice: Number(room.monthlyPrice),
        status: room.status,
        occupiedBeds,
        availableBeds,
        maintenanceBeds,
        beds: room.beds.map((bed) => ({
          id: bed.id,
          bedCode: bed.bedCode,
          status: bed.status,
          notes: bed.notes,
        })),
        occupants: room.stays.map((stay) => ({
          stayId: stay.id,
          studentId: stay.studentId,
          studentCode: stay.student.studentCode,
          fullName: stay.student.user.fullName,
          bedCode: stay.bed.bedCode,
        })),
      };
    });
  },

  async createRoom(input: CreateRoomInput) {
    const building = await roomModel.findBuildingByCodeOrName(input.buildingCode);
    if (!building) {
      throw AppError.notFound(`Không tìm thấy tòa nhà "${input.buildingCode}"`);
    }

    return roomModel.createRoomWithBeds({
      buildingId: building.id,
      roomCode: input.roomCode,
      floor: input.floor,
      roomType: input.roomType,
      capacity: input.capacity,
      monthlyPrice: input.monthlyPrice,
    });
  },
};
