import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const targetEmail = 'shubham.k@aquaops.local';
const resetPassword = process.env.RESET_PASSWORD;

if (!resetPassword || resetPassword.length < 8) {
  throw new Error('RESET_PASSWORD must contain at least 8 characters.');
}

const bcryptRounds = Number(process.env.BCRYPT_ROUNDS ?? '12');
if (!Number.isInteger(bcryptRounds) || bcryptRounds < 10 || bcryptRounds > 15) {
  throw new Error('BCRYPT_ROUNDS must be an integer from 10 through 15.');
}

const database = new PrismaClient();

async function main(): Promise<void> {
  const existing = await database.user.findUnique({
    where: { email: targetEmail },
    select: { id: true, role: true },
  });

  const passwordHash = await bcrypt.hash(resetPassword, bcryptRounds);

  let targetId: string;
  if (existing) {
    if (existing.role !== 'ADMIN') {
      throw new Error('The target account is not an ADMIN.');
    }

    await database.user.update({
      where: { id: existing.id },
      data: { passwordHash },
    });
    targetId = existing.id;
  } else {
    const created = await database.user.create({
      data: {
        name: process.env.DEMO_USER_NAME ?? 'Shubham K',
        email: targetEmail,
        passwordHash,
        role: 'ADMIN',
      },
      select: { id: true },
    });
    targetId = created.id;
  }

  const revoked = await database.session.updateMany({
    where: { userId: targetId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const verifiedUser = await database.user.findUnique({
    where: { id: targetId },
    select: { id: true, email: true, role: true, passwordHash: true },
  });
  if (!verifiedUser || verifiedUser.email !== targetEmail) {
    throw new Error('Password reset target could not be verified.');
  }
  if (verifiedUser.role !== 'ADMIN') {
    throw new Error('Verified account is not an ADMIN.');
  }

  const passwordMatches = await bcrypt.compare(
    resetPassword,
    verifiedUser.passwordHash,
  );
  if (!passwordMatches) {
    throw new Error('Password verification failed.');
  }

  console.log(
    JSON.stringify({
      succeeded: true,
      account: targetEmail,
      role: verifiedUser.role,
      sessionsRevoked: revoked.count,
    }),
  );
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Reset failed.';
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await database.$disconnect();
  });
