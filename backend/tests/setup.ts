import 'dotenv/config';
import { afterAll, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is required; tests never use DATABASE_URL.',
  );
}

const databaseName = new URL(testDatabaseUrl).pathname.replace(/^\//, '');
if (!databaseName.endsWith('_test')) {
  throw new Error(
    'TEST_DATABASE_URL must point to a database whose name ends in _test.',
  );
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET ??=
  'unit-test-only-secret-which-is-at-least-32-characters';
process.env.BCRYPT_ROUNDS ??= '10';

export const testPrisma = new PrismaClient({ datasourceUrl: testDatabaseUrl });

beforeEach(async () => {
  await testPrisma.equipmentEvent.deleteMany();
  await testPrisma.equipment.deleteMany();
  await testPrisma.session.deleteMany();
  await testPrisma.user.deleteMany();
  await testPrisma.$executeRawUnsafe(
    `SELECT setval('equipment_code_seq', 1, false);`,
  );
});

afterAll(async () => {
  await testPrisma.$disconnect();
});
