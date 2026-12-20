// Quick self-check for the anomaly detector. Run: npm run test:anomaly
const assert = require('assert');
const { checkAnomaly } = require('../src/services/anomaly.service');

const normal = [229, 231, 230, 228, 232, 230].map((voltage, i) => ({ voltage, current: 2 + i * 0.1 }));

assert.strictEqual(checkAnomaly(normal, { voltage: 231, current: 2.4 }), null, 'normal reading flagged');
assert.strictEqual(checkAnomaly(normal.slice(0, 3), { voltage: 290, current: 16 }), null, 'flagged with too few samples');
assert.match(checkAnomaly(normal, { voltage: 290, current: 2.3 }), /voltage high/);
assert.match(checkAnomaly(normal, { voltage: 230, current: 16 }), /current high/);
assert.match(checkAnomaly(normal, { voltage: 180, current: 2.3 }), /voltage low/);
// Flat history (std = 0) must not divide by zero or flag tiny jitter.
const flat = Array(6).fill({ voltage: 230, current: 2 });
assert.strictEqual(checkAnomaly(flat, { voltage: 231, current: 2.1 }), null, 'jitter flagged');

console.log('anomaly checks passed');
