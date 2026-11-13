const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { apiFetch, ApiError, registerSessionRecovery } = require('../src/lib/api/client.ts');

test('expired admin token renews and retries the same user creation payload once', async () => {
  const original = global.fetch;
  const calls = [];
  let recovered = 0;
  const unregister = registerSessionRecovery(async (failed) => { assert.equal(failed, 'expired'); recovered++; return 'fresh'; });
  global.fetch = async (url, options) => {
    calls.push({ url, ...options });
    return new Response(JSON.stringify(calls.length === 1 ? { message: 'Unauthorized' } : { id: 'created' }), { status: calls.length === 1 ? 401 : 201 });
  };
  try {
    const payload = { firstName: 'Test', role: 'PARTNER' };
    assert.equal((await apiFetch('/users', { method: 'POST', token: 'expired', body: payload })).id, 'created');
    assert.equal(recovered, 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].body, calls[1].body);
    assert.equal(calls[1].method, 'POST');
    assert.equal(calls[1].headers.Authorization, 'Bearer fresh');
  } finally { global.fetch = original; unregister(); }
});
test('Socio permission denial is never refreshed or retried', async () => {
  const original = global.fetch; let calls = 0; let recovered = false;
  const unregister = registerSessionRecovery(async () => { recovered = true; return 'other'; });
  global.fetch = async () => { calls++; return new Response(JSON.stringify({ message: 'Solo lectura' }), { status: 403 }); };
  try {
    await assert.rejects(apiFetch('/users', { method: 'POST', token: 'partner', body: {} }), (err) => err instanceof ApiError && err.status === 403);
    assert.equal(recovered, false); assert.equal(calls, 1);
  } finally { global.fetch = original; unregister(); }
});
test('invalid refresh session leaves the original 401 and does not replay a write', async () => {
  const original = global.fetch; let calls = 0;
  const unregister = registerSessionRecovery(async () => null);
  global.fetch = async () => { calls++; return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }); };
  try {
    await assert.rejects(apiFetch('/users', { method: 'POST', token: 'expired', body: {} }), (err) => err.status === 401);
    assert.equal(calls, 1);
  } finally { global.fetch = original; unregister(); }
});
test('a second 401 terminates without an infinite retry', async () => {
  const original = global.fetch; let calls = 0; let recovered = 0;
  const unregister = registerSessionRecovery(async () => { recovered++; return 'fresh'; });
  global.fetch = async () => { calls++; return new Response('{}', { status: 401 }); };
  try {
    await assert.rejects(apiFetch('/users', { token: 'expired' }), (err) => err.status === 401);
    assert.equal(calls, 2); assert.equal(recovered, 1);
  } finally { global.fetch = original; unregister(); }
});
test('login and refresh do not attempt recursive recovery without an access token', async () => {
  const original = global.fetch; let recovered = false;
  const unregister = registerSessionRecovery(async () => { recovered = true; return 'fresh'; });
  global.fetch = async () => new Response('{}', { status: 401 });
  try {
    await assert.rejects(apiFetch('/auth/refresh', { method: 'POST' }), (err) => err.status === 401);
    assert.equal(recovered, false);
  } finally { global.fetch = original; unregister(); }
});
