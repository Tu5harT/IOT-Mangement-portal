const mongoose = require('mongoose');

const TYPES = ['sensor', 'meter', 'gateway', 'actuator', 'computer']; // computer = a PC/laptop running scripts/laptop-agent.js
const STATUSES = ['online', 'offline'];

const deviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
    },
    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: { values: TYPES, message: `Type must be one of: ${TYPES.join(', ')}` },
    },
    // Becomes part of the MQTT topic in Phase 8, which is why the validator restricts its characters.
    serialNumber: {
      type: String,
      required: [true, 'Serial number is required'],
      unique: true,
      trim: true,
    },
    status: { type: String, enum: STATUSES, default: 'offline' },
    // A link to a User. populate() swaps the id for the user's name and email when we list devices.
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastSeen: { type: Date, default: null },
    // The switch (e.g. a street lamp's light). Only people change it; it never affects status.
    // status = "is it connected and sending data", set only by the system (MQTT + offline watcher).
    isOn: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Device = mongoose.model('Device', deviceSchema);
Device.TYPES = TYPES; // shared with the validators so the list lives in one place
Device.STATUSES = STATUSES;

module.exports = Device;
