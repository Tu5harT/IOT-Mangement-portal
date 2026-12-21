export type DeviceType = 'sensor' | 'meter' | 'gateway' | 'actuator' | 'computer';
export type DeviceStatus = 'online' | 'offline';

export const DEVICE_TYPES: DeviceType[] = ['sensor', 'meter', 'gateway', 'actuator', 'computer'];
export const DEVICE_STATUSES: DeviceStatus[] = ['online', 'offline'];

export interface DeviceOwner {
  _id: string;
  name: string;
  email: string;
}

export interface Device {
  _id: string;
  name: string;
  type: DeviceType;
  serialNumber: string;
  status: DeviceStatus;
  assignedTo: DeviceOwner | null;
  lastSeen: string | null;
  isOn: boolean; // the switch (e.g. lamp light); status is connectivity, set only by the system
  createdAt?: string;
  updatedAt?: string;
}
