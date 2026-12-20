import { DeviceType } from './device.model';

export interface DashboardSummary {
  total: number;
  online: number;
  offline: number;
  byType: Record<DeviceType, number>;
  avgVoltage: number;
  avgCurrent: number;
}
