// Bad-path checks against the RUNNING backend (start it first with npm run dev). Run: npm run test:api
// Uses the seed accounts, so run npm run seed once beforehand. Creates nothing permanent.
require('dotenv').config({ quiet: true });
const assert = require('assert');

const API = `http://localhost:${process.env.PORT || 3000}/api`;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

async function expect(name, promise, status) {
  const res = await promise;
  assert.strictEqual(res.status, status, `${name}: expected ${status}, got ${res.status} ${JSON.stringify(res.data)}`);
  console.log(`ok  ${status}  ${name}`);
  return res.data;
}

(async () => {
  const admin = (await expect('admin login', call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'admin123' } }), 200)).token;
  const ravi = (await expect('user login', call('POST', '/auth/login', { body: { email: 'ravi@example.com', password: 'user123' } }), 200)).token;

  await expect('wrong password', call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'nope' } }), 401);
  const bad = await expect('register with bad email', call('POST', '/auth/register', { body: { name: 'X', email: 'not-an-email', password: '123' } }), 400);
  assert(Array.isArray(bad.errors), 'validation errors[] missing');
  await expect('register duplicate email', call('POST', '/auth/register', { body: { name: 'Dup', email: 'admin@example.com', password: 'secret123' } }), 409);

  await expect('devices without token', call('GET', '/devices'), 401);
  await expect('devices with fake token', call('GET', '/devices', { token: 'abc.def.ghi' }), 401);
  await expect('user opens admin users page', call('GET', '/users', { token: ravi }), 403);
  await expect('user creates device', call('POST', '/devices', { token: ravi, body: { name: 'X', type: 'meter', serialNumber: 'SN-X' } }), 403);

  await expect('invalid device id', call('GET', '/devices/abc', { token: admin }), 400);
  await expect('unknown device id', call('GET', '/devices/000000000000000000000000', { token: admin }), 404);
  await expect('duplicate serial number', call('POST', '/devices', { token: admin, body: { name: 'Copy', type: 'meter', serialNumber: 'SN-001' } }), 409);
  await expect('reading out of range', call('POST', '/devices/000000000000000000000000/readings', { token: admin, body: { voltage: 5000, current: 1 } }), 400);
  await expect('insight for invalid id', call('POST', '/devices/abc/insight', { token: admin }), 400);
  await expect('unknown route', call('GET', '/nothing-here', { token: admin }), 404);

  // Ravi may only toggle his own devices; SN-003 belongs to Asha.
  const { data: list } = await call('GET', '/devices?search=SN-003', { token: admin });
  const sn3 = list.find((d) => d.serialNumber === 'SN-003');
  await expect("user switches someone else's device", call('PATCH', `/devices/${sn3._id}/switch`, { token: ravi, body: { isOn: sn3.isOn } }), 403);
  await expect('switch with bad value', call('PATCH', `/devices/${sn3._id}/switch`, { token: admin, body: { isOn: 'maybe' } }), 400);
  await expect('no status route any more', call('PATCH', `/devices/${sn3._id}/status`, { token: admin, body: { status: 'online' } }), 404);

  console.log('\nall bad-path checks passed');
})().catch((err) => {
  console.error(err.code === 'ECONNREFUSED' || err.cause?.code === 'ECONNREFUSED' ? 'Backend is not running on ' + API : err.message);
  process.exit(1);
});
