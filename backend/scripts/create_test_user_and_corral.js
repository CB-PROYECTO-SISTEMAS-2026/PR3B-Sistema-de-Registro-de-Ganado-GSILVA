const { PrismaClient } = require('../dist/generated/prisma/client');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env' });

(async () => {
  const prisma = new PrismaClient();
  try {
    const email = 'test-worker@example.com';
    const raw = 'Password123!';
    const hashed = await bcrypt.hash(raw, 10);

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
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
      await prisma.user.update({ where: { email }, data: { role: 'WORKER', password: hashed, status: 'ACTIVE', updateDate: new Date() } });
      console.log('Updated user', user.id);
      user = await prisma.user.findUnique({ where: { email } });
    }

    const corral = await prisma.corral.create({
      data: {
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
