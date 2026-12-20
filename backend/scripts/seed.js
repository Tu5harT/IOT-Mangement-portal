// Run once with: npm run seed. Safe to run again: existing users and devices are skipped.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Device = require('../src/models/Device');

// Development logins only. Change or delete these before any real deployment.
const users = [
  { name: 'Admin', email: 'admin@example.com', password: 'admin123', role: 'admin' },
  { name: 'Ravi Kumar', email: 'ravi@example.com', password: 'user123' },
  { name: 'Asha Singh', email: 'asha@example.com', password: 'user123' },
];

// `owner` is the email of the user the device is assigned to (optional).
const devices = [
  { name: 'Main Energy Meter', type: 'meter', serialNumber: 'SN-001', status: 'online', owner: 'ravi@example.com' },
  { name: 'Warehouse Sensor', type: 'sensor', serialNumber: 'SN-002', status: 'offline', owner: 'ravi@example.com' },
  { name: 'Office Gateway', type: 'gateway', serialNumber: 'SN-003', status: 'online', owner: 'asha@example.com' },
  { name: 'Solar Meter', type: 'meter', serialNumber: 'SN-004', status: 'online' },
  { name: 'Pump Actuator', type: 'actuator', serialNumber: 'SN-005', status: 'offline' },
  { name: 'Cold Room Sensor', type: 'sensor', serialNumber: 'SN-006', status: 'online' },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  for (const u of users) {
    if (await User.exists({ email: u.email })) {
      console.log(`skipped user   ${u.email} (already exists)`);
    } else {
      await User.create(u);
      console.log(`added   user   ${u.email}  password: ${u.password}`);
    }
  }

  for (const { owner, ...d } of devices) {
    if (await Device.exists({ serialNumber: d.serialNumber })) {
      console.log(`skipped device ${d.serialNumber} (already exists)`);
      continue;
    }
    const user = owner ? await User.findOne({ email: owner }) : null;
    await Device.create({ ...d, assignedTo: user ? user._id : null });
    console.log(`added   device ${d.serialNumber}  ${d.name}`);
  }

  await mongoose.disconnect();
})().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
