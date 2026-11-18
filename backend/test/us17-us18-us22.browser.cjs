// Optional read-only UI checks. Start Edge with a separate temporary profile and
// --headless=new --remote-debugging-port=9237 before running this file.
require('dotenv/config');
const assert = require('node:assert/strict');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const browser = 'http://localhost:9237';
const frontend = process.env.FRONTEND_URL || 'http://localhost:3001';
const catalog = require('../../frontend/src/i18n/messages/catalog.json');

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  const requests = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) {
      if (message.method === 'Network.requestWillBeSent') requests.set(message.params.requestId, new URL(message.params.request.url).pathname);
      if (message.method === 'Network.loadingFailed') errors.push({ path: requests.get(message.params.requestId), reason: message.params.errorText, blocked: message.params.blockedReason, cors: message.params.corsErrorStatus });
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    clearTimeout(entry.timer); pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message)); else entry.resolve(message.result);
  });
  return {
    errors,
    call(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Browser command timed out: ${method}`)); }, 30000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    close() { socket.close(); },
  };
}
async function evaluate(cdp, expression) {
  const response = await cdp.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(`Browser evaluation failed: ${response.exceptionDetails.exception?.description?.slice(0, 300) ?? response.exceptionDetails.text}`);
  return response.result.value;
}
async function waitFor(cdp, expression) {
  const timeout = Date.now() + 45000;
  while (Date.now() < timeout) {
    try { if (await evaluate(cdp, expression)) return; } catch { /* A navigation may not have a document body yet. */ }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  const diagnostic = await evaluate(cdp, `JSON.stringify({path:location.pathname,alerts:Array.from(document.querySelectorAll('[role="alert"]')).map(e=>e.innerText),headings:Array.from(document.querySelectorAll('h2')).map(e=>e.innerText),loading:window.__arreoTestNormalize(document.body.innerText).includes('Consultando los registros'),selected:Array.from(document.querySelectorAll('button[aria-pressed="true"]')).map(e=>e.innerText)})`);
  throw new Error(`UI state was not reached: ${expression}. ${diagnostic}. Network: ${JSON.stringify(cdp.errors.slice(-6))}`);
}
async function navigate(cdp, path) {
  await cdp.call('Page.navigate', { url: frontend + path });
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    const { rows: owners } = await pool.query(`SELECT o.id, o.email, o.role, o."firstName", o."lastName" FROM "User" o WHERE o.role = 'OWNER' AND o.status = 'ACTIVE' ORDER BY EXISTS (SELECT 1 FROM "User" s WHERE s."userId" = o.id AND s.status = 'ACTIVE' AND s.role = 'PARTNER') DESC, o."registerDate" DESC LIMIT 1`);
    assert.ok(owners.length, 'An existing active administrator is required');
    const { rows: staff } = await pool.query(`SELECT DISTINCT ON (role) id, email, role, "firstName", "lastName" FROM "User" WHERE status = 'ACTIVE' AND role <> 'OWNER' AND "userId" = $1 ORDER BY role, "registerDate" DESC`, [owners[0].id]);
    const actors = process.argv.includes('--partner-only') ? staff.filter((user) => user.role === 'PARTNER') : [...owners, ...staff];
    assert.ok(actors.length, 'An active Socio is required for --partner-only');
    for (const user of actors) {
      const target = await (await fetch(browser + '/json/new?about:blank', { method: 'PUT' })).json();
      const cdp = await connect(target.webSocketDebuggerUrl);
      try {
        const sign = (type) => jwt.sign({ sub: user.id, email: user.email, type }, process.env.JWT_SECRET, { expiresIn: '10m' });
        await cdp.call('Network.enable');
        await cdp.call('Network.setCookie', { name: 'refreshToken', value: sign('refresh'), url: 'http://localhost:3000/auth/refresh', path: '/auth', httpOnly: true, sameSite: 'Lax' });
        await cdp.call('Page.addScriptToEvaluateOnNewDocument', { source: `window.__arreoTestNormalize = (text = '') => { for (const [spanish, english] of ${JSON.stringify(Object.entries(catalog).sort((a,b) => b[1].length-a[1].length))}) if (english) text = text.split(english).join(spanish); return text; };` });
        await cdp.call('Page.enable');
        const session = JSON.stringify({ accessToken: sign('access'), user });
        await cdp.call('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('arreo.auth.session', ${JSON.stringify(session)});` });
        await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
        await navigate(cdp, '/dashboard');
        await waitFor(cdp, `!!document.querySelector('h1') && !!Array.from(document.querySelectorAll('button')).find(b => window.__arreoTestNormalize(b.title) === 'Mis tareas asignadas')`);
        // A new-assignment notice is expected and can be dismissed independently.
        await evaluate(cdp, `document.querySelector('[data-slot="dialog-close"]')?.click()`);
        if (user.role !== 'PARTNER') {
          await navigate(cdp, '/activities');
          await waitFor(cdp, `!!Array.from(document.querySelectorAll('button')).find(b => window.__arreoTestNormalize(b.textContent).includes('Registrar Actividad'))`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => window.__arreoTestNormalize(b.title) === 'Mis tareas asignadas').click()`);
          await waitFor(cdp, `Array.from(document.querySelectorAll('button')).some(b => b.textContent.startsWith('Completadas ('))`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => b.textContent.startsWith('Todas (')).click()`);
          await evaluate(cdp, `document.querySelector('[data-slot="dialog-close"]')?.click()`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => window.__arreoTestNormalize(b.textContent).includes('Registrar Actividad')).click()`);
          await waitFor(cdp, `Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Pesaje')) && !!document.querySelector('[role="dialog"]')`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('[role="dialog"] button')).find(b => b.textContent.includes('Pesaje')).click()`);
          await waitFor(cdp, `!!document.querySelector('select option[value="plan"]')`);
          assert.equal(await evaluate(cdp, `document.querySelector('select option[value="plan"]').parentElement.value`), 'plan');
          assert.equal(await evaluate(cdp, `!!document.querySelector('select option[value="record"]')`), true);
          await evaluate(cdp, `document.querySelector('[data-slot="dialog-close"]')?.click()`);
          console.log(`PASS browser task states and explicit pending/realized choice: ${user.role}`);
        }
        if (user.role === 'OWNER') {
          await navigate(cdp, '/users');
          await waitFor(cdp, `!!Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Roles personalizados'))`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Roles personalizados')).click()`);
          await waitFor(cdp, `document.querySelectorAll('main fieldset input[type="checkbox"]').length === 9`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Roles personalizados')).click()`);
          await evaluate(cdp, `Array.from(document.querySelectorAll('button')).find(b => window.__arreoTestNormalize(b.textContent).includes('Nuevo funcionario')).click()`);
          await waitFor(cdp, `!!document.querySelector('#customRoleId') && !!document.querySelector('#firstName')`);
          assert.equal(await evaluate(cdp, `document.querySelector('#role').querySelector('option[value="OWNER"]') === null`), true);
          console.log('PASS browser US5: staff form, three base roles, custom-role selection and nine permission controls');
          await navigate(cdp, '/reports');
          await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Reproducción') && window.__arreoTestNormalize(document.body.innerText).includes('Detalle ·')`);
          for (const label of ['Producción', 'Evolución', 'Mortalidad', 'Vacunas', 'Finanzas', 'Ranking del rodeo']) {
            await evaluate(cdp, `Array.from(document.querySelectorAll('button[aria-pressed]')).find(b => window.__arreoTestNormalize(b.textContent).trim() === ${JSON.stringify(label)}).click()`);
            await waitFor(cdp, `Array.from(document.querySelectorAll('button')).some(b => window.__arreoTestNormalize(b.textContent).trim() === ${JSON.stringify(label)} && b.getAttribute('aria-pressed') === 'true') && !window.__arreoTestNormalize(document.body.innerText).includes('Consultando los registros') && window.__arreoTestNormalize(document.body.innerText).includes('Detalle ·')`);
          }
          assert.equal(await evaluate(cdp, `!!Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Exportar Excel') && !b.disabled)`), true);
          await navigate(cdp, '/achievements');
          await waitFor(cdp, `document.querySelector('main section:last-of-type')?.querySelectorAll('[role="progressbar"]').length === 6`);
          console.log('PASS browser: administrator report tabs, export button and six real achievements');
        } else if (user.role === 'PARTNER') {
          for (const [path, title] of [['/dashboard','Tablero de la granja'],['/animals','Animales'],['/corrales','Corrales'],['/activities','Actividades'],['/users','Usuarios'],['/novedades','Novedades'],['/finanzas','Finanzas'],['/settings','Configuración de la granja'],['/subscription','Suscripción'],['/chat','Historial del asistente']]) {
            await navigate(cdp, path);
            await waitFor(cdp, `!!document.querySelector('main [data-partner-read-only] table')`);
            assert.equal(await evaluate(cdp, `document.querySelectorAll('main [role="alert"]').length`), 0, `Socio ${path} must load without API errors`);
            assert.equal(await evaluate(cdp, `Array.from(document.querySelectorAll('main button')).some(b => /^(Crear|Registrar|Guardar|Eliminar|Editar|Subir|Cambiar plan)/i.test(window.__arreoTestNormalize(b.textContent).trim()))`), false, `Socio ${path} must have no mutation controls`);
          }
          assert.equal(await evaluate(cdp, `!!document.querySelector('nav a[href="/users"]') && !!document.querySelector('nav a[href="/achievements"]')`), true);
          await navigate(cdp, '/reports');
          await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Reportes y análisis') && window.__arreoTestNormalize(document.body.innerText).includes('Detalle ·')`);
          assert.equal(await evaluate(cdp, `document.querySelectorAll('main form input[type="file"]').length`), 0);
          await navigate(cdp, '/achievements');
          await waitFor(cdp, `document.querySelector('main section:last-of-type')?.querySelectorAll('[role="progressbar"]').length === 6`);
          await navigate(cdp, '/animals/new');
          await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Acceso restringido')`);
          console.log('PASS browser: Socio has 12 read-only sections, all admin navigation, no write controls and no create/edit routes');
        } else {
          await navigate(cdp, '/dashboard');
          await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Mis tareas pendientes') && !window.__arreoTestNormalize(document.body.innerText).includes('Cargando tu información')`);
          assert.equal(await evaluate(cdp, `!!document.querySelector('nav a[href="/achievements"]')`), false);
          for (const path of ['/achievements', '/users', '/subscription']) {
            await navigate(cdp, path);
            await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Acceso restringido')`);
          }
          await navigate(cdp, '/reports');
          await waitFor(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Mis reportes') && !window.__arreoTestNormalize(document.body.innerText).includes('Cargando reportes')`);
          assert.equal(await evaluate(cdp, `window.__arreoTestNormalize(document.body.innerText).includes('Reportes y análisis')`), false);
          console.log(`PASS browser: ${user.role} workspace, private documents and direct admin URL restrictions`);
        }
      } finally { cdp.close(); await fetch(browser + '/json/close/' + target.id); }
    }
    console.log('Browser checks completed without editing records or using the personal browser profile.');
  } finally { await pool.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
