const { PrismaClient } = require('../dist/generated/prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env' });

(async () => {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });
  try {
    const email = 'test-worker@example.com';
    const raw = 'Password123!';
    const hashed = await bcrypt.hash(raw, 10);

    const crypto = require('crypto');
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      const id = crypto.randomUUID();
      user = await prisma.user.create({
        data: {
          id,
          firstName: 'Test',
          lastName: 'Worker',
          email,
          password: hashed,
          role: 'WORKER',
          status: 'ACTIVE',
          updateDate: new Date(),
          registerDate: new Date(),
        },
      });
      console.log('Created user', user.id);
    } else {
      user = await prisma.user.update({ where: { email }, data: { role: 'WORKER', password: hashed, status: 'ACTIVE', updateDate: new Date() } });
      console.log('Updated user', user.id);
    }

    // Ensure a corral exists for this user for testing
    const corralId = require('crypto').randomUUID();
    const corral = await prisma.corral.create({
      data: {
        id: corralId,
        nombre: 'test-corral-' + Date.now(),
        capacidadMaxima: 10,
        updatedAt: new Date(),
        userId: user.id,
      },
    });
    console.log('Created corral', corral.id);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
})();
