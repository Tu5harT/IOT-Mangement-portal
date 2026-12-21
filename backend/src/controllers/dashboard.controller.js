const Device = require('../models/Device');
const Reading = require('../models/Reading');

const round2 = (n) => Math.round((n || 0) * 100) / 100;
const AVG_WINDOW_MS = 1 * 60 * 60 * 1000;

// Returns device counts (total, online, offline), counts per type, and average voltage/current.
exports.summary = async (req, res) => {
  const [[deviceStats], [readingStats]] = await Promise.all([
    Device.aggregate([
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          byType: [{ $group: { _id: '$type', count: { $sum: 1 } } }],
        },
      },
    ]),
    Reading.aggregate([
        { $match: { timestamp: { $gte: new Date(Date.now() 
          - AVG_WINDOW_MS) } } },
        {
        $group: {
          _id: null,
          avgVoltage: { $avg: '$voltage' },
          avgCurrent: { $avg: '$current' },
        },
      },
    ]),
  ]);

  const statusCounts = Object.fromEntries(Device.STATUSES.map((s) => [s, 0]));
  for (const row of deviceStats?.byStatus ?? []) {
    if (row._id in statusCounts) statusCounts[row._id] = row.count;
  }

  const byType = Object.fromEntries(Device.TYPES.map((t) => [t, 0]));
  for (const row of deviceStats?.byType ?? []) {
    if (row._id in byType) byType[row._id] = row.count;
  }

  const online = statusCounts.online;
  const offline = statusCounts.offline;
  const total = online + offline;

  res.json({
    total,
    online,
    offline,
    byType,
    avgVoltage: round2(readingStats?.avgVoltage),
    avgCurrent: round2(readingStats?.avgCurrent),
  });
};
