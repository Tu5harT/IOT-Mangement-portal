export interface Reading {
  _id: string;
  deviceId: string;
  voltage: number;
  current: number;
  cpu?: number; // computer devices (laptop agent) send cpu/ram % instead of voltage/current
  ram?: number;
  timestamp: string;
  anomaly?: string | null;
}

// Payload of the `reading:anomaly` socket event.
export interface ReadingAnomaly {
  deviceId: string;
  deviceName?: string;
  message: string;
  timestamp: string;
}

// Response of POST /api/devices/:id/insight.
export interface DeviceInsight {
  text: string;
  source: 'llm' | 'fallback';
  cached: boolean;
  generatedAt: string;
}
