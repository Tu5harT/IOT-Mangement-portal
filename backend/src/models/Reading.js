const mongoose = require('mongoose');

const readingSchema = new mongoose.Schema(
  {
    deviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Device',
      required: [true, 'deviceId is required'],
    },
    voltage: {
      type: Number,
      required: [true, 'Voltage is required'],
      min: [0, 'Voltage must be >= 0'],
      max: [1000, 'Voltage must be <= 1000'],
    },
    current: {
      type: Number,
      required: [true, 'Current is required'],
      min: [0, 'Current must be >= 0'],
      max: [500, 'Current must be <= 500'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    // Set by anomaly.service when the reading is a statistical outlier (null = normal).
    anomaly: {
      type: String,
      default: null,
    },
  },
  {
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound index speeds up "latest readings for device X" queries.
readingSchema.index({ deviceId: 1, timestamp: -1 });

module.exports = mongoose.model('Reading', readingSchema);
