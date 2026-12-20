// Layer 1 AI: statistical anomaly detection with z-scores. No external API needed.
// z = (value - mean) / stdDev  ->  "how many standard deviations away from normal is this?"

const HISTORY_SIZE = 20; // compare against the last 20 normal readings
const MIN_SAMPLES = 5; // too few readings = no reliable "normal" yet
const Z_LIMIT = 3; // more than 3 standard deviations away = anomaly

// Minimum spread, so tiny jitter (e.g. 229.9 vs 230.1 V) never counts as an anomaly.
const MIN_STD = { voltage: 2, current: 0.3 };
const UNITS = { voltage: 'V', current: 'A' };

function stats(values) {
  if (values.length === 0) return { count: 0, min: 0, max: 0, avg: 0, std: 0 };
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  return {
    count: values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    avg,
    std: Math.sqrt(variance),
  };
}

// history = earlier normal readings, reading = the new one. Returns a message, or null if normal.
function checkAnomaly(history, reading) {
  if (history.length < MIN_SAMPLES) return null;

  const problems = [];
  for (const field of ['voltage', 'current']) {
    const { avg, std } = stats(history.map((r) => r[field]));
    const z = (reading[field] - avg) / Math.max(std, MIN_STD[field]);
    if (Math.abs(z) > Z_LIMIT) {
      const word = z > 0 ? 'high' : 'low';
      problems.push(
        `${field} ${word}: ${reading[field]} ${UNITS[field]} (normal ~${avg.toFixed(1)} ${UNITS[field]}, z=${z.toFixed(1)})`
      );
    }
  }
  return problems.length ? problems.join('; ') : null;
}

module.exports = { checkAnomaly, stats, HISTORY_SIZE };
