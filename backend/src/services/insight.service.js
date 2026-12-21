// Layer 2 AI: turns a device's summary stats into a short plain-English insight using the Gemini API.
// If there is no API key, or the call fails / times out, a rule-based fallback is returned instead,
// so the demo never breaks.
const Reading = require('../models/Reading');
const { stats } = require('./anomaly.service');

const CACHE_MS = 60 * 1000; // same device asked again within 60 s -> reuse the answer
const TIMEOUT_MS = 10 * 1000;
const cache = new Map(); // deviceId -> { at, result }

async function buildSummary(device) {
  const readings = await Reading.find({ deviceId: device._id }).sort('-timestamp').limit(50);
  const round = (s) => ({ min: +s.min.toFixed(2), max: +s.max.toFixed(2), avg: +s.avg.toFixed(2), stdDev: +s.std.toFixed(2) });
  return {
    name: device.name,
    type: device.type,
    status: device.status,
    switchedOn: device.isOn,
    readingCount: readings.length,
    voltage: round(stats(readings.map((r) => r.voltage))),
    current: round(stats(readings.map((r) => r.current))),
    recentAnomalies: readings.filter((r) => r.anomaly).length,
  };
}

// Simple if/else rules: always works, no internet needed.
function fallbackText(s) {
  if (s.readingCount === 0) return `${s.name} has no readings yet, so there is nothing to analyse.`;
  const lines = [
    `${s.name} (${s.type}) is ${s.status} with its switch ${s.switchedOn ? 'ON' : 'OFF'}. Over the last ${s.readingCount} readings voltage averaged ${s.voltage.avg} V and current ${s.current.avg} A.`,
  ];
  if (s.recentAnomalies > 0) {
    lines.push(`${s.recentAnomalies} reading(s) were flagged as anomalies. Check the supply and the load connected to this device.`);
  } else if (s.voltage.avg < 210 || s.voltage.avg > 250) {
    lines.push('Average voltage is outside the normal 210-250 V range. Check the power supply.');
  } else {
    lines.push('Readings look stable and within the normal range. No action needed.');
  }
  return lines.join(' ');
}

async function askGemini(summary) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt =
    'You are an assistant for an IoT device monitoring portal. In 3 short sentences, explain the health of this device ' +
    'to a non-technical operator and suggest one action if needed. Mains voltage should be about 230 V. ' +
    'status means connected (online) or not sending data (offline); switchedOn false means the load is switched off, ' +
    'so low current is expected then. ' +
    `Device summary (JSON): ${JSON.stringify(summary)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Gemini responded ${res.status}`);

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned no text');
  return text.trim();
}

async function getInsight(device) {
  const key = String(device._id);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return { ...hit.result, cached: true };

  const summary = await buildSummary(device);
  let result;
  if (process.env.GEMINI_API_KEY && summary.readingCount > 0) {
    try {
      result = { text: await askGemini(summary), source: 'llm' };
    } catch (err) {
      console.error('AI insight fell back to rules:', err.message);
      result = { text: fallbackText(summary), source: 'fallback' };
    }
  } else {
    result = { text: fallbackText(summary), source: 'fallback' };
  }

  result = { ...result, summary, generatedAt: new Date() };
  cache.set(key, { at: Date.now(), result });
  return { ...result, cached: false };
}

module.exports = { getInsight };
