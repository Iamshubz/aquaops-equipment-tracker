import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../errors/app-error.js';
import type {
  EquipmentEventMessage,
  EquipmentEventPayload,
  EquipmentEventType,
  EquipmentListResponse,
  EquipmentRecord,
  EquipmentStatus,
  EquipmentSummaryCounts,
  EquipmentUserSummary,
} from './equipment.types.js';
import type {
  CreateEquipmentInput,
  EquipmentQueryInput,
  UpdateEquipmentInput,
} from './equipment.schemas.js';

export type EquipmentPublisher = (event: EquipmentEventMessage) => void;

const equipmentInclude = {
  updatedBy: { select: { id: true, name: true } },
} satisfies Prisma.EquipmentInclude;

type EquipmentRowWithUser = Prisma.EquipmentGetPayload<{
  include: typeof equipmentInclude;
}>;

const TYPE_CODE_PREFIXES: Record<string, string> = {
  'underwater vehicle': 'ROV',
  rov: 'ROV',
  camera: 'CAM',
  sonar: 'SNR',
  'power system': 'BAT',
  battery: 'BAT',
  propulsion: 'THR',
  thruster: 'THR',
  sensor: 'DPT',
  controller: 'CTL',
  lighting: 'LED',
  light: 'LED',
  'tether system': 'TMS',
  tether: 'TMS',
  communication: 'COM',
  navigation: 'NAV',
};

function getCodePrefix(type: string): string {
  const normalized = type.trim().toLowerCase();
  if (TYPE_CODE_PREFIXES[normalized]) {
    return TYPE_CODE_PREFIXES[normalized];
  }
  for (const [keyword, prefix] of Object.entries(TYPE_CODE_PREFIXES)) {
    if (normalized.includes(keyword)) {
      return prefix;
    }
  }
  const letters = normalized.replace(/[^a-z]/g, '').toUpperCase();
  return letters.length >= 3 ? letters.slice(0, 3) : 'EQP';
}

function serializeEquipment(row: EquipmentRowWithUser): EquipmentRecord {
  return {
    id: row.id,
    equipmentCode: row.equipmentCode,
    name: row.name,
    type: row.type,
    status: row.status,
    updatedById: row.updatedById,
    updatedBy: row.updatedBy
      ? { id: row.updatedBy.id, name: row.updatedBy.name }
      : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapEvent(event: {
  id: bigint;
  type: string;
  equipmentId: string;
  createdAt: Date;
  payload: Prisma.JsonValue;
}): EquipmentEventMessage {
  return {
    id: event.id.toString(),
    type: event.type as EquipmentEventType,
    equipmentId: event.equipmentId,
    occurredAt: event.createdAt.toISOString(),
    payload: event.payload as EquipmentEventPayload,
  };
}

async function generateEquipmentCode(
  transaction: Prisma.TransactionClient,
  type: string,
): Promise<string> {
  const rows = await transaction.$queryRaw<Array<{ next_val: bigint }>>`
    SELECT nextval('equipment_code_seq') AS next_val
  `;
  const seq = rows[0]?.next_val ?? 1n;
  const padded = seq.toString().padStart(3, '0');
  return `${getCodePrefix(type)}-${padded}`;
}

export async function readEvents(
  database: PrismaClient,
  after: bigint,
  limit: number,
): Promise<EquipmentEventMessage[]> {
  const events = await database.equipmentEvent.findMany({
    where: { id: { gt: after } },
    orderBy: { id: 'asc' },
    take: limit,
  });
  return events.map(mapEvent);
}

export function createEquipmentService(
  database: PrismaClient,
  publish: EquipmentPublisher,
) {
  function publishAfterCommit(event: EquipmentEventMessage): void {
    try {
      publish(event);
    } catch (error) {
      console.error(
        'Equipment event publish failed; event remains available for replay.',
        error,
      );
    }
  }

  return {
    async list(input: EquipmentQueryInput): Promise<EquipmentListResponse> {
      const where: Prisma.EquipmentWhereInput = {};
      if (input.status) where.status = input.status;
      if (input.type) {
        where.type = { equals: input.type, mode: 'insensitive' };
      }
      if (input.q) {
        where.OR = [
          { name: { contains: input.q, mode: 'insensitive' } },
          { equipmentCode: { contains: input.q, mode: 'insensitive' } },
          { type: { contains: input.q, mode: 'insensitive' } },
        ];
      }

      const orderBy: Prisma.EquipmentOrderByWithRelationInput[] = [
        { [input.sortBy]: input.sortDir },
        { id: 'asc' },
      ];

      const [rows, total, groupedCounts, distinctTypes, latestEvent] =
        await Promise.all([
          database.equipment.findMany({
            where,
            include: equipmentInclude,
            orderBy,
            skip: (input.page - 1) * input.limit,
            take: input.limit,
          }),
          database.equipment.count({ where }),
          database.equipment.groupBy({
            by: ['status'],
            _count: { _all: true },
          }),
          database.equipment.findMany({
            distinct: ['type'],
            select: { type: true },
            orderBy: { type: 'asc' },
          }),
          database.equipmentEvent.findFirst({
            orderBy: { id: 'desc' },
            select: { id: true },
          }),
        ]);

      const summary: EquipmentSummaryCounts = {
        total: 0,
        available: 0,
        inUse: 0,
        maintenance: 0,
      };
      for (const entry of groupedCounts) {
        const count = entry._count._all;
        summary.total += count;
        if (entry.status === 'AVAILABLE') summary.available = count;
        if (entry.status === 'IN_USE') summary.inUse = count;
        if (entry.status === 'MAINTENANCE') summary.maintenance = count;
      }

      return {
        data: rows.map(serializeEquipment),
        page: input.page,
        limit: input.limit,
        total,
        summary,
        types: distinctTypes.map((entry) => entry.type),
        latestEventId: latestEvent?.id.toString() ?? '0',
      };
    },

    async get(id: string): Promise<EquipmentRecord> {
      const row = await database.equipment.findUnique({
        where: { id },
        include: equipmentInclude,
      });
      if (!row) {
        throw new AppError(
          404,
          'EQUIPMENT_NOT_FOUND',
          'Equipment record was not found.',
        );
      }
      return serializeEquipment(row);
    },

    async create(
      input: CreateEquipmentInput,
      actor: EquipmentUserSummary,
    ): Promise<EquipmentRecord> {
      const result = await database.$transaction(async (transaction) => {
        const equipmentCode = await generateEquipmentCode(
          transaction,
          input.type,
        );
        const row = await transaction.equipment.create({
          data: {
            equipmentCode,
            name: input.name,
            type: input.type,
            status: input.status,
            updatedById: actor.id,
          },
          include: equipmentInclude,
        });
        const equipment = serializeEquipment(row);
        const event = await transaction.equipmentEvent.create({
          data: {
            type: 'equipment:created',
            equipmentId: row.id,
            payload: {
              equipment: equipment as unknown as Prisma.InputJsonObject,
              actor: actor as unknown as Prisma.InputJsonObject,
            },
          },
        });
        return { equipment, event };
      });
      publishAfterCommit(mapEvent(result.event));
      return result.equipment;
    },

    async update(
      id: string,
      input: UpdateEquipmentInput,
      actor: EquipmentUserSummary,
    ): Promise<EquipmentRecord> {
      const result = await database.$transaction(async (transaction) => {
        const existing = await transaction.equipment.findUnique({
          where: { id },
          include: equipmentInclude,
        });
        if (!existing) {
          throw new AppError(
            404,
            'EQUIPMENT_NOT_FOUND',
            'Equipment record was not found.',
          );
        }

        if (
          input.expectedUpdatedAt !== undefined &&
          existing.updatedAt.toISOString() !== input.expectedUpdatedAt
        ) {
          throw new AppError(
            409,
            'EQUIPMENT_CONFLICT',
            'This equipment was modified by another user. Review the latest values before saving.',
            { latest: serializeEquipment(existing) },
          );
        }

        const data: Prisma.EquipmentUpdateInput = {
          updatedBy: { connect: { id: actor.id } },
          ...(input.name === undefined ? {} : { name: input.name }),
          ...(input.type === undefined ? {} : { type: input.type }),
          ...(input.status === undefined ? {} : { status: input.status }),
        };

        const row = await transaction.equipment.update({
          where: { id },
          data,
          include: equipmentInclude,
        });
        const equipment = serializeEquipment(row);

        const metadataChanged =
          (input.name !== undefined && input.name !== existing.name) ||
          (input.type !== undefined && input.type !== existing.type);
        const eventType: EquipmentEventType =
          !metadataChanged && input.status !== undefined
            ? 'equipment:statusChanged'
            : 'equipment:updated';

        const event = await transaction.equipmentEvent.create({
          data: {
            type: eventType,
            equipmentId: row.id,
            payload: {
              equipment: equipment as unknown as Prisma.InputJsonObject,
              actor: actor as unknown as Prisma.InputJsonObject,
              previousStatus: existing.status,
            },
          },
        });
        return { equipment, event };
      });
      publishAfterCommit(mapEvent(result.event));
      return result.equipment;
    },

    async setStatus(
      id: string,
      status: EquipmentStatus,
      actor: EquipmentUserSummary,
    ): Promise<EquipmentRecord> {
      const result = await database.$transaction(async (transaction) => {
        const existing = await transaction.equipment.findUnique({
          where: { id },
        });
        if (!existing) {
          throw new AppError(
            404,
            'EQUIPMENT_NOT_FOUND',
            'Equipment record was not found.',
          );
        }

        const row = await transaction.equipment.update({
          where: { id },
          data: {
            status,
            updatedById: actor.id,
          },
          include: equipmentInclude,
        });
        const equipment = serializeEquipment(row);
        const event = await transaction.equipmentEvent.create({
          data: {
            type: 'equipment:statusChanged',
            equipmentId: row.id,
            payload: {
              equipment: equipment as unknown as Prisma.InputJsonObject,
              actor: actor as unknown as Prisma.InputJsonObject,
              previousStatus: existing.status,
            },
          },
        });
        return { equipment, event };
      });
      publishAfterCommit(mapEvent(result.event));
      return result.equipment;
    },

    async delete(id: string, actor: EquipmentUserSummary): Promise<void> {
      const event = await database.$transaction(async (transaction) => {
        const existing = await transaction.equipment.findUnique({
          where: { id },
          select: { id: true, equipmentCode: true, name: true },
        });
        if (!existing) {
          throw new AppError(
            404,
            'EQUIPMENT_NOT_FOUND',
            'Equipment record was not found.',
          );
        }
        await transaction.equipment.delete({ where: { id } });
        return transaction.equipmentEvent.create({
          data: {
            type: 'equipment:deleted',
            equipmentId: existing.id,
            payload: {
              id: existing.id,
              equipmentCode: existing.equipmentCode,
              name: existing.name,
              actor: actor as unknown as Prisma.InputJsonObject,
            },
          },
        });
      });
      publishAfterCommit(mapEvent(event));
    },
  };
}
