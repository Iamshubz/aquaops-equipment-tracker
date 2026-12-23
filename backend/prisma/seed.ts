import bcrypt from 'bcrypt';
import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';

const sampleEquipment = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    equipmentCode: 'ROV-001',
    name: 'Inspection ROV',
    type: 'Underwater Vehicle',
    status: 'IN_USE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    equipmentCode: 'CAM-002',
    name: 'Underwater Camera',
    type: 'Camera',
    status: 'AVAILABLE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    equipmentCode: 'SNR-003',
    name: 'Imaging Sonar',
    type: 'Sonar',
    status: 'MAINTENANCE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    equipmentCode: 'BAT-004',
    name: 'Battery Pack',
    type: 'Power System',
    status: 'AVAILABLE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    equipmentCode: 'THR-005',
    name: 'Vertical Thruster',
    type: 'Propulsion',
    status: 'IN_USE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    equipmentCode: 'DPT-006',
    name: 'Depth Sensor',
    type: 'Sensor',
    status: 'AVAILABLE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    equipmentCode: 'CTL-007',
    name: 'Surface Controller',
    type: 'Controller',
    status: 'AVAILABLE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    equipmentCode: 'SNR-008',
    name: 'Multibeam Echo Sounder',
    type: 'Sonar',
    status: 'IN_USE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    equipmentCode: 'LED-009',
    name: 'Underwater LED Light',
    type: 'Lighting',
    status: 'AVAILABLE' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000010',
    equipmentCode: 'TMS-010',
    name: 'Tether Management System',
    type: 'Tether System',
    status: 'MAINTENANCE' as const,
  },
];

async function seed(): Promise<void> {
  if (env.NODE_ENV === 'production' && !env.ALLOW_DEMO_SEED) {
    throw new Error(
      'Demo seed data is disabled in production. Set ALLOW_DEMO_SEED=true only for local demo environments.',
    );
  }
  if (!env.DEMO_USER_EMAIL || !env.DEMO_USER_PASSWORD) {
    throw new Error(
      'Set DEMO_USER_EMAIL and DEMO_USER_PASSWORD before seeding.',
    );
  }

  const demoAccounts = [
    {
      name: env.DEMO_USER_NAME ?? 'Sarah Klein',
      email: env.DEMO_USER_EMAIL,
      password: env.DEMO_USER_PASSWORD,
      role: 'ADMIN' as const,
    },
    ...(env.DEMO_USER_EMAIL_2 && env.DEMO_USER_PASSWORD_2
      ? [
          {
            name: env.DEMO_USER_NAME_2 ?? 'Marcus Chen',
            email: env.DEMO_USER_EMAIL_2,
            password: env.DEMO_USER_PASSWORD_2,
            role: 'USER' as const,
          },
        ]
      : []),
  ];

  const userIds: string[] = [];
  for (const account of demoAccounts) {
    const email = account.email.toLowerCase();
    const passwordHash = await bcrypt.hash(account.password, env.BCRYPT_ROUNDS);
    const user = await prisma.user.upsert({
      where: { email },
      update: { name: account.name, passwordHash, role: account.role },
      create: {
        name: account.name,
        email,
        passwordHash,
        role: account.role,
      },
    });
    userIds.push(user.id);
  }

  const primaryUserId = userIds[0] ?? null;
  const secondaryUserId = userIds[1] ?? primaryUserId;

  for (const [index, item] of sampleEquipment.entries()) {
    const updatedById = index % 2 === 0 ? primaryUserId : secondaryUserId;
    await prisma.equipment.upsert({
      where: { equipmentCode: item.equipmentCode },
      update: {},
      create: {
        ...item,
        updatedById,
      },
    });
  }

  // Ensure the equipment code sequence stays ahead of all seeded codes.
  await prisma.$executeRawUnsafe(`
    SELECT setval(
      'equipment_code_seq',
      GREATEST(
        (SELECT COALESCE(MAX(NULLIF(regexp_replace(equipment_code, '^.*-', ''), '')::int), 0) FROM equipment),
        10
      ),
      true
    );
  `);

  console.info(
    `Seeded ${demoAccounts.length} demo user(s) and ${sampleEquipment.length} marine equipment record(s).`,
  );
}

seed()
  .catch((error: unknown) => {
    console.error('Development seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
