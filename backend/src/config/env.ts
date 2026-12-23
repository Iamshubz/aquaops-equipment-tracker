import 'dotenv/config';
import { z } from 'zod';

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    JWT_TTL_SECONDS: z.coerce
      .number()
      .int()
      .min(60)
      .max(60 * 60 * 24 * 30)
      .default(28800),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
    CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
    ALLOW_DEMO_SEED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    DEMO_USER_NAME: z.string().trim().min(1).max(120).optional(),
    DEMO_USER_EMAIL: z.string().email().optional(),
    DEMO_USER_PASSWORD: z.string().min(8).optional(),
    DEMO_USER_NAME_2: z.string().trim().min(1).max(120).optional(),
    DEMO_USER_EMAIL_2: z.string().email().optional(),
    DEMO_USER_PASSWORD_2: z.string().min(8).optional(),
  })
  .superRefine((configuration, context) => {
    for (const [email, password, emailPath, passwordPath] of [
      [
        configuration.DEMO_USER_EMAIL,
        configuration.DEMO_USER_PASSWORD,
        'DEMO_USER_EMAIL',
        'DEMO_USER_PASSWORD',
      ],
      [
        configuration.DEMO_USER_EMAIL_2,
        configuration.DEMO_USER_PASSWORD_2,
        'DEMO_USER_EMAIL_2',
        'DEMO_USER_PASSWORD_2',
      ],
    ] as const) {
      if (Boolean(email) !== Boolean(password)) {
        context.addIssue({
          code: 'custom',
          path: [email ? passwordPath : emailPath],
          message: 'Demo user email and password must be configured together.',
        });
      }
    }
  });

export const env = environmentSchema.parse(process.env);
