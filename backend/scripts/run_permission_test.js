require('dotenv').config({ path: '.env' });
(async () => {
  try {
    const { PrismaClient } = require('../dist/generated/prisma/client');
    const { PrismaPg } = require('@prisma/adapter-pg');
    const fetch = (await import('node-fetch')).default;

    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

    const email = 'test-worker@example.com';
    const password = 'Password123!';

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.error('Test user not found. Run create_worker_with_adapter.js first.');
      process.exit(1);
    }

    const corral = await prisma.corral.findFirst({ where: { userId: user.id } });
    if (!corral) {
      console.error('No corral found for test user.');
      process.exit(1);
    }

    const loginRes = await fetch('http://localhost:3000/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const loginBody = await loginRes.text();
    console.log('LOGIN STATUS', loginRes.status);
    console.log('LOGIN BODY', loginBody);

    if (loginRes.status !== 200) {
      process.exit(0);
    }

    const loginJson = JSON.parse(loginBody);
    const token = loginJson.accessToken;

    const patchRes = await fetch(`http://localhost:3000/corrales/${corral.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ nombre: 'edited by worker', capacidadMaxima: 20 }),
    });
    const patchBody = await patchRes.text();
    console.log('PATCH STATUS', patchRes.status);
    console.log('PATCH BODY', patchBody);

    const deleteRes = await fetch(`http://localhost:3000/corrales/${corral.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    const deleteBody = await deleteRes.text();
    console.log('DELETE STATUS', deleteRes.status);
    console.log('DELETE BODY', deleteBody);

    await prisma.$disconnect();
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();
