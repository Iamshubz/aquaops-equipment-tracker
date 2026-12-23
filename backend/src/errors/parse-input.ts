import { ZodError, type z } from 'zod';
import { AppError } from './app-error.js';

export function parseInput<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
): z.infer<TSchema> {
  try {
    return schema.parse(input);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Request validation failed.',
        error.issues,
      );
    }
    throw error;
  }
}
