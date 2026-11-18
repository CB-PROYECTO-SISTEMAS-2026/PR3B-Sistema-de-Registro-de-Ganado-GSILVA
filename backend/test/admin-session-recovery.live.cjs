// Read-only permission and refresh checks; does not create users.
require('dotenv/config');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { apiFetch, registerSessionRecovery } = require('../../frontend/src/lib/api/client.ts');

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    const { rows: owners } = await pool.query(`SELECT id, email FROM "User" WHERE role='OWNER' AND status='ACTIVE' ORDER BY "registerDate" DESC LIMIT 1`);
    assert.ok(owners.length);
    const owner = owners[0];
    const sign = (user, type, expiresIn) => jwt.sign({ sub: user.id, email: user.email, type }, process.env.JWT_SECRET, { expiresIn });
    let recoveries = 0;
    const unregister = registerSessionRecovery(async () => {
      recoveries++;
      const response = await fetch('http://localhost:3000/auth/refresh', { method: 'POST', headers: { Cookie: `refreshToken=${sign(owner, 'refresh', '5m')}` } });
      assert.equal(response.status, 200);
      const session = await response.json();
      assert.equal(session.user.role, 'OWNER');
      return session.accessToken;
    });
    try {
      const expired = sign(owner, 'access', -1);
      assert.ok(Array.isArray(await apiFetch('/users', { token: expired })));
      assert.equal(recoveries, 1);
      console.log('PASS expired admin access -> real refresh -> users GET 200');
      // Invalid input proves the owner passed authentication/authorization, but
      // stops at validation so no real user is created.
      await assert.rejects(apiFetch('/users', { method: 'POST', token: expired, body: { role: 'PARTNER', email: 'invalid' } }), (error) => error.status === 400);
      assert.equal(recoveries, 2);
      console.log('PASS admin POST users is authorized after refresh (400 invalid test input, no user written)');
      const { rows: partners } = await pool.query(`SELECT id, email FROM "User" WHERE role='PARTNER' AND status='ACTIVE' LIMIT 1`);
      if (partners.length) {
        await assert.rejects(apiFetch('/users', { method: 'POST', token: sign(partners[0], 'access', '5m'), body: {} }), (error) => error.status === 403);
        assert.equal(recoveries, 2);
        console.log('PASS Socio POST users remains forbidden and does not invoke recovery');
      }
    } finally { unregister(); }
  } finally { await pool.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
