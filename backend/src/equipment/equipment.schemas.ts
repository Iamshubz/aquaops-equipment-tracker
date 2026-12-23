import { z } from 'zod';

export const equipmentStatusSchema = z.enum([
  'AVAILABLE',
  'IN_USE',
  'MAINTENANCE',
]);

export const createEquipmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Equipment name is required.')
      .max(200, 'Equipment name must be 200 characters or fewer.'),
    type: z
      .string()
      .trim()
      .min(1, 'Equipment type is required.')
      .max(100, 'Equipment type must be 100 characters or fewer.'),
    status: equipmentStatusSchema.default('AVAILABLE'),
  })
  .strict();

export const updateEquipmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Equipment name cannot be empty.')
      .max(200, 'Equipment name must be 200 characters or fewer.')
      .optional(),
    type: z
      .string()
      .trim()
      .min(1, 'Equipment type cannot be empty.')
      .max(100, 'Equipment type must be 100 characters or fewer.')
      .optional(),
    status: equipmentStatusSchema.optional(),
    expectedUpdatedAt: z.string().datetime().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined ||
      value.type !== undefined ||
      value.status !== undefined,
    'At least one editable field (name, type, or status) must be provided.',
  );

export const updateEquipmentStatusSchema = z
  .object({ status: equipmentStatusSchema })
  .strict();

export const equipmentIdSchema = z.uuid('Equipment ID must be a valid UUID.');

export const equipmentQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    type: z.string().trim().min(1).max(100).optional(),
    status: equipmentStatusSchema.optional(),
    sortBy: z.enum(['updatedAt', 'name', 'equipmentCode']).default('updatedAt'),
    sortDir: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strip();

export const eventQuerySchema = z
  .object({
    after: z.string().regex(/^\d+$/).default('0'),
    limit: z.coerce.number().int().min(1).max(500).default(100),
  })
  .strip();

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type EquipmentQueryInput = z.infer<typeof equipmentQuerySchema>;
