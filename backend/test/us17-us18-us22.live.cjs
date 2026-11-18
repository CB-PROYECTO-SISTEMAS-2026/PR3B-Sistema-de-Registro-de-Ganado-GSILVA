// Read-only integration checks against the configured database and local API.
// Run explicitly from backend: node test/us17-us18-us22.live.cjs
require('dotenv/config');
const assert = require('node:assert/strict');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');
const base = `http://localhost:${process.env.PORT || 3000}`;

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    const { rows: owners } = await pool.query(`SELECT o.id, o.email FROM "User" o WHERE o.role = 'OWNER' AND o.status = 'ACTIVE' ORDER BY EXISTS (SELECT 1 FROM "User" s WHERE s."userId" = o.id AND s.status = 'ACTIVE' AND s.role = 'PARTNER') DESC, o."registerDate" DESC LIMIT 1`);
    assert.ok(owners.length, 'An existing active administrator is required');
    const owner = owners[0];
    const { rows: staff } = await pool.query(`SELECT DISTINCT ON (role) id, email, role FROM "User" WHERE status = 'ACTIVE' AND role <> 'OWNER' AND "userId" = $1 ORDER BY role, "registerDate" DESC`, [owner.id]);
    function token(user, type = 'access') { return jwt.sign({ sub: user.id, email: user.email, type }, process.env.JWT_SECRET, { expiresIn: '5m' }); }
    async function call(user, path, expected = 200) {
      const response = await fetch(base + path, { headers: { Authorization: `Bearer ${token(user)}` } });
      assert.equal(response.status, expected, `${path}: expected ${expected}, received ${response.status}`);
      return response;
    }
    const types = ['reproduction', 'production', 'evolution', 'mortality', 'vaccines', 'finance', 'ranking'];
    for (const type of types) {
      const result = await (await call(owner, `/reports/analytics?type=${type}`)).json();
      assert.equal(result.type, type);
      assert.ok(Array.isArray(result.rows) && result.notes.length > 0);
      const file = await call(owner, `/reports/analytics/export?type=${type}`);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(Buffer.from(await file.arrayBuffer()));
      assert.ok(workbook.getWorksheet('Resumen') && workbook.getWorksheet('Detalle'));
      console.log(`PASS administrator report and Excel: ${type}`);
    }
    await call(owner, '/reports/analytics?type=mortality&from=2025-02-30&to=2025-03-01', 400);
    await call(owner, '/reports/analytics?type=other', 400);
    const achievements = await (await call(owner, '/achievements')).json();
    for (const path of ['/activities?priority=URGENT', '/activities?category=GENERAL', '/activities?from=invalid', '/activities?mine=maybe', '/activities?from=2026-02-20&to=2026-02-01']) await call(owner, path, 400);
    await call(owner, '/users/roles');
    assert.equal(achievements.achievements.length, 6);
    assert.ok(achievements.achievements.every((item) => item.percent >= 0 && item.percent <= 100));
    console.log('PASS real achievement progress and invalid report inputs');
    for (const user of staff) {
      if (user.role === 'PARTNER') {
        for (const path of ['/reports/analytics?type=finance', '/reports/analytics/export?type=ranking', '/achievements', '/dashboard/summary', '/users', '/animals', '/corrales', '/activities', '/novedades', '/finanzas/movimientos', '/farm-settings', '/farm-settings/vaccines', '/billing/me', '/chat/conversations']) await call(user, path);
        const zero = '00000000-0000-4000-8000-000000000000';
        for (const [method, path, body] of [
          ['POST', '/activities', {}], ['PATCH', `/activities/${zero}`, {}], ['DELETE', `/activities/${zero}`, undefined],
          ['POST', '/vaccinations', {}], ['POST', '/weightings', {}], ['POST', '/breedings/artificial-insemination', {}],
          ['POST', '/animals', {}], ['PATCH', `/animals/${zero}`, {}], ['DELETE', `/animals/${zero}`, undefined],
          ['POST', '/corrales', {}], ['POST', '/transfers', {}], ['POST', '/novedades', {}], ['DELETE', `/novedades/${zero}`, undefined],
          ['POST', '/users', {}], ['PATCH', `/users/${zero}`, {}], ['POST', '/reports', {}], ['DELETE', `/reports/${zero}`, undefined],
          ['POST', '/finanzas/movimientos', {}], ['POST', '/finanzas/categorias', {}], ['POST', '/farm-settings/vaccines', {}],
          ['PATCH', '/farm-settings', { version: -1, farmName: 42 }], ['PATCH', `/notifications/${zero}/read`, {}],
          ['POST', '/billing/checkout', {}], ['POST', '/billing/portal', {}], ['POST', '/chat', {}], ['PATCH', '/auth/me', {}],
        ]) {
          const response = await fetch(base + path, { method, headers: { Authorization: `Bearer ${token(user)}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
          assert.equal(response.status, 403, `Socio ${method} ${path} must be forbidden`);
        }
        const ownerReport = await (await call(owner, '/reports/analytics?type=finance')).json();
        const partnerReport = await (await call(user, '/reports/analytics?type=finance')).json();
        assert.deepEqual(partnerReport.rows, ownerReport.rows);
        console.log('PASS Socio: 15 read endpoints and 26 forbidden writes; finance reads the linked farm');
        continue;
      }
      for (const path of ['/reports/analytics?type=finance', '/reports/analytics/export?type=ranking', '/achievements', '/dashboard/summary', '/users']) await call(user, path, 403);
      const workspace = await (await call(user, '/dashboard/workspace')).json();
      const activities = await (await call(user, '/activities?mine=true')).json();
      assert.ok(activities.every((item) => item.responsibleId === user.id));
      const allowed = new Set(activities.map((item) => item.id));
      assert.ok(workspace.tasks.every((item) => allowed.has(item.id)));
      const reports = await (await call(user, '/reports')).json();
      assert.ok(reports.every((item) => item.UploadedBy.id === user.id));
      console.log(`PASS isolated workspace, documents and admin denials: ${user.role}`);
    }
    if (!staff.length) console.log('No active staff in this administrator account; all three non-admin roles are covered by unit tests.');
    assert.equal((await fetch(base + '/achievements')).status, 401);
    assert.equal((await fetch(base + '/reports/analytics')).status, 401);
    console.log('PASS anonymous access rejected. No records were created or changed.');
  } finally { await pool.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
